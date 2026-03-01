from pydantic import BaseModel, Field
from datetime import datetime


class KnowledgeGraphData(BaseModel):
    nodes: list[dict]
    edges: list[dict]
    total_concepts: int
    total_relations: int


class GraphNode(BaseModel):
    id: str
    label: str
    category: str
    confidence: float
    retrievability: float
    size: float  # Visual size based on importance


class GraphEdge(BaseModel):
    source: str
    target: str
    relation_type: str
    weight: float
