"""
Weak Node Detection System for COGNITO OS.

Identifies knowledge gaps by detecting:
  1. Nodes with confidence below 50%
  2. Weakly connected clusters (isolated or low-connectivity concepts)
  3. Concepts with rapid decay (low stability)

Weak Node Detection Logic:
  If confidence < threshold OR node connectivity low → flag

Generates reinforcement suggestions to help users strengthen weak areas.
"""

import logging
from typing import Optional
from datetime import datetime
from enum import Enum

from app.ai.ebbinghaus import ebbinghaus_engine
from app.services.confidence_scoring import confidence_model

logger = logging.getLogger(__name__)


class ReinforcementTaskType(str, Enum):
    """Specific types of reinforcement tasks."""
    IMMEDIATE_REVIEW = "immediate_review"       # Critical memory decay
    TARGETED_QUIZ = "targeted_quiz"             # Strengthen specific concepts
    CLUSTER_REVIEW = "cluster_review"           # Review connected weak concepts
    CONNECTION_BUILDING = "connection_building" # Build links for isolated nodes
    DEEP_DIVE = "deep_dive"                     # Re-read source material
    SPACED_PRACTICE = "spaced_practice"         # Standard SR review


class WeakNodeDetector:
    """Detects and analyzes weak points in the knowledge graph."""

    # Configuration
    CONFIDENCE_THRESHOLD = 0.50
    CONNECTIVITY_THRESHOLD = 2    # Minimum edges for "well-connected"
    RAPID_DECAY_THRESHOLD = 0.5   # Stability below this = rapid decay
    CLUSTER_MIN_SIZE = 2

    def detect_weak_nodes(self, concepts: list[dict], edges: list[dict] = None) -> dict:
        """
        Full weak node detection pipeline.

        Args:
            concepts: List of concept dicts with scoring data.
            edges: List of edge dicts {source, target, weight}.

        Returns:
            {
                "weak_nodes": list[dict],           # All weak concepts
                "weak_clusters": list[dict],        # Groups of related weak concepts
                "isolated_nodes": list[dict],       # Concepts with no connections
                "rapid_decay_nodes": list[dict],    # Concepts losing memory fast
                "reinforcement_plan": list[dict],   # Ordered actions to take
                "summary": dict,                    # Aggregate stats
            }
        """
        edges = edges or []

        # Build adjacency data
        adjacency = self._build_adjacency(concepts, edges)

        # 1. Detect weak confidence nodes
        weak_nodes = self._detect_low_confidence(concepts)

        # 2. Detect isolated / poorly connected nodes
        isolated_nodes = self._detect_isolated(concepts, adjacency)

        # 3. Detect rapid decay nodes
        rapid_decay_nodes = self._detect_rapid_decay(concepts)

        # 4. Detect weak clusters
        weak_clusters = self._detect_weak_clusters(concepts, adjacency)

        # 5. Generate reinforcement plan
        reinforcement_plan = self._generate_reinforcement_plan(
            weak_nodes, isolated_nodes, rapid_decay_nodes, weak_clusters
        )

        # Summary
        total = len(concepts)
        summary = {
            "total_concepts": total,
            "weak_count": len(weak_nodes),
            "isolated_count": len(isolated_nodes),
            "rapid_decay_count": len(rapid_decay_nodes),
            "weak_cluster_count": len(weak_clusters),
            "health_ratio": round(
                (total - len(weak_nodes)) / total if total > 0 else 0, 3
            ),
            "needs_attention": len(weak_nodes) > 0 or len(rapid_decay_nodes) > 0,
        }

        return {
            "weak_nodes": weak_nodes,
            "weak_clusters": weak_clusters,
            "isolated_nodes": isolated_nodes,
            "rapid_decay_nodes": rapid_decay_nodes,
            "reinforcement_plan": reinforcement_plan,
            "summary": summary,
        }

    def _build_adjacency(
        self, concepts: list[dict], edges: list[dict]
    ) -> dict:
        """Build adjacency map from edges."""
        adj: dict[str, list[dict]] = {}
        concept_ids = {c.get("id", "") for c in concepts}

        for c in concepts:
            cid = c.get("id", "")
            if cid:
                adj[cid] = []

        for edge in edges:
            src = edge.get("source", "")
            tgt = edge.get("target", "")
            weight = edge.get("weight", 0.5)

            if src in concept_ids and tgt in concept_ids:
                adj.setdefault(src, []).append({"target": tgt, "weight": weight})
                adj.setdefault(tgt, []).append({"target": src, "weight": weight})

        return adj

    def _detect_low_confidence(self, concepts: list[dict]) -> list[dict]:
        """Find all concepts with confidence below threshold."""
        weak = []
        for c in concepts:
            # Use the confidence model if full data is available
            scoring = confidence_model.compute_confidence(c)
            conf = scoring["confidence_score"]

            if conf < self.CONFIDENCE_THRESHOLD:
                weak.append({
                    "id": c.get("id", ""),
                    "name": c.get("name", ""),
                    "category": c.get("category", "general"),
                    "confidence_score": conf,
                    "retrievability": scoring["retrievability"],
                    "status": scoring["status"],
                    "review_count": c.get("review_count", 0),
                    "reason": "low_confidence",
                    "severity": self._severity(conf),
                })

        # Sort by confidence ascending (most weak first)
        weak.sort(key=lambda x: x["confidence_score"])
        return weak

    def _detect_isolated(
        self, concepts: list[dict], adjacency: dict
    ) -> list[dict]:
        """Find concepts with too few connections."""
        isolated = []
        for c in concepts:
            cid = c.get("id", "")
            neighbors = adjacency.get(cid, [])

            if len(neighbors) < self.CONNECTIVITY_THRESHOLD:
                isolated.append({
                    "id": cid,
                    "name": c.get("name", ""),
                    "category": c.get("category", "general"),
                    "connection_count": len(neighbors),
                    "reason": "isolated" if len(neighbors) == 0 else "weakly_connected",
                })

        return isolated

    def _detect_rapid_decay(self, concepts: list[dict]) -> list[dict]:
        """Find concepts whose memory is decaying rapidly (low stability)."""
        rapid = []
        for c in concepts:
            stability = c.get("stability", 0.3)
            last_reviewed = c.get("last_reviewed")
            hours = ebbinghaus_engine.hours_since(last_reviewed)
            retrievability = ebbinghaus_engine.calculate_retrievability(stability, hours)

            if stability < self.RAPID_DECAY_THRESHOLD and retrievability < 0.6:
                rapid.append({
                    "id": c.get("id", ""),
                    "name": c.get("name", ""),
                    "category": c.get("category", "general"),
                    "stability": round(stability, 4),
                    "retrievability": round(retrievability, 4),
                    "hours_since_review": round(hours, 2),
                    "urgency": ebbinghaus_engine.get_urgency(retrievability),
                    "reason": "rapid_decay",
                })

        rapid.sort(key=lambda x: x["retrievability"])
        return rapid

    def _detect_weak_clusters(
        self, concepts: list[dict], adjacency: dict
    ) -> list[dict]:
        """
        Find clusters of connected weak concepts.
        A weak cluster = a group of connected nodes that are ALL below threshold.
        """
        concept_map = {c.get("id", ""): c for c in concepts}

        # First, identify all weak concept IDs
        weak_ids = set()
        for c in concepts:
            scoring = confidence_model.compute_confidence(c)
            if scoring["confidence_score"] < self.CONFIDENCE_THRESHOLD:
                weak_ids.add(c.get("id", ""))

        # BFS to find connected components among weak nodes
        visited = set()
        clusters = []

        for wid in weak_ids:
            if wid in visited or wid not in adjacency:
                continue

            # BFS from this weak node
            cluster = []
            queue = [wid]
            while queue:
                current = queue.pop(0)
                if current in visited:
                    continue
                if current not in weak_ids:
                    continue

                visited.add(current)
                concept = concept_map.get(current, {})
                cluster.append({
                    "id": current,
                    "name": concept.get("name", ""),
                    "category": concept.get("category", "general"),
                    "confidence_score": concept.get("confidence_score", 0),
                })

                for neighbor in adjacency.get(current, []):
                    target = neighbor["target"]
                    if target not in visited and target in weak_ids:
                        queue.append(target)

            if len(cluster) >= self.CLUSTER_MIN_SIZE:
                avg_conf = sum(n["confidence_score"] for n in cluster) / len(cluster)
                categories = list(set(n["category"] for n in cluster))
                clusters.append({
                    "nodes": cluster,
                    "size": len(cluster),
                    "average_confidence": round(avg_conf, 4),
                    "categories": categories,
                    "severity": self._severity(avg_conf),
                })

        clusters.sort(key=lambda x: x["average_confidence"])
        return clusters

    def _generate_reinforcement_plan(
        self,
        weak_nodes: list[dict],
        isolated_nodes: list[dict],
        rapid_decay_nodes: list[dict],
        weak_clusters: list[dict],
    ) -> list[dict]:
        """
        Generate an ordered list of reinforcement actions with specific tasks.
        
        Priority ranking:
          1. Critical decay → immediate review (highest)
          2. Weak clusters → systemic gap remediation
          3. Low confidence → targeted practice
          4. Isolated nodes → connection building (lowest)
        
        Each action includes:
          - Task type for specific intervention
          - Estimated time for completion
          - Detailed instructions
        """
        plan = []
        seen_ids = set()

        # Priority 1: Rapid decay — need immediate review
        for node in rapid_decay_nodes[:5]:
            nid = node["id"]
            if nid in seen_ids:
                continue
            seen_ids.add(nid)
            
            urgency_score = 1.0 - node["retrievability"]
            plan.append({
                "action": ReinforcementTaskType.IMMEDIATE_REVIEW.value,
                "task_type": "quick_review",
                "priority": "critical",
                "priority_score": round(0.9 + (urgency_score * 0.1), 4),
                "concept_id": nid,
                "concept_name": node["name"],
                "category": node.get("category", "general"),
                "reason": f"Memory decaying rapidly (retrievability: {node['retrievability']:.0%})",
                "suggestion": f"Review '{node['name']}' immediately. Take a quick quiz focusing on this concept.",
                "estimated_time_minutes": 2,
                "instructions": [
                    f"1. Recall what you know about '{node['name']}'",
                    "2. Take a quick 3-question quiz",
                    "3. Review any mistakes immediately",
                ],
                "metrics": {
                    "retrievability": node["retrievability"],
                    "stability": node.get("stability", 0),
                    "hours_since_review": node.get("hours_since_review", 0),
                },
            })

        # Priority 2: Weak clusters — systemic gaps
        for cluster in weak_clusters[:3]:
            names = [n["name"] for n in cluster["nodes"][:4]]
            ids = [n["id"] for n in cluster["nodes"]]
            
            # Skip if all nodes already seen
            new_ids = [i for i in ids if i not in seen_ids]
            if not new_ids:
                continue
            
            for i in new_ids:
                seen_ids.add(i)
            
            plan.append({
                "action": ReinforcementTaskType.CLUSTER_REVIEW.value,
                "task_type": "cluster_review",
                "priority": "high",
                "priority_score": round(0.7 + ((1 - cluster["average_confidence"]) * 0.2), 4),
                "concept_ids": ids,
                "concept_names": names,
                "categories": cluster["categories"],
                "reason": f"Weak cluster of {cluster['size']} concepts (avg confidence: {cluster['average_confidence']:.0%})",
                "suggestion": f"Re-read source material covering: {', '.join(names)}. These concepts are connected and weak together.",
                "estimated_time_minutes": 15 + (cluster["size"] * 2),
                "instructions": [
                    f"1. Review the relationship between: {', '.join(names[:3])}",
                    "2. Re-read the original source material",
                    "3. Create mental connections between these concepts",
                    "4. Take a combined quiz on the cluster",
                ],
                "metrics": {
                    "cluster_size": cluster["size"],
                    "average_confidence": cluster["average_confidence"],
                    "severity": cluster["severity"],
                },
            })

        # Priority 3: Individual weak nodes with targeted quiz
        weak_for_quiz = [n for n in weak_nodes if n["id"] not in seen_ids][:10]
        
        # Group weak nodes for batch quiz if enough available
        if len(weak_for_quiz) >= 3:
            quiz_nodes = weak_for_quiz[:5]
            for node in quiz_nodes:
                seen_ids.add(node["id"])
            
            avg_conf = sum(n["confidence_score"] for n in quiz_nodes) / len(quiz_nodes)
            plan.append({
                "action": ReinforcementTaskType.TARGETED_QUIZ.value,
                "task_type": "quiz_session",
                "priority": "high" if avg_conf < 0.35 else "medium",
                "priority_score": round(0.5 + ((1 - avg_conf) * 0.3), 4),
                "concept_ids": [n["id"] for n in quiz_nodes],
                "concept_names": [n["name"] for n in quiz_nodes],
                "reason": f"Reinforce {len(quiz_nodes)} weak concepts through active recall",
                "suggestion": f"Take a targeted quiz on these concepts to strengthen retention.",
                "estimated_time_minutes": len(quiz_nodes) * 2,
                "instructions": [
                    f"1. Take a {len(quiz_nodes)}-question focused quiz",
                    "2. Review explanations for any wrong answers",
                    "3. Retry missed questions after 5 minutes",
                ],
                "metrics": {
                    "concept_count": len(quiz_nodes),
                    "average_confidence": round(avg_conf, 4),
                },
            })

        # Add remaining individual weak nodes
        for node in weak_nodes[:10]:
            nid = node["id"]
            if nid in seen_ids:
                continue
            seen_ids.add(nid)
            
            is_critical = node["confidence_score"] < 0.3
            plan.append({
                "action": ReinforcementTaskType.SPACED_PRACTICE.value,
                "task_type": "targeted_review",
                "priority": "high" if is_critical else "medium",
                "priority_score": round(0.4 + ((1 - node["confidence_score"]) * 0.3), 4),
                "concept_id": nid,
                "concept_name": node["name"],
                "category": node.get("category", "general"),
                "reason": f"Low confidence ({node['confidence_score']:.0%})",
                "suggestion": f"Study '{node['name']}' and take a quiz to reinforce it.",
                "estimated_time_minutes": 5,
                "instructions": [
                    f"1. Review the definition of '{node['name']}'",
                    "2. Connect it to related concepts you know",
                    "3. Test yourself with a quick quiz",
                ],
                "metrics": {
                    "confidence_score": node["confidence_score"],
                    "retrievability": node.get("retrievability", 0),
                    "review_count": node.get("review_count", 0),
                },
            })

        # Priority 4: Isolated nodes — need more connections
        for node in isolated_nodes[:5]:
            nid = node["id"]
            if nid in seen_ids:
                continue
            seen_ids.add(nid)
            
            plan.append({
                "action": ReinforcementTaskType.CONNECTION_BUILDING.value,
                "task_type": "connection_building",
                "priority": "low",
                "priority_score": round(0.2 + (0.1 * (2 - node["connection_count"])), 4),
                "concept_id": nid,
                "concept_name": node["name"],
                "category": node.get("category", "general"),
                "reason": f"Only {node['connection_count']} connections — knowledge is isolated",
                "suggestion": f"Ingest more content about '{node['name']}' to build relationships with other concepts.",
                "estimated_time_minutes": 10,
                "instructions": [
                    f"1. Find related content about '{node['name']}'",
                    "2. Ingest a new source (article, video, or notes)",
                    "3. Review how it connects to existing concepts",
                ],
                "metrics": {
                    "connection_count": node["connection_count"],
                    "reason_type": node["reason"],
                },
            })

        # Sort plan by priority score descending
        plan.sort(key=lambda x: x.get("priority_score", 0), reverse=True)
        
        return plan

    def get_priority_queue(self, concepts: list[dict], edges: list[dict] = None) -> list[dict]:
        """
        Get concepts sorted by review priority using smart ranking algorithm.
        
        Priority Score = weighted(
            decay_urgency,      # How fast memory is fading
            confidence_gap,     # Overall weakness
            connectivity_penalty,  # Isolated concepts need more attention
            recency_factor      # Time since last review
        )
        """
        edges = edges or []
        adjacency = self._build_adjacency(concepts, edges)
        
        priority_queue = []
        
        for concept in concepts:
            scoring = confidence_model.compute_confidence(concept)
            cid = concept.get("id", "")
            
            # Compute priority components
            retrievability = scoring["retrievability"]
            confidence = scoring["confidence_score"]
            connections = len(adjacency.get(cid, []))
            hours_since = ebbinghaus_engine.hours_since(concept.get("last_reviewed"))
            
            # Weighted priority score
            decay_urgency = 1.0 - retrievability
            confidence_gap = 1.0 - confidence
            connectivity_penalty = 1.0 / (1.0 + connections)
            recency_factor = min(1.0, hours_since / 168.0)  # Normalize to 1 week
            
            priority_score = (
                0.35 * decay_urgency +
                0.30 * confidence_gap +
                0.15 * connectivity_penalty +
                0.20 * recency_factor
            )
            
            priority_queue.append({
                "id": cid,
                "name": concept.get("name", ""),
                "category": concept.get("category", "general"),
                "priority_score": round(priority_score, 4),
                "confidence_score": scoring["confidence_score"],
                "retrievability": scoring["retrievability"],
                "status": scoring["status"],
                "connections": connections,
                "hours_since_review": round(hours_since, 2),
                "is_due": retrievability < ebbinghaus_engine.threshold,
                "components": {
                    "decay_urgency": round(decay_urgency, 4),
                    "confidence_gap": round(confidence_gap, 4),
                    "connectivity_penalty": round(connectivity_penalty, 4),
                    "recency_factor": round(recency_factor, 4),
                },
            })
        
        # Sort by priority score (highest priority = needs most attention)
        priority_queue.sort(key=lambda x: x["priority_score"], reverse=True)
        
        return priority_queue

    def _severity(self, confidence: float) -> str:
        """Classify weakness severity."""
        if confidence < 0.2:
            return "critical"
        elif confidence < 0.35:
            return "high"
        elif confidence < 0.5:
            return "medium"
        return "low"


# Singleton
weak_node_detector = WeakNodeDetector()
