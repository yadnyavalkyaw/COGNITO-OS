from pydantic import BaseModel, Field
from datetime import datetime


class CognitiveAnalytics(BaseModel):
    total_concepts: int
    total_content: int
    average_confidence: float
    average_retrievability: float
    concepts_at_risk: int  # Below threshold
    concepts_mastered: int  # Above 0.85
    total_reviews: int
    streak_days: int
    knowledge_score: float  # Overall 0-100


class LearningVelocity(BaseModel):
    period: str  # "day", "week", "month"
    new_concepts: int
    reviews_completed: int
    average_score: float
    retention_rate: float


class CategoryBreakdown(BaseModel):
    category: str
    concept_count: int
    average_confidence: float
    average_retrievability: float


class RetentionTrend(BaseModel):
    date: str
    retrievability: float
    concepts_reviewed: int
    new_concepts: int


class AnalyticsDashboard(BaseModel):
    overview: CognitiveAnalytics
    velocity: list[LearningVelocity]
    categories: list[CategoryBreakdown]
    retention_trend: list[RetentionTrend]
    due_concepts: list[dict]
    strongest_concepts: list[dict]
    weakest_concepts: list[dict]
