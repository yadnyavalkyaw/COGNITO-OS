from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from enum import Enum


class ContentType(str, Enum):
    TEXT = "text"
    URL = "url"
    PDF = "pdf"
    NOTE = "note"
    HIGHLIGHT = "highlight"
    YOUTUBE = "youtube"


class ContentCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    body: str = Field(..., min_length=1)
    content_type: ContentType = ContentType.TEXT
    source_url: Optional[str] = None
    tags: list[str] = []


class ContentResponse(BaseModel):
    id: str
    title: str
    body: str
    content_type: ContentType
    source_url: Optional[str] = None
    tags: list[str] = []
    concepts_extracted: int = 0
    created_at: datetime
    updated_at: datetime


class ContentListResponse(BaseModel):
    items: list[ContentResponse]
    total: int
    page: int
    page_size: int
