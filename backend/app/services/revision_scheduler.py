"""
Revision Scheduler & Smart Priority System for COGNITO OS.

Handles:
  1. Revision reminders based on spaced repetition
  2. Smart priority ranking for review items
  3. Reinforcement task generation
  4. Study session scheduling
"""

import math
import logging
from datetime import datetime, timedelta
from typing import Optional
from enum import Enum

from app.ai.ebbinghaus import ebbinghaus_engine
from app.services.confidence_scoring import confidence_model

logger = logging.getLogger(__name__)


class TaskType(str, Enum):
    """Types of reinforcement tasks."""
    QUICK_REVIEW = "quick_review"
    QUIZ_SESSION = "quiz_session"
    CONCEPT_DEEP_DIVE = "concept_deep_dive"
    CONNECTION_BUILDING = "connection_building"
    CLUSTER_REVIEW = "cluster_review"
    SPACED_REPETITION = "spaced_repetition"


class ReminderUrgency(str, Enum):
    """Urgency levels for reminders."""
    CRITICAL = "critical"      # Needs immediate attention
    URGENT = "urgent"          # Due within hours
    SOON = "soon"              # Due within a day
    UPCOMING = "upcoming"      # Due within a week
    SCHEDULED = "scheduled"    # Future scheduled review


class RevisionScheduler:
    """
    Manages revision reminders and smart priority ranking.
    
    Priority Score Formula:
        priority = w1 * decay_urgency + w2 * confidence_gap + w3 * connectivity_penalty + w4 * recency_bonus
        
    Where:
      - decay_urgency = 1 - retrievability (higher when memory is decaying)
      - confidence_gap = 1 - confidence_score (higher for weaker concepts)
      - connectivity_penalty = 1 / (1 + connection_count) (higher for isolated nodes)
      - recency_bonus = time_factor based on last review
    """
    
    # Priority weights
    W_DECAY_URGENCY = 0.35
    W_CONFIDENCE_GAP = 0.30
    W_CONNECTIVITY = 0.15
    W_RECENCY = 0.20
    
    # Thresholds
    CRITICAL_RETRIEVABILITY = 0.20
    URGENT_RETRIEVABILITY = 0.40
    SOON_RETRIEVABILITY = 0.60
    
    # Time windows (hours)
    CRITICAL_WINDOW = 2
    URGENT_WINDOW = 12
    SOON_WINDOW = 24
    UPCOMING_WINDOW = 168  # 1 week
    
    def generate_reminders(
        self,
        concepts: list[dict],
        edges: list[dict] = None,
        limit: int = 20
    ) -> dict:
        """
        Generate revision reminders based on memory decay and priority.
        
        Args:
            concepts: List of concept dicts with scoring data.
            edges: List of edge dicts for connectivity analysis.
            limit: Maximum number of reminders to generate.
            
        Returns:
            {
                "reminders": list[dict],
                "upcoming_count": int,
                "critical_count": int,
                "next_review_time": datetime,
                "study_session_recommended": bool
            }
        """
        edges = edges or []
        adjacency = self._build_adjacency(concepts, edges)
        
        reminders = []
        critical_count = 0
        
        for concept in concepts:
            reminder = self._create_reminder(concept, adjacency)
            if reminder:
                reminders.append(reminder)
                if reminder["urgency"] == ReminderUrgency.CRITICAL:
                    critical_count += 1
        
        # Sort by priority score (highest first)
        reminders.sort(key=lambda x: x["priority_score"], reverse=True)
        reminders = reminders[:limit]
        
        # Calculate next recommended review time
        next_review = self._calculate_next_review_time(reminders)
        
        return {
            "reminders": reminders,
            "upcoming_count": len(reminders),
            "critical_count": critical_count,
            "next_review_time": next_review.isoformat() if next_review else None,
            "study_session_recommended": critical_count >= 3 or len(reminders) >= 5,
        }
    
    def smart_priority_ranking(
        self,
        concepts: list[dict],
        edges: list[dict] = None
    ) -> list[dict]:
        """
        Rank all concepts by smart priority score.
        
        Priority formula:
            priority = w1 * decay_urgency + w2 * confidence_gap + w3 * connectivity_penalty + w4 * recency_bonus
        """
        edges = edges or []
        adjacency = self._build_adjacency(concepts, edges)
        
        ranked = []
        for concept in concepts:
            priority_data = self._compute_priority_score(concept, adjacency)
            ranked.append({
                "id": concept.get("id", ""),
                "name": concept.get("name", ""),
                "category": concept.get("category", "general"),
                **priority_data
            })
        
        # Sort by priority (highest = needs most attention)
        ranked.sort(key=lambda x: x["priority_score"], reverse=True)
        
        return ranked
    
    def generate_reinforcement_tasks(
        self,
        concepts: list[dict],
        edges: list[dict] = None,
        max_tasks: int = 10
    ) -> list[dict]:
        """
        Generate specific reinforcement tasks based on learning needs.
        
        Task types:
          - quick_review: Fast flashcard-style review
          - quiz_session: Targeted quiz on weak concepts
          - concept_deep_dive: Re-read source material
          - connection_building: Link isolated concepts
          - cluster_review: Review related concept groups
          - spaced_repetition: Standard SR review
        """
        edges = edges or []
        adjacency = self._build_adjacency(concepts, edges)
        
        tasks = []
        seen_ids = set()
        
        # Get priority-ranked concepts
        ranked = self.smart_priority_ranking(concepts, edges)
        
        # Task generation strategies
        
        # 1. Critical decay → Quick review tasks
        critical_concepts = [
            c for c in ranked 
            if c["urgency"] in [ReminderUrgency.CRITICAL, ReminderUrgency.URGENT]
        ][:5]
        
        for c in critical_concepts:
            if c["id"] in seen_ids:
                continue
            seen_ids.add(c["id"])
            
            tasks.append(self._create_task(
                task_type=TaskType.QUICK_REVIEW,
                concepts=[c],
                priority=c["priority_score"],
                reason=f"Memory at {c['retrievability']:.0%} - needs immediate review",
                estimated_time_minutes=2,
            ))
        
        # 2. Low confidence → Quiz tasks
        weak_concepts = [
            c for c in ranked
            if c["confidence_score"] < 0.5 and c["id"] not in seen_ids
        ][:5]
        
        if len(weak_concepts) >= 2:
            tasks.append(self._create_task(
                task_type=TaskType.QUIZ_SESSION,
                concepts=weak_concepts,
                priority=max(c["priority_score"] for c in weak_concepts),
                reason=f"Reinforce {len(weak_concepts)} weak concepts through active recall",
                estimated_time_minutes=10,
            ))
            for c in weak_concepts:
                seen_ids.add(c["id"])
        
        # 3. Isolated nodes → Connection building
        isolated_concepts = [
            c for c in ranked
            if self._get_connection_count(c["id"], adjacency) < 2 and c["id"] not in seen_ids
        ][:3]
        
        for c in isolated_concepts:
            seen_ids.add(c["id"])
            tasks.append(self._create_task(
                task_type=TaskType.CONNECTION_BUILDING,
                concepts=[c],
                priority=c["priority_score"] * 0.8,  # Slightly lower priority
                reason=f"'{c['name']}' has few connections - ingest related content",
                estimated_time_minutes=15,
            ))
        
        # 4. Cluster review for related weak concepts
        weak_clusters = self._find_weak_clusters(ranked, adjacency)
        for cluster in weak_clusters[:2]:
            cluster_concepts = [c for c in cluster if c["id"] not in seen_ids]
            if len(cluster_concepts) >= 2:
                tasks.append(self._create_task(
                    task_type=TaskType.CLUSTER_REVIEW,
                    concepts=cluster_concepts,
                    priority=max(c["priority_score"] for c in cluster_concepts),
                    reason=f"Review cluster of {len(cluster_concepts)} related concepts together",
                    estimated_time_minutes=20,
                ))
                for c in cluster_concepts:
                    seen_ids.add(c["id"])
        
        # 5. Standard spaced repetition for remaining
        remaining = [c for c in ranked if c["id"] not in seen_ids and c["is_due"]][:5]
        for c in remaining:
            tasks.append(self._create_task(
                task_type=TaskType.SPACED_REPETITION,
                concepts=[c],
                priority=c["priority_score"],
                reason=f"Due for scheduled review",
                estimated_time_minutes=3,
            ))
        
        # Sort tasks by priority and limit
        tasks.sort(key=lambda x: x["priority"], reverse=True)
        return tasks[:max_tasks]
    
    def get_study_session(
        self,
        concepts: list[dict],
        edges: list[dict] = None,
        duration_minutes: int = 30
    ) -> dict:
        """
        Generate an optimized study session based on available time.
        
        Returns a structured session with tasks ordered for maximum retention.
        """
        tasks = self.generate_reinforcement_tasks(concepts, edges, max_tasks=20)
        
        session_tasks = []
        total_time = 0
        
        for task in tasks:
            if total_time + task["estimated_time_minutes"] <= duration_minutes:
                session_tasks.append(task)
                total_time += task["estimated_time_minutes"]
        
        # Calculate session metrics
        total_concepts = set()
        for task in session_tasks:
            for c in task["concepts"]:
                total_concepts.add(c["id"])
        
        return {
            "tasks": session_tasks,
            "total_tasks": len(session_tasks),
            "total_concepts": len(total_concepts),
            "estimated_duration_minutes": total_time,
            "requested_duration_minutes": duration_minutes,
            "efficiency_score": round(len(total_concepts) / max(1, total_time) * 10, 2),
            "session_type": self._determine_session_type(session_tasks),
        }
    
    def _create_reminder(self, concept: dict, adjacency: dict) -> Optional[dict]:
        """Create a reminder for a concept based on its review status."""
        # Get scoring data
        scoring = confidence_model.compute_confidence(concept)
        priority_data = self._compute_priority_score(concept, adjacency)
        
        # Calculate time until review needed
        stability = concept.get("stability", 0.3)
        last_reviewed = concept.get("last_reviewed")
        hours_since = ebbinghaus_engine.hours_since(last_reviewed)
        retrievability = scoring["retrievability"]
        
        # Optimal next review time
        next_review_hours = ebbinghaus_engine._optimal_interval(stability) - hours_since
        next_review_hours = max(0, next_review_hours)
        
        # Determine urgency
        urgency = self._classify_urgency(retrievability, next_review_hours)
        
        # Only create reminder if concept needs attention soon (within a week)
        if urgency == ReminderUrgency.SCHEDULED and next_review_hours > self.UPCOMING_WINDOW:
            return None
        
        return {
            "concept_id": concept.get("id", ""),
            "concept_name": concept.get("name", ""),
            "category": concept.get("category", "general"),
            "urgency": urgency.value,
            "priority_score": priority_data["priority_score"],
            "confidence_score": scoring["confidence_score"],
            "retrievability": round(retrievability, 4),
            "hours_until_due": round(next_review_hours, 2),
            "due_time": (datetime.now() + timedelta(hours=next_review_hours)).isoformat(),
            "status": scoring["status"],
            "message": self._generate_reminder_message(concept, urgency, retrievability),
            "recommended_action": self._recommend_action(concept, scoring, adjacency),
        }
    
    def _compute_priority_score(self, concept: dict, adjacency: dict) -> dict:
        """
        Compute smart priority score for a concept.
        
        Returns detailed breakdown of priority components.
        """
        scoring = confidence_model.compute_confidence(concept)
        
        # Component 1: Decay urgency (how fast is memory fading?)
        retrievability = scoring["retrievability"]
        decay_urgency = 1.0 - retrievability
        
        # Component 2: Confidence gap (how weak is this concept overall?)
        confidence_gap = 1.0 - scoring["confidence_score"]
        
        # Component 3: Connectivity penalty (isolated = higher priority)
        cid = concept.get("id", "")
        connection_count = len(adjacency.get(cid, []))
        connectivity_penalty = 1.0 / (1.0 + connection_count)
        
        # Component 4: Recency bonus (not reviewed recently = higher priority)
        hours_since = ebbinghaus_engine.hours_since(concept.get("last_reviewed"))
        # Normalize: 0-24h = low bonus, 24-168h = medium, 168+h = high
        recency_factor = min(1.0, hours_since / 168.0)
        
        # Weighted composite
        priority_score = (
            self.W_DECAY_URGENCY * decay_urgency +
            self.W_CONFIDENCE_GAP * confidence_gap +
            self.W_CONNECTIVITY * connectivity_penalty +
            self.W_RECENCY * recency_factor
        )
        priority_score = max(0.0, min(1.0, priority_score))
        
        # Determine if due for review
        stability = concept.get("stability", 0.3)
        threshold = ebbinghaus_engine.threshold
        is_due = retrievability < threshold
        
        # Classify urgency
        urgency = self._classify_urgency(retrievability, 0)
        
        return {
            "priority_score": round(priority_score, 4),
            "decay_urgency": round(decay_urgency, 4),
            "confidence_gap": round(confidence_gap, 4),
            "connectivity_penalty": round(connectivity_penalty, 4),
            "recency_factor": round(recency_factor, 4),
            "confidence_score": scoring["confidence_score"],
            "retrievability": round(retrievability, 4),
            "connection_count": connection_count,
            "hours_since_review": round(hours_since, 2),
            "is_due": is_due,
            "urgency": urgency.value,
            "status": scoring["status"],
        }
    
    def _classify_urgency(self, retrievability: float, hours_until_due: float) -> ReminderUrgency:
        """Classify reminder urgency based on memory state."""
        if retrievability < self.CRITICAL_RETRIEVABILITY or hours_until_due < self.CRITICAL_WINDOW:
            return ReminderUrgency.CRITICAL
        elif retrievability < self.URGENT_RETRIEVABILITY or hours_until_due < self.URGENT_WINDOW:
            return ReminderUrgency.URGENT
        elif retrievability < self.SOON_RETRIEVABILITY or hours_until_due < self.SOON_WINDOW:
            return ReminderUrgency.SOON
        elif hours_until_due < self.UPCOMING_WINDOW:
            return ReminderUrgency.UPCOMING
        return ReminderUrgency.SCHEDULED
    
    def _generate_reminder_message(
        self, concept: dict, urgency: ReminderUrgency, retrievability: float
    ) -> str:
        """Generate a human-readable reminder message."""
        name = concept.get("name", "Concept")
        
        messages = {
            ReminderUrgency.CRITICAL: f"⚠️ Critical: '{name}' is fading fast ({retrievability:.0%} retention). Review now!",
            ReminderUrgency.URGENT: f"🔴 Urgent: '{name}' needs review soon ({retrievability:.0%} retention).",
            ReminderUrgency.SOON: f"🟡 Soon: Time to refresh '{name}' ({retrievability:.0%} retention).",
            ReminderUrgency.UPCOMING: f"🔵 Upcoming: '{name}' review scheduled.",
            ReminderUrgency.SCHEDULED: f"📅 Scheduled: '{name}' is on track.",
        }
        return messages.get(urgency, f"Review '{name}'")
    
    def _recommend_action(self, concept: dict, scoring: dict, adjacency: dict) -> str:
        """Recommend specific action for the concept."""
        cid = concept.get("id", "")
        connections = len(adjacency.get(cid, []))
        
        if scoring["retrievability"] < 0.3:
            return "quick_review"
        elif scoring["quiz_accuracy"] < 0.5 and concept.get("quiz_total", 0) > 0:
            return "quiz_practice"
        elif connections < 2:
            return "connection_building"
        elif scoring["confidence_score"] < 0.5:
            return "deep_review"
        return "spaced_repetition"
    
    def _create_task(
        self,
        task_type: TaskType,
        concepts: list[dict],
        priority: float,
        reason: str,
        estimated_time_minutes: int
    ) -> dict:
        """Create a reinforcement task object."""
        concept_names = [c.get("name", "") for c in concepts]
        concept_ids = [c.get("id", "") for c in concepts]
        
        task_descriptions = {
            TaskType.QUICK_REVIEW: "Quick flashcard review to reinforce memory",
            TaskType.QUIZ_SESSION: "Active recall quiz to strengthen understanding",
            TaskType.CONCEPT_DEEP_DIVE: "Re-read source material for deeper understanding",
            TaskType.CONNECTION_BUILDING: "Ingest related content to build knowledge connections",
            TaskType.CLUSTER_REVIEW: "Review related concepts together for better retention",
            TaskType.SPACED_REPETITION: "Scheduled spaced repetition review",
        }
        
        return {
            "task_type": task_type.value,
            "task_description": task_descriptions.get(task_type, "Review concepts"),
            "concepts": concepts,
            "concept_ids": concept_ids,
            "concept_names": concept_names,
            "priority": round(priority, 4),
            "reason": reason,
            "estimated_time_minutes": estimated_time_minutes,
            "created_at": datetime.now().isoformat(),
        }
    
    def _build_adjacency(self, concepts: list[dict], edges: list[dict]) -> dict:
        """Build adjacency map from edges."""
        adj: dict[str, list[str]] = {}
        concept_ids = {c.get("id", "") for c in concepts}
        
        for c in concepts:
            cid = c.get("id", "")
            if cid:
                adj[cid] = []
        
        for edge in edges:
            src = edge.get("source", "")
            tgt = edge.get("target", "")
            
            if src in concept_ids and tgt in concept_ids:
                adj.setdefault(src, []).append(tgt)
                adj.setdefault(tgt, []).append(src)
        
        return adj
    
    def _get_connection_count(self, concept_id: str, adjacency: dict) -> int:
        """Get number of connections for a concept."""
        return len(adjacency.get(concept_id, []))
    
    def _find_weak_clusters(
        self, ranked_concepts: list[dict], adjacency: dict
    ) -> list[list[dict]]:
        """Find clusters of connected weak concepts."""
        weak_ids = {c["id"] for c in ranked_concepts if c["confidence_score"] < 0.5}
        concept_map = {c["id"]: c for c in ranked_concepts}
        
        visited = set()
        clusters = []
        
        for wid in weak_ids:
            if wid in visited or wid not in adjacency:
                continue
            
            cluster = []
            queue = [wid]
            
            while queue:
                current = queue.pop(0)
                if current in visited or current not in weak_ids:
                    continue
                
                visited.add(current)
                if current in concept_map:
                    cluster.append(concept_map[current])
                
                for neighbor in adjacency.get(current, []):
                    if neighbor not in visited and neighbor in weak_ids:
                        queue.append(neighbor)
            
            if len(cluster) >= 2:
                clusters.append(cluster)
        
        # Sort by average priority
        clusters.sort(
            key=lambda c: sum(x["priority_score"] for x in c) / len(c),
            reverse=True
        )
        
        return clusters
    
    def _calculate_next_review_time(self, reminders: list[dict]) -> Optional[datetime]:
        """Calculate when the next review should happen."""
        if not reminders:
            return None
        
        # Find the most critical item
        for reminder in reminders:
            if reminder["urgency"] in [ReminderUrgency.CRITICAL.value, ReminderUrgency.URGENT.value]:
                return datetime.now()  # Review now!
        
        # Otherwise, return earliest due time
        try:
            earliest = min(
                (datetime.fromisoformat(r["due_time"]) for r in reminders if r.get("due_time")),
                default=datetime.now() + timedelta(hours=24)
            )
            return earliest
        except (ValueError, TypeError):
            return datetime.now() + timedelta(hours=24)
    
    def _determine_session_type(self, tasks: list[dict]) -> str:
        """Determine the type of study session based on task composition."""
        if not tasks:
            return "maintenance"
        
        task_types = [t["task_type"] for t in tasks]
        
        if task_types.count(TaskType.QUICK_REVIEW.value) >= len(tasks) * 0.5:
            return "urgent_review"
        elif task_types.count(TaskType.QUIZ_SESSION.value) >= 2:
            return "active_recall"
        elif task_types.count(TaskType.CONNECTION_BUILDING.value) >= 2:
            return "knowledge_building"
        elif task_types.count(TaskType.CLUSTER_REVIEW.value) >= 1:
            return "cluster_reinforcement"
        return "balanced_review"


# Singleton
revision_scheduler = RevisionScheduler()
