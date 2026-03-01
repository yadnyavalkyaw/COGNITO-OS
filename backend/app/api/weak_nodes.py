"""
Weak Node Detection & Reinforcement API routes.

Endpoints for identifying knowledge gaps, generating
reinforcement suggestions, revision reminders, and smart priority ranking.
"""

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_current_user_id
from app.db.neo4j_client import neo4j_client
from app.services.weak_detection import weak_node_detector
from app.services.confidence_scoring import confidence_model
from app.services.revision_scheduler import revision_scheduler

router = APIRouter()


@router.get("/detect")
async def detect_weak_nodes(
    user_id: str = Depends(get_current_user_id),
):
    """
    Run full weak node detection on the user's knowledge graph.

    Returns:
    - Weak nodes (below 50% confidence)
    - Weak clusters (connected groups of weak concepts)
    - Isolated nodes (poorly connected concepts)
    - Rapid decay nodes (low stability, fast forgetting)
    - Reinforcement plan (ordered action items)
    """
    # Fetch all concepts
    concepts = await neo4j_client.get_user_concepts(user_id)

    if not concepts:
        return {
            "weak_nodes": [],
            "weak_clusters": [],
            "isolated_nodes": [],
            "rapid_decay_nodes": [],
            "reinforcement_plan": [],
            "summary": {
                "total_concepts": 0,
                "weak_count": 0,
                "isolated_count": 0,
                "rapid_decay_count": 0,
                "weak_cluster_count": 0,
                "health_ratio": 0,
                "needs_attention": False,
            },
        }

    # Fetch graph edges
    graph = await neo4j_client.get_knowledge_graph(user_id)
    edges = graph.get("edges", [])

    # Run detection
    result = weak_node_detector.detect_weak_nodes(concepts, edges)

    return result


@router.get("/reinforcement-plan")
async def get_reinforcement_plan(
    limit: int = Query(10, ge=1, le=50),
    user_id: str = Depends(get_current_user_id),
):
    """
    Get an ordered reinforcement plan for the user.

    Returns the top-priority actions to strengthen weak areas.
    """
    concepts = await neo4j_client.get_user_concepts(user_id)
    graph = await neo4j_client.get_knowledge_graph(user_id)
    edges = graph.get("edges", [])

    result = weak_node_detector.detect_weak_nodes(concepts, edges)

    return {
        "plan": result["reinforcement_plan"][:limit],
        "total_actions": len(result["reinforcement_plan"]),
        "summary": result["summary"],
    }


@router.get("/confidence/{concept_id}")
async def get_concept_confidence(
    concept_id: str,
    user_id: str = Depends(get_current_user_id),
):
    """
    Get detailed confidence scoring breakdown for a single concept.

    Shows how quiz accuracy, review frequency, and retrievability
    combine into the composite confidence score.
    """
    concepts = await neo4j_client.get_user_concepts(user_id)
    concept = next((c for c in concepts if c.get("id") == concept_id), None)

    if not concept:
        return {"error": "Concept not found"}

    scoring = confidence_model.compute_confidence(concept)

    return {
        "concept_id": concept_id,
        "concept_name": concept.get("name", ""),
        **scoring,
    }


@router.get("/confidence")
async def get_all_confidence_scores(
    user_id: str = Depends(get_current_user_id),
):
    """
    Get confidence scores for all user concepts, sorted by weakest first.
    """
    concepts = await neo4j_client.get_user_concepts(user_id)

    scored = []
    for c in concepts:
        scoring = confidence_model.compute_confidence(c)
        scored.append({
            "id": c.get("id", ""),
            "name": c.get("name", ""),
            "category": c.get("category", "general"),
            **scoring,
        })

    scored.sort(key=lambda x: x["confidence_score"])

    status_counts = {}
    for s in scored:
        st = s["status"]
        status_counts[st] = status_counts.get(st, 0) + 1

    return {
        "concepts": scored,
        "total": len(scored),
        "status_breakdown": status_counts,
    }


@router.get("/reminders")
async def get_revision_reminders(
    limit: int = Query(20, ge=1, le=50),
    user_id: str = Depends(get_current_user_id),
):
    """
    Get revision reminders based on memory decay and spaced repetition.
    
    Returns ordered list of concepts that need review, with urgency levels
    and recommended actions.
    """
    concepts = await neo4j_client.get_user_concepts(user_id)
    
    if not concepts:
        return {
            "reminders": [],
            "upcoming_count": 0,
            "critical_count": 0,
            "next_review_time": None,
            "study_session_recommended": False,
        }
    
    graph = await neo4j_client.get_knowledge_graph(user_id)
    edges = graph.get("edges", [])
    
    result = revision_scheduler.generate_reminders(concepts, edges, limit)
    
    return result


@router.get("/priority-queue")
async def get_priority_queue(
    limit: int = Query(20, ge=1, le=100),
    user_id: str = Depends(get_current_user_id),
):
    """
    Get concepts ranked by smart priority score.
    
    Priority formula:
      priority = w1 * decay_urgency + w2 * confidence_gap + 
                 w3 * connectivity_penalty + w4 * recency_factor
    
    Highest priority = needs most attention.
    """
    concepts = await neo4j_client.get_user_concepts(user_id)
    
    if not concepts:
        return {
            "queue": [],
            "total": 0,
        }
    
    graph = await neo4j_client.get_knowledge_graph(user_id)
    edges = graph.get("edges", [])
    
    queue = weak_node_detector.get_priority_queue(concepts, edges)
    
    # Calculate summary stats
    due_count = sum(1 for c in queue if c["is_due"])
    critical_count = sum(1 for c in queue if c["priority_score"] >= 0.7)
    
    return {
        "queue": queue[:limit],
        "total": len(queue),
        "due_count": due_count,
        "critical_count": critical_count,
        "average_priority": round(sum(c["priority_score"] for c in queue) / len(queue) if queue else 0, 4),
    }


@router.get("/reinforcement-tasks")
async def get_reinforcement_tasks(
    max_tasks: int = Query(10, ge=1, le=20),
    user_id: str = Depends(get_current_user_id),
):
    """
    Get specific reinforcement tasks based on learning needs.
    
    Task types:
      - quick_review: Fast flashcard-style review
      - quiz_session: Targeted quiz on weak concepts
      - concept_deep_dive: Re-read source material
      - connection_building: Link isolated concepts
      - cluster_review: Review related concept groups
      - spaced_repetition: Standard SR review
    """
    concepts = await neo4j_client.get_user_concepts(user_id)
    
    if not concepts:
        return {
            "tasks": [],
            "total_tasks": 0,
            "estimated_total_time": 0,
        }
    
    graph = await neo4j_client.get_knowledge_graph(user_id)
    edges = graph.get("edges", [])
    
    tasks = revision_scheduler.generate_reinforcement_tasks(concepts, edges, max_tasks)
    
    total_time = sum(t.get("estimated_time_minutes", 0) for t in tasks)
    
    return {
        "tasks": tasks,
        "total_tasks": len(tasks),
        "estimated_total_time": total_time,
    }


@router.get("/study-session")
async def get_study_session(
    duration_minutes: int = Query(30, ge=5, le=120),
    user_id: str = Depends(get_current_user_id),
):
    """
    Generate an optimized study session based on available time.
    
    Returns a structured session with tasks ordered for maximum retention
    efficiency.
    """
    concepts = await neo4j_client.get_user_concepts(user_id)
    
    if not concepts:
        return {
            "tasks": [],
            "total_tasks": 0,
            "total_concepts": 0,
            "estimated_duration_minutes": 0,
            "requested_duration_minutes": duration_minutes,
            "efficiency_score": 0,
            "session_type": "empty",
        }
    
    graph = await neo4j_client.get_knowledge_graph(user_id)
    edges = graph.get("edges", [])
    
    session = revision_scheduler.get_study_session(concepts, edges, duration_minutes)
    
    return session


@router.get("/smart-ranking")
async def get_smart_ranking(
    user_id: str = Depends(get_current_user_id),
):
    """
    Get full smart priority ranking for all concepts.
    
    Includes detailed breakdown of priority components:
      - decay_urgency: How fast memory is fading
      - confidence_gap: Overall weakness level
      - connectivity_penalty: Isolated concept penalty
      - recency_factor: Time since last review
    """
    concepts = await neo4j_client.get_user_concepts(user_id)
    
    if not concepts:
        return {
            "ranking": [],
            "total": 0,
            "summary": {
                "critical_count": 0,
                "high_priority_count": 0,
                "due_count": 0,
                "average_priority": 0,
            },
        }
    
    graph = await neo4j_client.get_knowledge_graph(user_id)
    edges = graph.get("edges", [])
    
    ranking = revision_scheduler.smart_priority_ranking(concepts, edges)
    
    # Calculate summary
    critical_count = sum(1 for c in ranking if c["priority_score"] >= 0.8)
    high_priority_count = sum(1 for c in ranking if 0.6 <= c["priority_score"] < 0.8)
    due_count = sum(1 for c in ranking if c["is_due"])
    avg_priority = sum(c["priority_score"] for c in ranking) / len(ranking) if ranking else 0
    
    return {
        "ranking": ranking,
        "total": len(ranking),
        "summary": {
            "critical_count": critical_count,
            "high_priority_count": high_priority_count,
            "due_count": due_count,
            "average_priority": round(avg_priority, 4),
        },
    }
