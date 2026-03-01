"""
Ebbinghaus Forgetting Curve Implementation.

Models memory decay using the exponential forgetting curve:
    R = e^(-t/S)

Where:
    R = Retrievability (probability of recall, 0-1)
    t = Time since last review (hours)
    S = Stability (memory strength, higher = slower decay)

After each review, stability is updated based on performance:
    - Correct: S_new = S * (1 + multiplier * R)
    - Incorrect: S_new = S * 0.5
"""

import math
from datetime import datetime, timedelta
from typing import Optional
from app.config import get_settings


class EbbinghausEngine:
    """Implements Ebbinghaus-based spaced repetition with forgetting curve."""

    def __init__(self):
        settings = get_settings()
        self.default_stability = settings.default_stability
        self.threshold = settings.default_retrievability_threshold
        self.multiplier = settings.review_interval_multiplier

    def calculate_retrievability(
        self, stability: float, hours_since_review: float
    ) -> float:
        """
        Calculate current retrievability (probability of recall).
        R = e^(-t/S)
        """
        if stability <= 0:
            return 0.0
        if hours_since_review <= 0:
            return 1.0

        retrievability = math.exp(-hours_since_review / (stability * 24))
        return max(0.0, min(1.0, retrievability))

    def hours_since(self, last_reviewed: Optional[datetime]) -> float:
        """Calculate hours elapsed since last review."""
        if not last_reviewed:
            return 999.0  # Never reviewed

        if isinstance(last_reviewed, str):
            try:
                last_reviewed = datetime.fromisoformat(last_reviewed.replace("Z", "+00:00"))
            except (ValueError, TypeError):
                return 999.0

        now = datetime.now(last_reviewed.tzinfo) if last_reviewed.tzinfo else datetime.now()
        delta = now - last_reviewed
        return max(0.0, delta.total_seconds() / 3600)

    def update_after_review(
        self,
        current_stability: float,
        current_retrievability: float,
        correct: bool,
    ) -> dict:
        """
        Update memory parameters after a review/quiz.

        Returns:
            dict with new_stability, new_retrievability, next_review_hours
        """
        if correct:
            # Successful recall strengthens memory
            # Higher retrievability at recall = less stability gain (easy items)
            # Lower retrievability at recall = more stability gain (hard items near threshold)
            difficulty_bonus = max(0.1, 1.0 - current_retrievability)
            new_stability = current_stability * (1 + self.multiplier * difficulty_bonus)

            # Cap stability growth
            new_stability = min(new_stability, 365.0)  # Max ~1 year stability
        else:
            # Failed recall weakens stability
            new_stability = current_stability * 0.5
            new_stability = max(new_stability, 0.1)  # Minimum stability

        # Reset retrievability after review
        new_retrievability = 1.0

        # Calculate optimal next review time
        # Solve for t when R drops to threshold: t = -S * ln(threshold)
        next_review_hours = self._optimal_interval(new_stability)

        return {
            "new_stability": round(new_stability, 4),
            "new_retrievability": round(new_retrievability, 4),
            "next_review_hours": round(next_review_hours, 2),
        }

    def _optimal_interval(self, stability: float) -> float:
        """
        Calculate optimal review interval in hours.
        Solve R = e^(-t/S) for t when R = threshold.
        t = -S * 24 * ln(threshold)
        """
        if stability <= 0:
            return 1.0

        interval = -stability * 24 * math.log(self.threshold)

        # Bounds: minimum 1 hour, maximum 90 days
        return max(1.0, min(interval, 90 * 24))

    def get_urgency(self, retrievability: float) -> str:
        """Classify review urgency based on retrievability."""
        if retrievability < 0.2:
            return "critical"
        elif retrievability < 0.4:
            return "high"
        elif retrievability < 0.6:
            return "medium"
        else:
            return "low"

    def get_decay_info(
        self,
        concept_id: str,
        name: str,
        stability: float,
        last_reviewed: Optional[datetime],
    ) -> dict:
        """Get full decay information for a concept."""
        hours = self.hours_since(last_reviewed)
        retrievability = self.calculate_retrievability(stability, hours)

        return {
            "concept_id": concept_id,
            "name": name,
            "retrievability": round(retrievability, 4),
            "hours_since_review": round(hours, 2),
            "stability": round(stability, 4),
            "is_due": retrievability < self.threshold,
            "urgency": self.get_urgency(retrievability),
        }

    def predict_future_retrievability(
        self, stability: float, hours_ahead: list[float]
    ) -> list[dict]:
        """Predict retrievability at future time points."""
        return [
            {
                "hours": h,
                "retrievability": round(
                    self.calculate_retrievability(stability, h), 4
                ),
            }
            for h in hours_ahead
        ]


# Singleton
ebbinghaus_engine = EbbinghausEngine()
