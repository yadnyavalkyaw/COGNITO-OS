"""Knowledge Graph API routes."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user_id
from app.db.neo4j_client import neo4j_client
from app.services.weak_detection import weak_node_detector

router = APIRouter()


@router.get("/")
async def get_knowledge_graph(
    user_id: str = Depends(get_current_user_id),
):
    """
    Get full knowledge graph for visualization.
    Returns nodes (concepts) and edges (relations) for React Flow rendering.
    Includes weak node annotations.
    """
    graph = await neo4j_client.get_knowledge_graph(user_id)

    # Annotate weak nodes
    concepts = await neo4j_client.get_user_concepts(user_id)
    detection = weak_node_detector.detect_weak_nodes(concepts, graph.get("edges", []))

    weak_ids = {n["id"] for n in detection["weak_nodes"]}
    isolated_ids = {n["id"] for n in detection["isolated_nodes"]}
    decay_ids = {n["id"] for n in detection["rapid_decay_nodes"]}

    for node in graph["nodes"]:
        nid = node["id"]
        node["is_weak"] = nid in weak_ids
        node["is_isolated"] = nid in isolated_ids
        node["is_decaying"] = nid in decay_ids

    graph["weak_summary"] = detection["summary"]

    return graph


@router.get("/stats")
async def get_graph_stats(
    user_id: str = Depends(get_current_user_id),
):
    """Get knowledge graph statistics."""
    graph = await neo4j_client.get_knowledge_graph(user_id)

    categories = {}
    for node in graph["nodes"]:
        cat = node.get("category", "general")
        if cat not in categories:
            categories[cat] = {"count": 0, "avg_confidence": 0}
        categories[cat]["count"] += 1
        categories[cat]["avg_confidence"] += node.get("confidence", 0)

    for cat in categories:
        if categories[cat]["count"] > 0:
            categories[cat]["avg_confidence"] /= categories[cat]["count"]
            categories[cat]["avg_confidence"] = round(
                categories[cat]["avg_confidence"], 3
            )

    return {
        "total_nodes": graph["total_concepts"],
        "total_edges": graph["total_relations"],
        "categories": categories,
        "density": round(
            graph["total_relations"] / max(1, graph["total_concepts"]), 3
        ),
    }
