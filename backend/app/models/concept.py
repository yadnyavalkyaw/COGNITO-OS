from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class ConceptBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: str = ""
    category: str = "general"


class ConceptResponse(BaseModel):
    id: str
    name: str
    description: str
    category: str
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    retrievability: float = Field(..., ge=0.0, le=1.0)
    stability: float = Field(..., ge=0.0, le=1.0)
    review_count: int = 0
    last_reviewed: Optional[datetime] = None
    next_review: Optional[datetime] = None
    related_concepts: list[str] = []
    source_content_ids: list[str] = []
    created_at: datetime
    updated_at: datetime


class ConceptRelation(BaseModel):
    source_id: str
    target_id: str
    relation_type: str  # e.g., "related_to", "is_part_of", "depends_on", "contrasts_with"
    weight: float = Field(default=0.5, ge=0.0, le=1.0)


class ConceptSearchResult(BaseModel):
    concept: ConceptResponse
    similarity_score: float


class ConceptDecayInfo(BaseModel):
    concept_id: str
    name: str
    retrievability: float
    hours_since_review: float
    stability: float
    is_due: bool
    urgency: str  # "critical", "high", "medium", "low"
