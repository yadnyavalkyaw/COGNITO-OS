"""
Metrics Tracking Service

Calculates and stores user engagement metrics:
- Knowledge graph completion rate
- Quiz frequency
- Weak node resolution rate
- 7-day retention
- 30-day retention
- Mastery growth
"""

from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, asdict
from collections import defaultdict


@dataclass
class GraphCompletionMetrics:
    """Knowledge graph completion metrics"""
    total_concepts: int
    mastered_concepts: int
    weak_concepts: int
    isolated_concepts: int
    completion_rate: float  # % of concepts mastered
    health_ratio: float     # % of concepts not weak


@dataclass
class QuizFrequencyMetrics:
    """Quiz engagement metrics"""
    total_quizzes: int
    quizzes_7d: int
    quizzes_30d: int
    daily_average: float
    weekly_average: float
    last_quiz_date: Optional[str]
    total_questions_answered: int
    average_score: float


@dataclass
class WeakNodeResolutionMetrics:
    """Weak node resolution tracking"""
    total_weak_nodes_detected: int
    weak_nodes_resolved: int
    resolution_rate: float  # % resolved
    current_weak_count: int
    average_resolution_time_hours: float


@dataclass
class RetentionMetrics:
    """7-day and 30-day retention metrics"""
    retention_7d: float     # Average retrievability last 7 days
    retention_30d: float    # Average retrievability last 30 days
    trend_7d: str           # "improving", "stable", "declining"
    trend_30d: str
    concepts_at_risk: int
    retention_history: List[Dict[str, Any]]


@dataclass
class MasteryGrowthMetrics:
    """Mastery growth tracking"""
    concepts_mastered_total: int
    concepts_mastered_7d: int
    concepts_mastered_30d: int
    growth_rate_weekly: float    # Concepts mastered per week
    growth_rate_monthly: float   # Concepts mastered per month
    streak_days: int
    mastery_history: List[Dict[str, Any]]


@dataclass
class UserEngagementMetrics:
    """Combined engagement metrics"""
    user_id: str
    calculated_at: str
    graph_completion: GraphCompletionMetrics
    quiz_frequency: QuizFrequencyMetrics
    weak_node_resolution: WeakNodeResolutionMetrics
    retention: RetentionMetrics
    mastery_growth: MasteryGrowthMetrics
    overall_health_score: float


class MetricsTracker:
    """
    Tracks and calculates user engagement metrics
    """
    
    def __init__(self, neo4j_client: Any):
        self.neo4j = neo4j_client
        self._metrics_cache: Dict[str, UserEngagementMetrics] = {}
        self._cache_ttl = 300  # 5 minutes
        self._cache_timestamps: Dict[str, datetime] = {}
    
    async def calculate_all_metrics(self, user_id: str) -> UserEngagementMetrics:
        """
        Calculate all engagement metrics for a user
        """
        # Check cache
        cache_key = f"metrics:{user_id}"
        if self._is_cache_valid(cache_key):
            return self._metrics_cache[cache_key]
        
        # Calculate each metric category
        graph_metrics = await self._calculate_graph_completion(user_id)
        quiz_metrics = await self._calculate_quiz_frequency(user_id)
        weak_node_metrics = await self._calculate_weak_node_resolution(user_id)
        retention_metrics = await self._calculate_retention(user_id)
        mastery_metrics = await self._calculate_mastery_growth(user_id)
        
        # Calculate overall health score
        overall_score = self._calculate_overall_health(
            graph_metrics, quiz_metrics, weak_node_metrics, 
            retention_metrics, mastery_metrics
        )
        
        metrics = UserEngagementMetrics(
            user_id=user_id,
            calculated_at=datetime.utcnow().isoformat(),
            graph_completion=graph_metrics,
            quiz_frequency=quiz_metrics,
            weak_node_resolution=weak_node_metrics,
            retention=retention_metrics,
            mastery_growth=mastery_metrics,
            overall_health_score=overall_score
        )
        
        # Cache result
        self._metrics_cache[cache_key] = metrics
        self._cache_timestamps[cache_key] = datetime.utcnow()
        
        return metrics
    
    def _is_cache_valid(self, cache_key: str) -> bool:
        """Check if cached metrics are still valid"""
        if cache_key not in self._cache_timestamps:
            return False
        age = (datetime.utcnow() - self._cache_timestamps[cache_key]).total_seconds()
        return age < self._cache_ttl
    
    async def _calculate_graph_completion(self, user_id: str) -> GraphCompletionMetrics:
        """Calculate knowledge graph completion metrics"""
        query = """
        MATCH (c:Concept {user_id: $user_id})
        WITH 
            count(c) as total,
            sum(CASE WHEN c.confidence_score >= 0.8 THEN 1 ELSE 0 END) as mastered,
            sum(CASE WHEN c.confidence_score < 0.4 THEN 1 ELSE 0 END) as weak
        OPTIONAL MATCH (iso:Concept {user_id: $user_id})
        WHERE NOT (iso)-[:RELATES_TO]-()
        WITH total, mastered, weak, count(DISTINCT iso) as isolated
        RETURN total, mastered, weak, isolated
        """
        
        result = await self.neo4j.execute_query(query, {"user_id": user_id})
        
        if not result or not result[0]:
            return GraphCompletionMetrics(
                total_concepts=0, mastered_concepts=0, weak_concepts=0,
                isolated_concepts=0, completion_rate=0, health_ratio=1.0
            )
        
        data = result[0]
        total = data.get("total", 0)
        mastered = data.get("mastered", 0)
        weak = data.get("weak", 0)
        isolated = data.get("isolated", 0)
        
        completion_rate = (mastered / total * 100) if total > 0 else 0
        health_ratio = ((total - weak) / total * 100) if total > 0 else 100
        
        return GraphCompletionMetrics(
            total_concepts=total,
            mastered_concepts=mastered,
            weak_concepts=weak,
            isolated_concepts=isolated,
            completion_rate=round(completion_rate, 2),
            health_ratio=round(health_ratio, 2)
        )
    
    async def _calculate_quiz_frequency(self, user_id: str) -> QuizFrequencyMetrics:
        """Calculate quiz frequency metrics"""
        now = datetime.utcnow()
        seven_days_ago = (now - timedelta(days=7)).isoformat()
        thirty_days_ago = (now - timedelta(days=30)).isoformat()
        
        query = """
        MATCH (q:QuizSession {user_id: $user_id})
        WITH 
            count(q) as total_quizzes,
            sum(CASE WHEN q.completed_at >= $seven_days_ago THEN 1 ELSE 0 END) as quizzes_7d,
            sum(CASE WHEN q.completed_at >= $thirty_days_ago THEN 1 ELSE 0 END) as quizzes_30d,
            max(q.completed_at) as last_quiz,
            sum(q.total_questions) as total_questions,
            avg(q.score) as avg_score,
            min(q.completed_at) as first_quiz
        RETURN total_quizzes, quizzes_7d, quizzes_30d, last_quiz, 
               total_questions, avg_score, first_quiz
        """
        
        result = await self.neo4j.execute_query(query, {
            "user_id": user_id,
            "seven_days_ago": seven_days_ago,
            "thirty_days_ago": thirty_days_ago
        })
        
        if not result or not result[0]:
            return QuizFrequencyMetrics(
                total_quizzes=0, quizzes_7d=0, quizzes_30d=0,
                daily_average=0, weekly_average=0, last_quiz_date=None,
                total_questions_answered=0, average_score=0
            )
        
        data = result[0]
        total = data.get("total_quizzes", 0)
        first_quiz = data.get("first_quiz")
        
        # Calculate days active
        days_active = 1
        if first_quiz:
            try:
                first_date = datetime.fromisoformat(first_quiz.replace("Z", "+00:00"))
                days_active = max(1, (now - first_date.replace(tzinfo=None)).days)
            except (ValueError, AttributeError):
                days_active = 1
        
        daily_avg = total / days_active if days_active > 0 else 0
        weekly_avg = total / (days_active / 7) if days_active >= 7 else total
        
        return QuizFrequencyMetrics(
            total_quizzes=total,
            quizzes_7d=data.get("quizzes_7d", 0),
            quizzes_30d=data.get("quizzes_30d", 0),
            daily_average=round(daily_avg, 2),
            weekly_average=round(weekly_avg, 2),
            last_quiz_date=data.get("last_quiz"),
            total_questions_answered=data.get("total_questions", 0) or 0,
            average_score=round(data.get("avg_score", 0) or 0, 2)
        )
    
    async def _calculate_weak_node_resolution(self, user_id: str) -> WeakNodeResolutionMetrics:
        """Calculate weak node resolution rate"""
        query = """
        MATCH (c:Concept {user_id: $user_id})
        WITH 
            sum(CASE WHEN c.was_weak = true AND c.confidence_score >= 0.5 THEN 1 ELSE 0 END) as resolved,
            sum(CASE WHEN c.was_weak = true THEN 1 ELSE 0 END) as total_detected,
            sum(CASE WHEN c.confidence_score < 0.4 THEN 1 ELSE 0 END) as current_weak
        OPTIONAL MATCH (c2:Concept {user_id: $user_id})
        WHERE c2.was_weak = true AND c2.weak_resolved_at IS NOT NULL
        WITH resolved, total_detected, current_weak, 
             avg(duration.inHours(datetime(c2.weak_detected_at), datetime(c2.weak_resolved_at))) as avg_time
        RETURN resolved, total_detected, current_weak, avg_time
        """
        
        result = await self.neo4j.execute_query(query, {"user_id": user_id})
        
        if not result or not result[0]:
            return WeakNodeResolutionMetrics(
                total_weak_nodes_detected=0, weak_nodes_resolved=0,
                resolution_rate=100, current_weak_count=0,
                average_resolution_time_hours=0
            )
        
        data = result[0]
        total_detected = data.get("total_detected", 0)
        resolved = data.get("resolved", 0)
        
        resolution_rate = (resolved / total_detected * 100) if total_detected > 0 else 100
        
        return WeakNodeResolutionMetrics(
            total_weak_nodes_detected=total_detected,
            weak_nodes_resolved=resolved,
            resolution_rate=round(resolution_rate, 2),
            current_weak_count=data.get("current_weak", 0),
            average_resolution_time_hours=round(data.get("avg_time") or 0, 2)
        )
    
    async def _calculate_retention(self, user_id: str) -> RetentionMetrics:
        """Calculate 7-day and 30-day retention metrics"""
        now = datetime.utcnow()
        
        # Get daily retrievability averages for the last 30 days
        query = """
        MATCH (c:Concept {user_id: $user_id})
        WHERE c.last_reviewed IS NOT NULL
        WITH c, date(c.last_reviewed) as review_date
        WITH review_date, avg(c.retrievability) as avg_ret, count(c) as concept_count
        ORDER BY review_date DESC
        LIMIT 30
        RETURN collect({date: toString(review_date), retrievability: avg_ret, count: concept_count}) as history
        """
        
        result = await self.neo4j.execute_query(query, {"user_id": user_id})
        
        history = []
        if result and result[0]:
            history = result[0].get("history", [])
        
        # Calculate averages
        last_7 = history[:7] if len(history) >= 7 else history
        last_30 = history[:30]
        
        retention_7d = sum(h.get("retrievability", 0) for h in last_7) / len(last_7) if last_7 else 0
        retention_30d = sum(h.get("retrievability", 0) for h in last_30) / len(last_30) if last_30 else 0
        
        # Calculate trends
        def get_trend(data: List[Dict]) -> str:
            if len(data) < 3:
                return "stable"
            recent = sum(d.get("retrievability", 0) for d in data[:len(data)//2]) / (len(data)//2)
            older = sum(d.get("retrievability", 0) for d in data[len(data)//2:]) / (len(data) - len(data)//2)
            if recent > older + 0.05:
                return "improving"
            elif recent < older - 0.05:
                return "declining"
            return "stable"
        
        trend_7d = get_trend(last_7)
        trend_30d = get_trend(last_30)
        
        # Get concepts at risk
        at_risk_query = """
        MATCH (c:Concept {user_id: $user_id})
        WHERE c.retrievability < 0.3
        RETURN count(c) as at_risk
        """
        at_risk_result = await self.neo4j.execute_query(at_risk_query, {"user_id": user_id})
        at_risk = at_risk_result[0].get("at_risk", 0) if at_risk_result else 0
        
        return RetentionMetrics(
            retention_7d=round(retention_7d * 100, 2),
            retention_30d=round(retention_30d * 100, 2),
            trend_7d=trend_7d,
            trend_30d=trend_30d,
            concepts_at_risk=at_risk,
            retention_history=history
        )
    
    async def _calculate_mastery_growth(self, user_id: str) -> MasteryGrowthMetrics:
        """Calculate mastery growth metrics"""
        now = datetime.utcnow()
        seven_days_ago = (now - timedelta(days=7)).isoformat()
        thirty_days_ago = (now - timedelta(days=30)).isoformat()
        
        query = """
        MATCH (c:Concept {user_id: $user_id})
        WHERE c.confidence_score >= 0.8
        WITH 
            count(c) as total_mastered,
            sum(CASE WHEN c.mastered_at >= $seven_days_ago THEN 1 ELSE 0 END) as mastered_7d,
            sum(CASE WHEN c.mastered_at >= $thirty_days_ago THEN 1 ELSE 0 END) as mastered_30d
        RETURN total_mastered, mastered_7d, mastered_30d
        """
        
        result = await self.neo4j.execute_query(query, {
            "user_id": user_id,
            "seven_days_ago": seven_days_ago,
            "thirty_days_ago": thirty_days_ago
        })
        
        total = 0
        mastered_7d = 0
        mastered_30d = 0
        
        if result and result[0]:
            total = result[0].get("total_mastered", 0)
            mastered_7d = result[0].get("mastered_7d", 0)
            mastered_30d = result[0].get("mastered_30d", 0)
        
        # Get streak
        streak_query = """
        MATCH (u:User {id: $user_id})
        RETURN u.streak_days as streak
        """
        streak_result = await self.neo4j.execute_query(streak_query, {"user_id": user_id})
        streak = streak_result[0].get("streak", 0) if streak_result else 0
        
        # Weekly and monthly growth rates
        growth_weekly = mastered_7d / 1  # Per week
        growth_monthly = mastered_30d / 4.28  # Per week (30 days / 7)
        
        # Get mastery history (weekly breakdown)
        history_query = """
        MATCH (c:Concept {user_id: $user_id})
        WHERE c.mastered_at IS NOT NULL
        WITH c, date(c.mastered_at) as mastered_date
        WITH date.truncate('week', mastered_date) as week_start, count(c) as mastered
        ORDER BY week_start DESC
        LIMIT 12
        RETURN collect({week: toString(week_start), mastered: mastered}) as history
        """
        history_result = await self.neo4j.execute_query(history_query, {"user_id": user_id})
        history = history_result[0].get("history", []) if history_result else []
        
        return MasteryGrowthMetrics(
            concepts_mastered_total=total,
            concepts_mastered_7d=mastered_7d,
            concepts_mastered_30d=mastered_30d,
            growth_rate_weekly=round(growth_weekly, 2),
            growth_rate_monthly=round(growth_monthly, 2),
            streak_days=streak,
            mastery_history=history
        )
    
    def _calculate_overall_health(
        self,
        graph: GraphCompletionMetrics,
        quiz: QuizFrequencyMetrics,
        weak: WeakNodeResolutionMetrics,
        retention: RetentionMetrics,
        mastery: MasteryGrowthMetrics
    ) -> float:
        """
        Calculate overall knowledge health score (0-100)
        
        Weights:
        - Graph completion: 25%
        - Quiz engagement: 15%
        - Weak node resolution: 20%
        - Retention: 25%
        - Mastery growth: 15%
        """
        # Normalize each metric to 0-100 scale
        graph_score = graph.completion_rate
        quiz_score = min(100, quiz.weekly_average * 20)  # Target: 5 quizzes/week
        weak_score = weak.resolution_rate
        retention_score = retention.retention_30d
        
        # Mastery growth: target is 5 concepts/week
        mastery_score = min(100, mastery.growth_rate_weekly * 20)
        
        # Weighted average
        overall = (
            graph_score * 0.25 +
            quiz_score * 0.15 +
            weak_score * 0.20 +
            retention_score * 0.25 +
            mastery_score * 0.15
        )
        
        return round(overall, 2)
    
    def metrics_to_dict(self, metrics: UserEngagementMetrics) -> Dict[str, Any]:
        """Convert metrics to dictionary for API response"""
        return {
            "user_id": metrics.user_id,
            "calculated_at": metrics.calculated_at,
            "overall_health_score": metrics.overall_health_score,
            "graph_completion": asdict(metrics.graph_completion),
            "quiz_frequency": asdict(metrics.quiz_frequency),
            "weak_node_resolution": asdict(metrics.weak_node_resolution),
            "retention": asdict(metrics.retention),
            "mastery_growth": asdict(metrics.mastery_growth)
        }


# ─── Event Tracking ──────────────────────────────────────────

@dataclass
class TrackingEvent:
    """Represents an analytics event to be tracked"""
    event_name: str
    user_id: str
    properties: Dict[str, Any]
    timestamp: str


class EventTracker:
    """
    Stores and processes analytics events for backend tracking
    """
    
    def __init__(self, neo4j_client: Any):
        self.neo4j = neo4j_client
        self._event_buffer: List[TrackingEvent] = []
        self._buffer_size = 100
    
    async def track(self, event_name: str, user_id: str, properties: Dict[str, Any] = None) -> None:
        """Track an analytics event"""
        event = TrackingEvent(
            event_name=event_name,
            user_id=user_id,
            properties=properties or {},
            timestamp=datetime.utcnow().isoformat()
        )
        
        self._event_buffer.append(event)
        
        # Flush if buffer is full
        if len(self._event_buffer) >= self._buffer_size:
            await self.flush()
    
    async def flush(self) -> None:
        """Persist buffered events to database"""
        if not self._event_buffer:
            return
        
        events_to_store = self._event_buffer.copy()
        self._event_buffer.clear()
        
        # Batch insert events
        query = """
        UNWIND $events AS event
        CREATE (e:AnalyticsEvent {
            event_name: event.event_name,
            user_id: event.user_id,
            properties: event.properties,
            timestamp: event.timestamp
        })
        """
        
        events_data = [
            {
                "event_name": e.event_name,
                "user_id": e.user_id,
                "properties": str(e.properties),  # Store as string for Neo4j
                "timestamp": e.timestamp
            }
            for e in events_to_store
        ]
        
        await self.neo4j.execute_query(query, {"events": events_data})
    
    async def track_quiz_completed(
        self, 
        user_id: str, 
        score: float, 
        correct: int, 
        total: int,
        time_taken: int
    ) -> None:
        """Track quiz completion event"""
        await self.track("quiz_completed", user_id, {
            "score": score,
            "correct_answers": correct,
            "total_questions": total,
            "time_taken_seconds": time_taken,
            "accuracy_rate": (correct / total * 100) if total > 0 else 0
        })
    
    async def track_concept_mastered(self, user_id: str, concept_id: str, concept_name: str) -> None:
        """Track concept mastery event"""
        await self.track("concept_mastered", user_id, {
            "concept_id": concept_id,
            "concept_name": concept_name
        })
    
    async def track_weak_node_resolved(
        self, 
        user_id: str, 
        concept_id: str, 
        resolution_method: str
    ) -> None:
        """Track weak node resolution"""
        await self.track("weak_node_resolved", user_id, {
            "concept_id": concept_id,
            "resolution_method": resolution_method
        })
    
    async def track_content_ingested(
        self,
        user_id: str,
        content_type: str,
        concepts_extracted: int,
        relations_created: int
    ) -> None:
        """Track content ingestion"""
        await self.track("content_ingested", user_id, {
            "content_type": content_type,
            "concepts_extracted": concepts_extracted,
            "relations_created": relations_created
        })


# ─── Singleton Instances ─────────────────────────────────────

_metrics_tracker: Optional[MetricsTracker] = None
_event_tracker: Optional[EventTracker] = None


def init_metrics_tracker(neo4j_client: Any) -> MetricsTracker:
    """Initialize the metrics tracker singleton"""
    global _metrics_tracker
    if _metrics_tracker is None:
        _metrics_tracker = MetricsTracker(neo4j_client)
    return _metrics_tracker


def init_event_tracker(neo4j_client: Any) -> EventTracker:
    """Initialize the event tracker singleton"""
    global _event_tracker
    if _event_tracker is None:
        _event_tracker = EventTracker(neo4j_client)
    return _event_tracker


def get_metrics_tracker() -> Optional[MetricsTracker]:
    """Get the metrics tracker instance"""
    return _metrics_tracker


def get_event_tracker() -> Optional[EventTracker]:
    """Get the event tracker instance"""
    return _event_tracker
