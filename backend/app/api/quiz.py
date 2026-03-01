"""Adaptive Quiz API routes."""

import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_user_id
from app.db.neo4j_client import neo4j_client
from app.ai.quiz_generator import quiz_generator
from app.ai.ebbinghaus import ebbinghaus_engine
from app.models.quiz import QuizSubmission, QuizResult

router = APIRouter()

# In-memory session store (use Redis in production)
_quiz_sessions: dict = {}


@router.post("/generate")
async def generate_quiz(
    count: int = Query(5, ge=1, le=20),
    mode: str = Query("adaptive", regex="^(adaptive|due|random)$"),
    user_id: str = Depends(get_current_user_id),
):
    """
    Generate an adaptive quiz session.

    Modes:
    - adaptive: Prioritize concepts near forgetting threshold
    - due: Only concepts past their review date
    - random: Random selection from all concepts
    """
    concepts = await neo4j_client.get_user_concepts(user_id)

    if not concepts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No concepts found. Ingest some content first.",
        )

    # Select concepts based on mode
    if mode == "due":
        # Filter to due concepts
        selected = []
        for c in concepts:
            decay = ebbinghaus_engine.get_decay_info(
                c["id"], c["name"], c.get("stability", 0.3), c.get("last_reviewed")
            )
            if decay["is_due"]:
                selected.append({**c, "retrievability": decay["retrievability"]})
        selected.sort(key=lambda x: x["retrievability"])

    elif mode == "adaptive":
        # Score concepts by urgency × importance
        scored = []
        for c in concepts:
            hours = ebbinghaus_engine.hours_since(c.get("last_reviewed"))
            retrievability = ebbinghaus_engine.calculate_retrievability(
                c.get("stability", 0.3), hours
            )
            # Priority: low retrievability + high confidence = most important to review
            priority = (1 - retrievability) * 0.7 + c.get("confidence_score", 0.5) * 0.3
            scored.append({**c, "retrievability": retrievability, "priority": priority})
        scored.sort(key=lambda x: x["priority"], reverse=True)
        selected = scored

    else:
        # Random mode
        import random
        selected = random.sample(concepts, min(count * 2, len(concepts)))

    # Take top N
    quiz_concepts = selected[:count]

    if not quiz_concepts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No concepts available for quiz in this mode.",
        )

    # Generate questions
    questions = await quiz_generator.generate_quiz(quiz_concepts, count)

    if not questions:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate quiz questions.",
        )

    # Create session
    session_id = str(uuid.uuid4())
    session = {
        "id": session_id,
        "user_id": user_id,
        "questions": questions,
        "total_questions": len(questions),
        "completed": False,
        "started_at": datetime.utcnow().isoformat(),
    }

    _quiz_sessions[session_id] = session

    # Return questions without correct answers
    safe_questions = []
    for q in questions:
        safe_questions.append(
            {
                "id": q["id"],
                "concept_id": q["concept_id"],
                "concept_name": q["concept_name"],
                "question": q["question"],
                "question_type": q["question_type"],
                "options": q["options"],
                "difficulty": q["difficulty"],
                "points": q["points"],
            }
        )

    return {
        "session_id": session_id,
        "questions": safe_questions,
        "total_questions": len(safe_questions),
    }


@router.post("/submit", response_model=QuizResult)
async def submit_quiz(
    submission: QuizSubmission,
    user_id: str = Depends(get_current_user_id),
):
    """
    Submit quiz answers and update concept memory metrics.

    This triggers the Ebbinghaus engine to update stability and
    schedule the next review for each concept.
    """
    session = _quiz_sessions.get(submission.session_id)

    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz session not found",
        )

    if session["user_id"] != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")

    if session["completed"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quiz already submitted",
        )

    # Build question lookup
    q_map = {q["id"]: q for q in session["questions"]}

    correct_count = 0
    total_time = 0
    concept_updates = []

    for answer in submission.answers:
        question = q_map.get(answer.question_id)
        if not question:
            continue

        total_time += answer.time_taken_seconds

        # Evaluate answer
        evaluation = await quiz_generator.evaluate_answer(question, answer.user_answer)
        is_correct = evaluation["is_correct"]

        if is_correct:
            correct_count += 1

        # Get current concept data
        concepts = await neo4j_client.get_user_concepts(user_id)
        concept = next(
            (c for c in concepts if c.get("id") == answer.concept_id), None
        )

        if concept:
            current_stability = concept.get("stability", 0.3)
            hours = ebbinghaus_engine.hours_since(concept.get("last_reviewed"))
            current_retrievability = ebbinghaus_engine.calculate_retrievability(
                current_stability, hours
            )

            # Update memory metrics
            update = ebbinghaus_engine.update_after_review(
                current_stability=current_stability,
                current_retrievability=current_retrievability,
                correct=is_correct,
            )

            # Persist to Neo4j
            await neo4j_client.update_concept_after_review(
                concept_id=answer.concept_id,
                correct=is_correct,
                new_stability=update["new_stability"],
                new_retrievability=update["new_retrievability"],
                next_review_hours=update["next_review_hours"],
            )

            concept_updates.append(
                {
                    "concept_id": answer.concept_id,
                    "concept_name": question.get("concept_name", ""),
                    "was_correct": is_correct,
                    "new_stability": update["new_stability"],
                    "next_review_hours": update["next_review_hours"],
                    "score": evaluation["score"],
                    "feedback": evaluation["feedback"],
                }
            )

    # Mark session complete
    session["completed"] = True
    session["completed_at"] = datetime.utcnow().isoformat()

    total_questions = len(submission.answers)
    score = (correct_count / total_questions * 100) if total_questions > 0 else 0

    # Generate recommendations
    recommendations = []
    weak_concepts = [u for u in concept_updates if not u["was_correct"]]
    if weak_concepts:
        names = ", ".join(u["concept_name"] for u in weak_concepts[:3])
        recommendations.append(f"Review these concepts soon: {names}")
    if score >= 80:
        recommendations.append("Great performance! Your knowledge is strengthening.")
    elif score >= 50:
        recommendations.append("Good effort! Focus on the concepts you missed.")
    else:
        recommendations.append("Consider re-reading the source material for missed concepts.")

    return QuizResult(
        session_id=submission.session_id,
        total_questions=total_questions,
        correct_answers=correct_count,
        score=round(score, 1),
        time_taken_seconds=round(total_time, 1),
        concept_updates=concept_updates,
        recommendations=recommendations,
    )


@router.get("/session/{session_id}")
async def get_quiz_session(
    session_id: str,
    user_id: str = Depends(get_current_user_id),
):
    """Get quiz session details (after completion, includes answers)."""
    session = _quiz_sessions.get(session_id)

    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Session not found"
        )

    if session["user_id"] != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")

    return session
