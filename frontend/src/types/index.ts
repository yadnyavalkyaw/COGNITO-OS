// ─── Content Types ──────────────────────────────────────────

export type ContentType = "text" | "url" | "pdf" | "note" | "highlight" | "youtube";

export interface Content {
  id: string;
  title: string;
  body: string;
  content_type: ContentType;
  source_url?: string;
  tags: string[];
  concepts_extracted: number;
  created_at: string;
  updated_at: string;
}

export interface ContentCreate {
  title: string;
  body: string;
  content_type: ContentType;
  source_url?: string;
  tags: string[];
}

export interface IngestionResult {
  id: string;
  title: string;
  content_type: string;
  source_url: string;
  tags: string[];
  concepts_extracted: number;
  relations_created: number;
  preprocessing: {
    original_length: number;
    cleaned_length: number;
    chunks_processed: number;
    language: string;
  };
  created_at: string;
  pdf_metadata?: Record<string, any>;
  youtube_metadata?: Record<string, any>;
  url_metadata?: Record<string, any>;
}

export interface IngestionCapabilities {
  text: boolean;
  pdf: boolean;
  youtube: boolean;
  url: boolean;
}

// ─── Concept Types ──────────────────────────────────────────

export interface Concept {
  id: string;
  name: string;
  description: string;
  category: string;
  confidence_score: number;
  retrievability: number;
  stability: number;
  review_count: number;
  quiz_accuracy?: number;
  review_frequency_score?: number;
  status?: "mastered" | "strong" | "moderate" | "weak" | "critical";
  last_reviewed?: string;
  next_review?: string;
  related_concepts: string[];
  source_content_ids: string[];
  urgency?: "critical" | "high" | "medium" | "low";
  is_due?: boolean;
  created_at: string;
  updated_at: string;
}

// ─── Knowledge Graph Types ──────────────────────────────────

export interface GraphNode {
  id: string;
  label: string;
  category: string;
  confidence: number;
  retrievability: number;
  size: number;
  is_weak?: boolean;
  is_isolated?: boolean;
  is_decaying?: boolean;
}

export interface GraphEdge {
  source: string;
  target: string;
  relation_type: string;
  weight: number;
}

export interface KnowledgeGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  total_concepts: number;
  total_relations: number;
  weak_summary?: {
    total_concepts: number;
    weak_count: number;
    isolated_count: number;
    rapid_decay_count: number;
    health_ratio: number;
    needs_attention: boolean;
  };
}

// ─── Quiz Types ─────────────────────────────────────────────

export type QuestionType =
  | "multiple_choice"
  | "true_false"
  | "short_answer"
  | "fill_blank"
  | "connect";

export interface QuizQuestion {
  id: string;
  concept_id: string;
  concept_name: string;
  question: string;
  question_type: QuestionType;
  options: string[];
  difficulty: number;
  points: number;
}

export interface QuizSession {
  session_id: string;
  questions: QuizQuestion[];
  total_questions: number;
}

export interface QuizAnswer {
  question_id: string;
  concept_id: string;
  user_answer: string;
  time_taken_seconds: number;
}

export interface QuizResult {
  session_id: string;
  total_questions: number;
  correct_answers: number;
  score: number;
  time_taken_seconds: number;
  concept_updates: ConceptUpdate[];
  recommendations: string[];
}

export interface ConceptUpdate {
  concept_id: string;
  concept_name: string;
  was_correct: boolean;
  new_stability: number;
  next_review_hours: number;
  score: number;
  feedback: string;
}

// ─── Analytics Types ────────────────────────────────────────

export interface CognitiveOverview {
  total_concepts: number;
  total_content: number;
  average_confidence: number;
  average_retrievability: number;
  concepts_at_risk: number;
  concepts_mastered: number;
  total_reviews: number;
  streak_days: number;
  knowledge_score: number;
}

export interface CategoryBreakdown {
  category: string;
  concept_count: number;
  average_confidence: number;
  average_retrievability: number;
}

export interface RetentionTrend {
  date: string;
  retrievability: number;
  concepts_reviewed: number;
  new_concepts: number;
}

export interface AnalyticsDashboard {
  overview: CognitiveOverview;
  velocity: any[];
  categories: CategoryBreakdown[];
  retention_trend: RetentionTrend[];
  due_concepts: any[];
  strongest_concepts: any[];
  weakest_concepts: any[];
}

// ─── Auth Types ─────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

// ─── Weak Node Detection Types ──────────────────────────────

export interface WeakNode {
  id: string;
  name: string;
  category: string;
  confidence_score: number;
  retrievability: number;
  status: string;
  review_count: number;
  reason: string;
  severity: "critical" | "high" | "medium" | "low";
}

export interface WeakCluster {
  nodes: { id: string; name: string; category: string; confidence_score: number }[];
  size: number;
  average_confidence: number;
  categories: string[];
  severity: string;
}

export interface ReinforcementAction {
  action: string;
  task_type?: string;
  priority: "critical" | "high" | "medium" | "low";
  priority_score?: number;
  concept_id?: string;
  concept_ids?: string[];
  concept_name?: string;
  concept_names?: string[];
  category?: string;
  categories?: string[];
  reason: string;
  suggestion: string;
  estimated_time_minutes?: number;
  instructions?: string[];
  metrics?: Record<string, number | string>;
}

export interface WeakNodeDetectionResult {
  weak_nodes: WeakNode[];
  weak_clusters: WeakCluster[];
  isolated_nodes: { id: string; name: string; category: string; connection_count: number; reason: string }[];
  rapid_decay_nodes: { id: string; name: string; category: string; stability: number; retrievability: number; urgency: string; reason: string }[];
  reinforcement_plan: ReinforcementAction[];
  summary: {
    total_concepts: number;
    weak_count: number;
    isolated_count: number;
    rapid_decay_count: number;
    weak_cluster_count: number;
    health_ratio: number;
    needs_attention: boolean;
  };
}

export interface ConfidenceBreakdown {
  concept_id: string;
  concept_name: string;
  confidence_score: number;
  quiz_accuracy: number;
  review_frequency_score: number;
  retrievability: number;
  status: string;
  components: {
    quiz_weight: number;
    review_weight: number;
    retrievability_weight: number;
    quiz_correct: number;
    quiz_total: number;
    review_count: number;
    hours_since_review: number;
    stability: number;
  };
}

// ─── Revision Reminder Types ────────────────────────────────

export type ReminderUrgency = "critical" | "urgent" | "soon" | "upcoming" | "scheduled";

export interface RevisionReminder {
  concept_id: string;
  concept_name: string;
  category: string;
  urgency: ReminderUrgency;
  priority_score: number;
  confidence_score: number;
  retrievability: number;
  hours_until_due: number;
  due_time: string;
  status: string;
  message: string;
  recommended_action: string;
}

export interface RemindersResult {
  reminders: RevisionReminder[];
  upcoming_count: number;
  critical_count: number;
  next_review_time: string | null;
  study_session_recommended: boolean;
}

// ─── Priority Queue Types ───────────────────────────────────

export interface PriorityQueueItem {
  id: string;
  name: string;
  category: string;
  priority_score: number;
  confidence_score: number;
  retrievability: number;
  status: string;
  connections: number;
  hours_since_review: number;
  is_due: boolean;
  urgency: ReminderUrgency;
  components: {
    decay_urgency: number;
    confidence_gap: number;
    connectivity_penalty: number;
    recency_factor: number;
  };
}

export interface PriorityQueueResult {
  queue: PriorityQueueItem[];
  total: number;
  due_count: number;
  critical_count: number;
  average_priority: number;
}

// ─── Reinforcement Task Types ───────────────────────────────

export type TaskType = 
  | "quick_review"
  | "quiz_session"
  | "concept_deep_dive"
  | "connection_building"
  | "cluster_review"
  | "spaced_repetition"
  | "targeted_review";

export interface ReinforcementTask {
  task_type: TaskType;
  task_description: string;
  concepts: Array<{
    id: string;
    name: string;
    category?: string;
    priority_score?: number;
  }>;
  concept_ids: string[];
  concept_names: string[];
  priority: number;
  reason: string;
  estimated_time_minutes: number;
  created_at: string;
}

export interface ReinforcementTasksResult {
  tasks: ReinforcementTask[];
  total_tasks: number;
  estimated_total_time: number;
}

// ─── Study Session Types ────────────────────────────────────

export type SessionType = 
  | "urgent_review"
  | "active_recall"
  | "knowledge_building"
  | "cluster_reinforcement"
  | "balanced_review"
  | "maintenance"
  | "empty";

export interface StudySession {
  tasks: ReinforcementTask[];
  total_tasks: number;
  total_concepts: number;
  estimated_duration_minutes: number;
  requested_duration_minutes: number;
  efficiency_score: number;
  session_type: SessionType;
}

// ─── Smart Ranking Types ────────────────────────────────────

export interface SmartRankingResult {
  ranking: PriorityQueueItem[];
  total: number;
  summary: {
    critical_count: number;
    high_priority_count: number;
    due_count: number;
    average_priority: number;
  };
}

// ─── Engagement Metrics Types ───────────────────────────────

export interface GraphCompletionMetrics {
  total_concepts: number;
  mastered_concepts: number;
  weak_concepts: number;
  isolated_concepts: number;
  completion_rate: number;
  health_ratio: number;
}

export interface QuizFrequencyMetrics {
  total_quizzes: number;
  quizzes_7d: number;
  quizzes_30d: number;
  daily_average: number;
  weekly_average: number;
  last_quiz_date: string | null;
  total_questions_answered: number;
  average_score: number;
}

export interface WeakNodeResolutionMetrics {
  total_weak_nodes_detected: number;
  weak_nodes_resolved: number;
  resolution_rate: number;
  current_weak_count: number;
  average_resolution_time_hours: number;
}

export interface RetentionMetricsData {
  retention_7d: number;
  retention_30d: number;
  trend_7d: "improving" | "stable" | "declining";
  trend_30d: "improving" | "stable" | "declining";
  concepts_at_risk: number;
  retention_history: { date: string; retrievability: number; count: number }[];
}

export interface MasteryGrowthMetrics {
  concepts_mastered_total: number;
  concepts_mastered_7d: number;
  concepts_mastered_30d: number;
  growth_rate_weekly: number;
  growth_rate_monthly: number;
  streak_days: number;
  mastery_history: { week: string; mastered: number }[];
}

export interface UserEngagementMetrics {
  user_id: string;
  calculated_at: string;
  overall_health_score: number;
  graph_completion: GraphCompletionMetrics;
  quiz_frequency: QuizFrequencyMetrics;
  weak_node_resolution: WeakNodeResolutionMetrics;
  retention: RetentionMetricsData;
  mastery_growth: MasteryGrowthMetrics;
}
