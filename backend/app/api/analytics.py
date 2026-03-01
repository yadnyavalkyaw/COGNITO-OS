"""Cognitive Analytics API routes."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user_id
from app.db.neo4j_client import neo4j_client
from app.db.vector_store import vector_store
from app.services.metrics_tracker import (
    init_metrics_tracker, 
    get_metrics_tracker,
    init_event_tracker,
    get_event_tracker
)

router = APIRouter()

# Initialize metrics tracker on first request
_initialized = False

async def _ensure_initialized():
    global _initialized
    if not _initialized:
        init_metrics_tracker(neo4j_client)
        init_event_tracker(neo4j_client)
        _initialized = True


@router.get("/dashboard")
async def get_dashboard(
    user_id: str = Depends(get_current_user_id),
):
    """
    Get full cognitive analytics dashboard data.

    Returns:
    - Overview metrics (total concepts, confidence, retrievability)
    - Category breakdown
    - Due concepts
    - Strongest/weakest concepts
    - Learning velocity
    - Retention trends
    """
    analytics = await neo4j_client.get_analytics(user_id)
    analytics["vector_count"] = vector_store.get_collection_count()
    return analytics


@router.get("/overview")
async def get_overview(
    user_id: str = Depends(get_current_user_id),
):
    """Get high-level cognitive metrics."""
    analytics = await neo4j_client.get_analytics(user_id)
    return analytics.get("overview", {})


@router.get("/categories")
async def get_category_breakdown(
    user_id: str = Depends(get_current_user_id),
):
    """Get concept stats broken down by category."""
    analytics = await neo4j_client.get_analytics(user_id)
    return {"categories": analytics.get("categories", [])}


@router.get("/metrics")
async def get_engagement_metrics(
    user_id: str = Depends(get_current_user_id),
):
    """
    Get comprehensive user engagement metrics.
    
    Tracks:
    - Knowledge graph completion rate
    - Quiz frequency
    - Weak node resolution rate
    - 7-day retention
    - 30-day retention
    - Mastery growth
    """
    await _ensure_initialized()
    tracker = get_metrics_tracker()
    
    if not tracker:
        return {"error": "Metrics tracker not initialized"}
    
    metrics = await tracker.calculate_all_metrics(user_id)
    return tracker.metrics_to_dict(metrics)


@router.post("/track/{event_name}")
async def track_event(
    event_name: str,
    properties: dict = None,
    user_id: str = Depends(get_current_user_id),
):
    """Track a custom analytics event from the client."""
    await _ensure_initialized()
    tracker = get_event_tracker()
    
    if tracker:
        await tracker.track(event_name, user_id, properties or {})
    
    return {"status": "tracked", "event": event_name}

