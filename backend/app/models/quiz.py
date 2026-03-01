from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from enum import Enum


class QuestionType(str, Enum):
    MULTIPLE_CHOICE = "multiple_choice"
    TRUE_FALSE = "true_false"
    SHORT_ANSWER = "short_answer"
    FILL_BLANK = "fill_blank"
    CONNECT = "connect"


class QuizQuestion(BaseModel):
    id: str
    concept_id: str
    concept_name: str
    question: str
    question_type: QuestionType
    options: list[str] = []  # For MCQ
    correct_answer: str
    explanation: str
    difficulty: float = Field(default=0.5, ge=0.0, le=1.0)
    points: int = 10


class QuizSession(BaseModel):
    id: str
    user_id: str
    questions: list[QuizQuestion]
    total_questions: int
    completed: bool = False
    score: Optional[float] = None
    started_at: datetime
    completed_at: Optional[datetime] = None


class QuizAnswer(BaseModel):
    question_id: str
    concept_id: str
    user_answer: str
    time_taken_seconds: float


class QuizSubmission(BaseModel):
    session_id: str
    answers: list[QuizAnswer]


class QuizResult(BaseModel):
    session_id: str
    total_questions: int
    correct_answers: int
    score: float
    time_taken_seconds: float
    concept_updates: list[dict]  # Which concepts improved/declined
    recommendations: list[str]
