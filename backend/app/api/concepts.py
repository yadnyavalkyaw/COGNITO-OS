"""Concepts API routes."""

from fastapi import APIRouter, Depends, Query
from typing import Optional

from app.api.deps import get_current_user_id
from app.db.neo4j_client import neo4j_client
from app.db.vector_store import vector_store
from app.ai.ebbinghaus import ebbinghaus_engine
from app.services.confidence_scoring import confidence_model

router = APIRouter()


@router.get("/")
async def list_concepts(
    category: Optional[str] = None,
    user_id: str = Depends(get_current_user_id),
):
    """Get all concepts for current user, with live retrievability and composite confidence."""
    concepts = await neo4j_client.get_user_concepts(user_id, category)

    # Recalculate scores using the confidence model
    enriched = []
    for c in concepts:
        scoring = confidence_model.compute_confidence(c)

        enriched.append(
            {
                **c,
                "confidence_score": scoring["confidence_score"],
                "retrievability": scoring["retrievability"],
                "quiz_accuracy": scoring["quiz_accuracy"],
                "review_frequency_score": scoring["review_frequency_score"],
                "status": scoring["status"],
                "urgency": ebbinghaus_engine.get_urgency(scoring["retrievability"]),
                "is_due": scoring["retrievability"] < ebbinghaus_engine.threshold,
            }
        )

    return {"concepts": enriched, "total": len(enriched)}


@router.get("/due")
async def get_due_concepts(
    limit: int = Query(10, ge=1, le=50),
    user_id: str = Depends(get_current_user_id),
):
    """Get concepts due for review (sorted by urgency)."""
    concepts = await neo4j_client.get_user_concepts(user_id)

    due = []
    for c in concepts:
        decay_info = ebbinghaus_engine.get_decay_info(
            concept_id=c.get("id", ""),
            name=c.get("name", ""),
            stability=c.get("stability", 0.3),
            last_reviewed=c.get("last_reviewed"),
        )
        if decay_info["is_due"]:
            due.append({**c, **decay_info})

    # Sort by retrievability ascending (most urgent first)
    due.sort(key=lambda x: x["retrievability"])

    return {"due_concepts": due[:limit], "total_due": len(due)}


@router.get("/search")
async def search_concepts(
    q: str = Query(..., min_length=1),
    limit: int = Query(10, ge=1, le=50),
    user_id: str = Depends(get_current_user_id),
):
    """
    Semantic search across concepts using vector similarity.
    Returns related concepts with similarity scores and relationship explanations.
    """
    results = vector_store.search_similar(
        query=q,
        user_id=user_id,
        n_results=limit,
    )

    # Enrich results with relationship data
    if results:
        concepts = await neo4j_client.get_user_concepts(user_id)
        concept_map = {c.get("id", ""): c for c in concepts}

        for r in results:
            cid = r.get("concept_id", "")
            concept = concept_map.get(cid, {})
            related = concept.get("related_concepts", [])
            r["related_concepts"] = related
            r["confidence_score"] = concept.get("confidence_score", 0)
            r["retrievability"] = concept.get("retrievability", 0)
            r["review_count"] = concept.get("review_count", 0)

    return {"results": results, "query": q, "total": len(results)}


@router.get("/{concept_id}/decay")
async def get_concept_decay(
    concept_id: str,
    user_id: str = Depends(get_current_user_id),
):
    """Get forgetting curve prediction for a specific concept."""
    concepts = await neo4j_client.get_user_concepts(user_id)
    concept = next((c for c in concepts if c.get("id") == concept_id), None)

    if not concept:
        return {"error": "Concept not found"}

    decay_info = ebbinghaus_engine.get_decay_info(
        concept_id=concept["id"],
        name=concept["name"],
        stability=concept.get("stability", 0.3),
        last_reviewed=concept.get("last_reviewed"),
    )

    # Predict future retrievability
    future = ebbinghaus_engine.predict_future_retrievability(
        stability=concept.get("stability", 0.3),
        hours_ahead=[1, 4, 8, 24, 48, 72, 168, 336, 720],
    )

    return {
        "current": decay_info,
        "predictions": future,
    }
