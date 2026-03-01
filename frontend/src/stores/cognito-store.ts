import { create } from "zustand";
import { api } from "@/lib/api";
import { analytics } from "@/lib/analytics";
import type {
  Concept,
  Content,
  KnowledgeGraphData,
  AnalyticsDashboard,
  QuizSession,
  QuizResult,
  WeakNodeDetectionResult,
  IngestionResult,
  IngestionCapabilities,
  RemindersResult,
  PriorityQueueResult,
  ReinforcementTasksResult,
  StudySession,
  SmartRankingResult,
  UserEngagementMetrics,
} from "@/types";

interface CognitoStore {
  // Content
  content: Content[];
  contentLoading: boolean;
  fetchContent: () => Promise<void>;
  ingestContent: (data: any) => Promise<Content>;

  // Multi-Source Ingestion
  ingestionCapabilities: IngestionCapabilities | null;
  ingestionLoading: boolean;
  fetchCapabilities: () => Promise<void>;
  ingestPdf: (file: File, tags?: string) => Promise<IngestionResult>;
  ingestYouTube: (url: string, tags?: string) => Promise<IngestionResult>;
  ingestUrl: (url: string, tags?: string) => Promise<IngestionResult>;

  // Concepts
  concepts: Concept[];
  dueConcepts: Concept[];
  conceptsLoading: boolean;
  fetchConcepts: (category?: string) => Promise<void>;
  fetchDueConcepts: () => Promise<void>;
  searchConcepts: (query: string) => Promise<any[]>;

  // Knowledge Graph
  graphData: KnowledgeGraphData | null;
  graphLoading: boolean;
  fetchGraph: () => Promise<void>;

  // Analytics
  analytics: AnalyticsDashboard | null;
  analyticsLoading: boolean;
  fetchAnalytics: () => Promise<void>;

  // Quiz
  currentQuiz: QuizSession | null;
  quizResult: QuizResult | null;
  quizLoading: boolean;
  generateQuiz: (count?: number, mode?: string) => Promise<void>;
  submitQuiz: (sessionId: string, answers: any[]) => Promise<QuizResult>;
  clearQuiz: () => void;

  // Weak Node Detection
  weakNodeData: WeakNodeDetectionResult | null;
  weakNodeLoading: boolean;
  detectWeakNodes: () => Promise<void>;
  getReinforcementPlan: () => Promise<any>;

  // Revision Reminders & Priority
  reminders: RemindersResult | null;
  remindersLoading: boolean;
  fetchReminders: (limit?: number) => Promise<void>;
  
  priorityQueue: PriorityQueueResult | null;
  priorityQueueLoading: boolean;
  fetchPriorityQueue: (limit?: number) => Promise<void>;
  
  reinforcementTasks: ReinforcementTasksResult | null;
  tasksLoading: boolean;
  fetchReinforcementTasks: (maxTasks?: number) => Promise<void>;
  
  studySession: StudySession | null;
  sessionLoading: boolean;
  generateStudySession: (durationMinutes?: number) => Promise<void>;
  
  smartRanking: SmartRankingResult | null;
  rankingLoading: boolean;
  fetchSmartRanking: () => Promise<void>;

  // Engagement Metrics
  engagementMetrics: UserEngagementMetrics | null;
  metricsLoading: boolean;
  fetchEngagementMetrics: () => Promise<void>;
}

export const useCognitoStore = create<CognitoStore>((set, get) => ({
  // ─── Content State ────────────────────────────────────────
  content: [],
  contentLoading: false,

  fetchContent: async () => {
    set({ contentLoading: true });
    try {
      const result: any = await api.getContent();
      set({ content: result.items || [], contentLoading: false });
    } catch (error) {
      console.error("Failed to fetch content:", error);
      set({ contentLoading: false });
    }
  },

  ingestContent: async (data) => {
    const result: any = await api.ingestContent(data);
    set((state) => ({ content: [result, ...state.content] }));
    return result;
  },

  // ─── Multi-Source Ingestion State ─────────────────────────
  ingestionCapabilities: null,
  ingestionLoading: false,

  fetchCapabilities: async () => {
    try {
      const result: any = await api.getIngestionCapabilities();
      set({ ingestionCapabilities: result });
    } catch (error) {
      console.error("Failed to fetch capabilities:", error);
    }
  },

  ingestPdf: async (file, tags = "") => {
    set({ ingestionLoading: true });
    try {
      const result: any = await api.ingestPdf(file, tags);
      set({ ingestionLoading: false });
      // Track ingestion
      analytics.trackContentIngested({
        contentType: "pdf",
        conceptsExtracted: result.concepts_extracted || 0,
        relationsCreated: result.relations_created || 0,
      });
      // Refresh concepts and graph
      get().fetchConcepts();
      get().fetchGraph();
      return result;
    } catch (error) {
      set({ ingestionLoading: false });
      throw error;
    }
  },

  ingestYouTube: async (url, tags = "") => {
    set({ ingestionLoading: true });
    try {
      const result: any = await api.ingestYouTube(url, tags);
      set({ ingestionLoading: false });
      // Track ingestion
      analytics.trackContentIngested({
        contentType: "youtube",
        conceptsExtracted: result.concepts_extracted || 0,
        relationsCreated: result.relations_created || 0,
        sourceUrl: url,
      });
      get().fetchConcepts();
      get().fetchGraph();
      return result;
    } catch (error) {
      set({ ingestionLoading: false });
      throw error;
    }
  },

  ingestUrl: async (url, tags = "") => {
    set({ ingestionLoading: true });
    try {
      const result: any = await api.ingestUrl(url, tags);
      set({ ingestionLoading: false });
      // Track ingestion
      analytics.trackContentIngested({
        contentType: "url",
        conceptsExtracted: result.concepts_extracted || 0,
        relationsCreated: result.relations_created || 0,
        sourceUrl: url,
      });
      get().fetchConcepts();
      get().fetchGraph();
      return result;
    } catch (error) {
      set({ ingestionLoading: false });
      throw error;
    }
  },

  // ─── Concepts State ───────────────────────────────────────
  concepts: [],
  dueConcepts: [],
  conceptsLoading: false,

  fetchConcepts: async (category?: string) => {
    set({ conceptsLoading: true });
    try {
      const result: any = await api.getConcepts(category);
      set({ concepts: result.concepts || [], conceptsLoading: false });
    } catch (error) {
      console.error("Failed to fetch concepts:", error);
      set({ conceptsLoading: false });
    }
  },

  fetchDueConcepts: async () => {
    try {
      const result: any = await api.getDueConcepts();
      set({ dueConcepts: result.due_concepts || [] });
    } catch (error) {
      console.error("Failed to fetch due concepts:", error);
    }
  },

  searchConcepts: async (query: string) => {
    try {
      const result: any = await api.searchConcepts(query);
      return result.results || [];
    } catch (error) {
      console.error("Search failed:", error);
      return [];
    }
  },

  // ─── Knowledge Graph State ────────────────────────────────
  graphData: null,
  graphLoading: false,

  fetchGraph: async () => {
    set({ graphLoading: true });
    try {
      const result: any = await api.getKnowledgeGraph();
      set({ graphData: result, graphLoading: false });
    } catch (error) {
      console.error("Failed to fetch graph:", error);
      set({ graphLoading: false });
    }
  },

  // ─── Analytics State ──────────────────────────────────────
  analytics: null,
  analyticsLoading: false,

  fetchAnalytics: async () => {
    set({ analyticsLoading: true });
    try {
      const result: any = await api.getDashboard();
      set({ analytics: result, analyticsLoading: false });
    } catch (error) {
      console.error("Failed to fetch analytics:", error);
      set({ analyticsLoading: false });
    }
  },

  // ─── Quiz State ───────────────────────────────────────────
  currentQuiz: null,
  quizResult: null,
  quizLoading: false,

  generateQuiz: async (count = 5, mode = "adaptive") => {
    set({ quizLoading: true, quizResult: null });
    try {
      const result: any = await api.generateQuiz(count, mode);
      set({ currentQuiz: result, quizLoading: false });
      // Track quiz start
      analytics.trackQuizStarted(result.total_questions || count, mode);
    } catch (error) {
      console.error("Failed to generate quiz:", error);
      set({ quizLoading: false });
      throw error;
    }
  },

  submitQuiz: async (sessionId, answers) => {
    set({ quizLoading: true });
    try {
      const result: any = await api.submitQuiz(sessionId, answers);
      set({ quizResult: result, quizLoading: false, currentQuiz: null });
      // Track quiz completion
      analytics.trackQuizCompleted({
        score: result.score || 0,
        correct: result.correct_answers || 0,
        total: result.total_questions || answers.length,
        timeTaken: result.time_taken_seconds || 0,
        mode: "adaptive",
      });
      // Refresh concepts to reflect updated scores
      get().fetchConcepts();
      get().fetchDueConcepts();
      return result;
    } catch (error) {
      console.error("Failed to submit quiz:", error);
      set({ quizLoading: false });
      throw error;
    }
  },

  clearQuiz: () => {
    set({ currentQuiz: null, quizResult: null });
  },

  // ─── Weak Node Detection State ────────────────────────────
  weakNodeData: null,
  weakNodeLoading: false,

  detectWeakNodes: async () => {
    set({ weakNodeLoading: true });
    try {
      const result: any = await api.detectWeakNodes();
      set({ weakNodeData: result, weakNodeLoading: false });
      // Track weak node detection
      if (result.summary) {
        analytics.trackWeakNodeDetection({
          weakCount: result.summary.weak_count || 0,
          isolatedCount: result.summary.isolated_count || 0,
          rapidDecayCount: result.summary.rapid_decay_count || 0,
          healthRatio: result.summary.health_ratio || 0,
        });
      }
    } catch (error) {
      console.error("Failed to detect weak nodes:", error);
      set({ weakNodeLoading: false });
    }
  },

  getReinforcementPlan: async () => {
    try {
      const result: any = await api.getReinforcementPlan();
      return result;
    } catch (error) {
      console.error("Failed to get reinforcement plan:", error);
      return null;
    }
  },

  // ─── Revision Reminders & Priority State ──────────────────
  reminders: null,
  remindersLoading: false,

  fetchReminders: async (limit = 20) => {
    set({ remindersLoading: true });
    try {
      const result: any = await api.getRevisionReminders(limit);
      set({ reminders: result, remindersLoading: false });
    } catch (error) {
      console.error("Failed to fetch reminders:", error);
      set({ remindersLoading: false });
    }
  },

  priorityQueue: null,
  priorityQueueLoading: false,

  fetchPriorityQueue: async (limit = 20) => {
    set({ priorityQueueLoading: true });
    try {
      const result: any = await api.getPriorityQueue(limit);
      set({ priorityQueue: result, priorityQueueLoading: false });
    } catch (error) {
      console.error("Failed to fetch priority queue:", error);
      set({ priorityQueueLoading: false });
    }
  },

  reinforcementTasks: null,
  tasksLoading: false,

  fetchReinforcementTasks: async (maxTasks = 10) => {
    set({ tasksLoading: true });
    try {
      const result: any = await api.getReinforcementTasks(maxTasks);
      set({ reinforcementTasks: result, tasksLoading: false });
    } catch (error) {
      console.error("Failed to fetch reinforcement tasks:", error);
      set({ tasksLoading: false });
    }
  },

  studySession: null,
  sessionLoading: false,

  generateStudySession: async (durationMinutes = 30) => {
    set({ sessionLoading: true });
    try {
      const result: any = await api.getStudySession(durationMinutes);
      set({ studySession: result, sessionLoading: false });
    } catch (error) {
      console.error("Failed to generate study session:", error);
      set({ sessionLoading: false });
    }
  },

  smartRanking: null,
  rankingLoading: false,

  fetchSmartRanking: async () => {
    set({ rankingLoading: true });
    try {
      const result: any = await api.getSmartRanking();
      set({ smartRanking: result, rankingLoading: false });
    } catch (error) {
      console.error("Failed to fetch smart ranking:", error);
      set({ rankingLoading: false });
    }
  },

  // ─── Engagement Metrics State ─────────────────────────────
  engagementMetrics: null,
  metricsLoading: false,

  fetchEngagementMetrics: async () => {
    set({ metricsLoading: true });
    try {
      const result: any = await api.getEngagementMetrics();
      set({ engagementMetrics: result, metricsLoading: false });
      // Track retention metrics
      if (result.retention) {
        analytics.trackRetention({
          retention_7d: result.retention.retention_7d || 0,
          retention_30d: result.retention.retention_30d || 0,
          average_retrievability: result.retention.retention_30d || 0,
          concepts_at_risk: result.retention.concepts_at_risk || 0,
        });
      }
      // Track mastery growth
      if (result.mastery_growth) {
        analytics.trackMasteryGrowth({
          mastery_growth_rate: result.mastery_growth.growth_rate_weekly || 0,
          concepts_mastered_this_week: result.mastery_growth.concepts_mastered_7d || 0,
          concepts_mastered_this_month: result.mastery_growth.concepts_mastered_30d || 0,
          streak_days: result.mastery_growth.streak_days || 0,
        });
      }
    } catch (error) {
      console.error("Failed to fetch engagement metrics:", error);
      set({ metricsLoading: false });
    }
  },
}));
