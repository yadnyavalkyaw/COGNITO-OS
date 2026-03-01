"""
Adaptive quiz generation using Google Gemini.
Generates contextual review questions based on concept properties and forgetting curve.

Features:
  - Caches AI responses to reduce API costs
  - Adaptive difficulty based on retrievability
  - Multiple question types
"""

import json
import uuid
import hashlib
import logging
from typing import Optional

import google.generativeai as genai

from app.config import get_settings
from app.services.cache import ai_response_cache

logger = logging.getLogger(__name__)


QUIZ_GENERATION_PROMPT = """You are a quiz generation engine for COGNITO OS, a cognitive learning system.

Generate review questions to test the user's understanding and recall of the following concepts.

CONCEPTS TO TEST:
{concepts_json}

RULES:
- Generate exactly {count} questions
- Mix question types: multiple_choice, true_false, short_answer, fill_blank
- Questions should test UNDERSTANDING, not just memorization
- Difficulty should match the concept's retrievability:
  - Low retrievability (forgetting) → easier recall questions
  - High retrievability (remembered well) → harder application/synthesis questions
- Each question must target exactly ONE concept
- Multiple choice: provide exactly 4 options (A, B, C, D)
- Explanations should be educational and reinforce the concept

Return ONLY valid JSON:
{{
  "questions": [
    {{
      "concept_id": "id-here",
      "concept_name": "Concept Name",
      "question": "The question text",
      "question_type": "multiple_choice",
      "options": ["A) Option 1", "B) Option 2", "C) Option 3", "D) Option 4"],
      "correct_answer": "A) Option 1",
      "explanation": "Educational explanation of why this is correct",
      "difficulty": 0.6
    }}
  ]
}}
"""


class QuizGenerator:
    """Generates adaptive quizzes based on concept forgetting curves."""

    def __init__(self):
        settings = get_settings()
        self._model = None
        self._eval_model = None
        if settings.gemini_api_key:
            genai.configure(api_key=settings.gemini_api_key)
            self._model = genai.GenerativeModel(
                "gemini-2.0-flash",
                generation_config=genai.GenerationConfig(
                    temperature=0.7,
                    max_output_tokens=3000,
                    response_mime_type="application/json",
                ),
            )
            self._eval_model = genai.GenerativeModel(
                "gemini-2.0-flash",
                generation_config=genai.GenerationConfig(
                    temperature=0.1,
                    max_output_tokens=200,
                    response_mime_type="application/json",
                ),
            )

    async def generate_quiz(
        self, concepts: list[dict], question_count: int = 5
    ) -> list[dict]:
        """Generate adaptive quiz questions for given concepts."""
        if not concepts:
            return []

        if self._model:
            return await self._generate_with_gemini(concepts, question_count)
        else:
            return self._generate_fallback(concepts, question_count)

    def _generate_cache_key(self, concepts: list[dict], count: int) -> str:
        """Generate a cache key based on concept IDs and count."""
        concept_ids = sorted([c.get("id", "") for c in concepts])
        key_data = f"{':'.join(concept_ids)}:{count}"
        return f"quiz:{hashlib.sha256(key_data.encode()).hexdigest()[:24]}"

    async def _generate_with_gemini(
        self, concepts: list[dict], count: int
    ) -> list[dict]:
        """Generate questions using Gemini with caching."""
        # Check cache first
        cache_key = self._generate_cache_key(concepts, count)
        cached = await ai_response_cache.get(cache_key)
        
        if cached:
            logger.info(f"Quiz cache hit for {cache_key}")
            # Assign new IDs to prevent reusing session data
            return [
                {**q, "id": str(uuid.uuid4())}
                for q in cached
            ]
        
        try:
            # Prepare concept info for the prompt
            concepts_info = [
                {
                    "id": c.get("id", ""),
                    "name": c.get("name", ""),
                    "description": c.get("description", ""),
                    "category": c.get("category", "general"),
                    "retrievability": c.get("retrievability", 0.5),
                    "confidence_score": c.get("confidence_score", 0.5),
                }
                for c in concepts
            ]

            prompt = QUIZ_GENERATION_PROMPT.format(
                concepts_json=json.dumps(concepts_info, indent=2),
                count=count,
            )

            response = await self._model.generate_content_async(
                f"{prompt}\n\nGenerate {count} review questions for these concepts."
            )

            content = response.text
            parsed = json.loads(content)
            questions = parsed.get("questions", [])

            # Validate and assign IDs
            validated = []
            for q in questions:
                if q.get("question") and q.get("correct_answer"):
                    validated.append(
                        {
                            "id": str(uuid.uuid4()),
                            "concept_id": q.get("concept_id", ""),
                            "concept_name": q.get("concept_name", ""),
                            "question": q["question"],
                            "question_type": q.get("question_type", "short_answer"),
                            "options": q.get("options", []),
                            "correct_answer": q["correct_answer"],
                            "explanation": q.get("explanation", ""),
                            "difficulty": min(1.0, max(0.0, q.get("difficulty", 0.5))),
                            "points": 10,
                        }
                    )

            validated = validated[:count]
            
            # Cache the result (without IDs, they'll be regenerated)
            cache_data = [
                {k: v for k, v in q.items() if k != "id"}
                for q in validated
            ]
            await ai_response_cache.set(cache_key, cache_data, ttl=7200)  # 2 hours
            logger.info(f"Quiz cached with key {cache_key}")
            
            return validated

        except Exception as e:
            logger.error(f"Gemini quiz generation failed: {e}")
            return self._generate_fallback(concepts, count)

    def _generate_fallback(
        self, concepts: list[dict], count: int
    ) -> list[dict]:
        """Generate basic questions without AI (fallback mode)."""
        questions = []

        for i, concept in enumerate(concepts[:count]):
            name = concept.get("name", "Unknown")
            desc = concept.get("description", "")
            retrievability = concept.get("retrievability", 0.5)

            if retrievability < 0.4:
                # Easy recall question for forgotten concepts
                questions.append(
                    {
                        "id": str(uuid.uuid4()),
                        "concept_id": concept.get("id", ""),
                        "concept_name": name,
                        "question": f"Can you describe what '{name}' means in your own words?",
                        "question_type": "short_answer",
                        "options": [],
                        "correct_answer": desc,
                        "explanation": f"'{name}': {desc}",
                        "difficulty": 0.3,
                        "points": 10,
                    }
                )
            elif retrievability < 0.7:
                # Medium difficulty
                questions.append(
                    {
                        "id": str(uuid.uuid4()),
                        "concept_id": concept.get("id", ""),
                        "concept_name": name,
                        "question": f"True or False: {desc}",
                        "question_type": "true_false",
                        "options": ["True", "False"],
                        "correct_answer": "True",
                        "explanation": f"This is correct. {desc}",
                        "difficulty": 0.5,
                        "points": 10,
                    }
                )
            else:
                # Harder application question
                questions.append(
                    {
                        "id": str(uuid.uuid4()),
                        "concept_id": concept.get("id", ""),
                        "concept_name": name,
                        "question": f"Explain how '{name}' relates to its broader category of {concept.get('category', 'general')}.",
                        "question_type": "short_answer",
                        "options": [],
                        "correct_answer": desc,
                        "explanation": f"'{name}' in the context of {concept.get('category', 'general')}: {desc}",
                        "difficulty": 0.7,
                        "points": 10,
                    }
                )

        return questions

    async def evaluate_answer(
        self, question: dict, user_answer: str
    ) -> dict:
        """Evaluate a user's answer using Gemini or simple matching."""
        correct_answer = question.get("correct_answer", "")
        question_type = question.get("question_type", "short_answer")

        # For MCQ and true_false, use exact matching
        if question_type in ("multiple_choice", "true_false"):
            # Normalize comparison
            user_norm = user_answer.strip().lower()
            correct_norm = correct_answer.strip().lower()

            # Check if user selected the right option letter or full text
            is_correct = (
                user_norm == correct_norm
                or user_norm.startswith(correct_norm[0:2])
                or correct_norm.startswith(user_norm[0:2])
            )

            return {
                "is_correct": is_correct,
                "score": 1.0 if is_correct else 0.0,
                "feedback": question.get("explanation", ""),
            }

        # For short answer / fill blank, use Gemini if available
        if self._eval_model and question_type in ("short_answer", "fill_blank"):
            try:
                eval_prompt = (
                    "You evaluate student answers. Return JSON: "
                    '{"is_correct": bool, "score": 0.0-1.0, "feedback": "brief feedback"}\n\n'
                    f"Question: {question['question']}\n"
                    f"Expected: {correct_answer}\n"
                    f"Student answered: {user_answer}\n\n"
                    f"Evaluate accuracy (partial credit allowed)."
                )

                response = await self._eval_model.generate_content_async(eval_prompt)

                result = json.loads(response.text)
                return {
                    "is_correct": result.get("is_correct", False),
                    "score": result.get("score", 0.0),
                    "feedback": result.get("feedback", question.get("explanation", "")),
                }

            except Exception as e:
                logger.error(f"Gemini evaluation failed: {e}")

        # Fallback: simple string similarity
        from difflib import SequenceMatcher
        ratio = SequenceMatcher(None, user_answer.lower(), correct_answer.lower()).ratio()
        is_correct = ratio > 0.6

        return {
            "is_correct": is_correct,
            "score": ratio,
            "feedback": question.get("explanation", ""),
        }


# Singleton
quiz_generator = QuizGenerator()
