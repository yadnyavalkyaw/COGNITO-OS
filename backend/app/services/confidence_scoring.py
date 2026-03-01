"""
Confidence Scoring Model for COGNITO OS.

Computes a composite confidence score for each concept node based on:
  1. Quiz accuracy (historical performance)
  2. Review frequency (spaced repetition adherence)
  3. Time since last review (Ebbinghaus decay)

Score formula:
  confidence = w1 * quiz_accuracy + w2 * review_frequency_score + w3 * retrievability

Where:
  - quiz_accuracy = correct_answers / total_answers (for this concept)
  - review_frequency_score = min(1.0, reviews / expected_reviews)
  - retrievability = current Ebbinghaus retrievability
"""

import math
import logging
from datetime import datetime, timedelta
from typing import Optional

from app.ai.ebbinghaus import ebbinghaus_engine

logger = logging.getLogger(__name__)


class ConfidenceScoringModel:
    """Composite confidence scoring engine for knowledge nodes."""

    # Weights for composite score (must sum to 1.0)
    W_QUIZ_ACCURACY = 0.45
    W_REVIEW_FREQUENCY = 0.20
    W_RETRIEVABILITY = 0.35

    # Thresholds
    WEAK_THRESHOLD = 0.50        # Below this = weak node
    MASTERED_THRESHOLD = 0.85    # Above this = mastered
    AT_RISK_THRESHOLD = 0.35     # Below this = at risk / critical

    # Expected review cadence (reviews per day for a "healthy" concept)
    EXPECTED_REVIEWS_PER_WEEK = 2.0

    def compute_confidence(self, concept: dict) -> dict:
        """
        Compute composite confidence score for a concept node.

        Args:
            concept: dict with keys like review_count, stability,
                     last_reviewed, confidence_score, quiz_correct, quiz_total, created_at

        Returns:
            {
                "confidence_score": float,   # 0.0-1.0 composite
                "quiz_accuracy": float,      # 0.0-1.0
                "review_frequency_score": float,  # 0.0-1.0
                "retrievability": float,     # 0.0-1.0
                "status": str,               # "mastered", "strong", "moderate", "weak", "critical"
                "components": dict,          # Breakdown of score components
            }
        """
        # Component 1: Quiz accuracy
        quiz_correct = concept.get("quiz_correct", 0)
        quiz_total = concept.get("quiz_total", 0)
        if quiz_total > 0:
            quiz_accuracy = quiz_correct / quiz_total
            # Apply smoothing for small sample sizes (Bayesian prior)
            # With prior of 0.5 and weight 2 (like 2 prior observations)
            quiz_accuracy = (quiz_correct + 1) / (quiz_total + 2)
        else:
            # No quiz data yet — use initial confidence from extraction
            quiz_accuracy = concept.get("confidence_score", 0.5)

        # Component 2: Review frequency
        review_count = concept.get("review_count", 0)
        created_at = concept.get("created_at")
        review_frequency_score = self._compute_review_frequency(review_count, created_at)

        # Component 3: Retrievability (Ebbinghaus)
        stability = concept.get("stability", 0.3)
        last_reviewed = concept.get("last_reviewed")
        hours = ebbinghaus_engine.hours_since(last_reviewed)
        retrievability = ebbinghaus_engine.calculate_retrievability(stability, hours)

        # Composite score
        confidence = (
            self.W_QUIZ_ACCURACY * quiz_accuracy
            + self.W_REVIEW_FREQUENCY * review_frequency_score
            + self.W_RETRIEVABILITY * retrievability
        )
        confidence = max(0.0, min(1.0, confidence))

        # Determine status
        status = self._classify_status(confidence, retrievability, quiz_accuracy)

        return {
            "confidence_score": round(confidence, 4),
            "quiz_accuracy": round(quiz_accuracy, 4),
            "review_frequency_score": round(review_frequency_score, 4),
            "retrievability": round(retrievability, 4),
            "status": status,
            "components": {
                "quiz_weight": self.W_QUIZ_ACCURACY,
                "review_weight": self.W_REVIEW_FREQUENCY,
                "retrievability_weight": self.W_RETRIEVABILITY,
                "quiz_correct": quiz_correct,
                "quiz_total": quiz_total,
                "review_count": review_count,
                "hours_since_review": round(hours, 2),
                "stability": round(stability, 4),
            },
        }

    def _compute_review_frequency(
        self, review_count: int, created_at: Optional[str]
    ) -> float:
        """
        Score review frequency against expected cadence.
        """
        if not created_at:
            return 0.5  # Default if no creation date

        try:
            if isinstance(created_at, str):
                created = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
            else:
                created = created_at
        except (ValueError, TypeError):
            return 0.5

        now = datetime.now(created.tzinfo) if created.tzinfo else datetime.now()
        weeks_since_creation = max(0.1, (now - created).total_seconds() / (7 * 24 * 3600))

        expected_reviews = weeks_since_creation * self.EXPECTED_REVIEWS_PER_WEEK
        if expected_reviews <= 0:
            return 1.0

        # Ratio of actual to expected, capped at 1.0
        ratio = review_count / expected_reviews
        # Apply diminishing returns (log scale above 1.0)
        if ratio > 1.0:
            score = 1.0
        else:
            score = ratio

        return max(0.0, min(1.0, score))

    def _classify_status(
        self, confidence: float, retrievability: float, quiz_accuracy: float
    ) -> str:
        """Classify concept health status."""
        if confidence >= self.MASTERED_THRESHOLD and retrievability >= 0.7:
            return "mastered"
        elif confidence >= 0.65:
            return "strong"
        elif confidence >= self.WEAK_THRESHOLD:
            return "moderate"
        elif confidence >= self.AT_RISK_THRESHOLD:
            return "weak"
        else:
            return "critical"

    def batch_compute(self, concepts: list[dict]) -> list[dict]:
        """Compute confidence for multiple concepts."""
        results = []
        for concept in concepts:
            scoring = self.compute_confidence(concept)
            results.append({
                **concept,
                "confidence_score": scoring["confidence_score"],
                "retrievability": scoring["retrievability"],
                "quiz_accuracy": scoring["quiz_accuracy"],
                "review_frequency_score": scoring["review_frequency_score"],
                "status": scoring["status"],
            })
        return results


# Singleton
confidence_model = ConfidenceScoringModel()
