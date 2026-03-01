/**
 * Analytics Service - GA4 + PostHog Integration
 * 
 * Tracks:
 * - Knowledge graph completion rate
 * - Quiz frequency
 * - Weak node resolution rate
 * - 7-day retention
 * - 30-day retention
 * - Mastery growth
 */

import posthog from 'posthog-js';

// ─── Types ──────────────────────────────────────────────────

export interface AnalyticsUser {
  id: string;
  email?: string;
  name?: string;
  created_at?: string;
}

export interface KnowledgeMetrics {
  total_concepts: number;
  mastered_concepts: number;
  weak_concepts: number;
  isolated_concepts: number;
  graph_completion_rate: number;
}

export interface QuizMetrics {
  quiz_count: number;
  total_questions: number;
  correct_answers: number;
  average_score: number;
  last_quiz_date: string;
}

export interface RetentionMetrics {
  retention_7d: number;
  retention_30d: number;
  average_retrievability: number;
  concepts_at_risk: number;
}

export interface MasteryMetrics {
  mastery_growth_rate: number;
  concepts_mastered_this_week: number;
  concepts_mastered_this_month: number;
  streak_days: number;
}

export type AnalyticsEvent =
  // Content Events
  | 'content_ingested'
  | 'content_viewed'
  // Concept Events
  | 'concept_created'
  | 'concept_reviewed'
  | 'concept_mastered'
  | 'concept_weakened'
  // Quiz Events
  | 'quiz_started'
  | 'quiz_completed'
  | 'quiz_question_answered'
  // Graph Events
  | 'graph_viewed'
  | 'graph_node_clicked'
  | 'graph_expanded'
  // Weak Node Events
  | 'weak_node_detected'
  | 'weak_node_resolved'
  | 'reinforcement_started'
  | 'reinforcement_completed'
  // Study Session Events
  | 'study_session_started'
  | 'study_session_completed'
  // Navigation Events
  | 'page_viewed'
  | 'feature_used';

export interface EventProperties {
  [key: string]: string | number | boolean | string[] | undefined;
}

// ─── Configuration ──────────────────────────────────────────

interface AnalyticsConfig {
  ga4MeasurementId?: string;
  posthogApiKey?: string;
  posthogHost?: string;
  debug?: boolean;
}

// ─── Analytics Class ────────────────────────────────────────

class Analytics {
  private initialized = false;
  private config: AnalyticsConfig = {};
  private userId: string | null = null;
  private sessionMetrics = {
    quizCount: 0,
    conceptsReviewed: 0,
    weakNodesResolved: 0,
    sessionStart: Date.now(),
  };

  /**
   * Initialize analytics providers
   */
  init(config: AnalyticsConfig): void {
    if (this.initialized || typeof window === 'undefined') return;

    this.config = config;

    // Initialize PostHog
    if (config.posthogApiKey) {
      posthog.init(config.posthogApiKey, {
        api_host: config.posthogHost || 'https://app.posthog.com',
        capture_pageview: false, // We'll handle this manually
        capture_pageleave: true,
        autocapture: true,
        persistence: 'localStorage',
        disable_session_recording: false,
        loaded: (ph) => {
          if (config.debug) {
            console.log('[Analytics] PostHog initialized');
          }
        },
      });
    }

    // GA4 is loaded via script tag, we just need the measurement ID
    if (config.ga4MeasurementId && typeof window !== 'undefined') {
      this.initGA4(config.ga4MeasurementId);
    }

    this.initialized = true;
    
    if (config.debug) {
      console.log('[Analytics] Initialized with config:', config);
    }
  }

  /**
   * Initialize Google Analytics 4
   */
  private initGA4(measurementId: string): void {
    // Add gtag script if not present
    if (!document.querySelector(`script[src*="gtag/js"]`)) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.appendChild(script);

      // Initialize gtag
      (window as any).dataLayer = (window as any).dataLayer || [];
      const gtag = (...args: any[]) => {
        (window as any).dataLayer.push(args);
      };
      (window as any).gtag = gtag;
      gtag('js', new Date());
      gtag('config', measurementId, {
        send_page_view: false, // We'll handle this manually
      });
    }
  }

  /**
   * Identify user across providers
   */
  identify(user: AnalyticsUser): void {
    this.userId = user.id;

    // PostHog
    if (this.config.posthogApiKey) {
      posthog.identify(user.id, {
        email: user.email,
        name: user.name,
        created_at: user.created_at,
      });
    }

    // GA4
    if (this.config.ga4MeasurementId && (window as any).gtag) {
      (window as any).gtag('config', this.config.ga4MeasurementId, {
        user_id: user.id,
      });
      (window as any).gtag('set', 'user_properties', {
        user_id: user.id,
      });
    }

    if (this.config.debug) {
      console.log('[Analytics] User identified:', user.id);
    }
  }

  /**
   * Reset user identity (on logout)
   */
  reset(): void {
    this.userId = null;
    this.sessionMetrics = {
      quizCount: 0,
      conceptsReviewed: 0,
      weakNodesResolved: 0,
      sessionStart: Date.now(),
    };

    if (this.config.posthogApiKey) {
      posthog.reset();
    }
  }

  /**
   * Track page view
   */
  pageView(path: string, title?: string): void {
    const properties = {
      path,
      title: title || document.title,
      referrer: document.referrer,
    };

    // PostHog
    if (this.config.posthogApiKey) {
      posthog.capture('$pageview', properties);
    }

    // GA4
    if (this.config.ga4MeasurementId && (window as any).gtag) {
      (window as any).gtag('event', 'page_view', {
        page_path: path,
        page_title: title || document.title,
      });
    }

    if (this.config.debug) {
      console.log('[Analytics] Page view:', path);
    }
  }

  /**
   * Track custom event
   */
  track(event: AnalyticsEvent, properties?: EventProperties): void {
    const enrichedProps = {
      ...properties,
      timestamp: new Date().toISOString(),
      user_id: this.userId,
      session_duration_ms: Date.now() - this.sessionMetrics.sessionStart,
    };

    // PostHog
    if (this.config.posthogApiKey) {
      posthog.capture(event, enrichedProps);
    }

    // GA4
    if (this.config.ga4MeasurementId && (window as any).gtag) {
      // Convert event name to GA4 format (snake_case is fine)
      (window as any).gtag('event', event, enrichedProps);
    }

    if (this.config.debug) {
      console.log('[Analytics] Event:', event, enrichedProps);
    }
  }

  // ─── Knowledge Graph Metrics ────────────────────────────────

  /**
   * Track knowledge graph completion rate
   */
  trackGraphCompletion(metrics: KnowledgeMetrics): void {
    this.track('graph_viewed', {
      total_concepts: metrics.total_concepts,
      mastered_concepts: metrics.mastered_concepts,
      weak_concepts: metrics.weak_concepts,
      isolated_concepts: metrics.isolated_concepts,
      graph_completion_rate: metrics.graph_completion_rate,
    });

    // Set user property for segmentation
    this.setUserProperties({
      graph_completion_rate: metrics.graph_completion_rate,
      total_concepts: metrics.total_concepts,
    });
  }

  // ─── Quiz Metrics ───────────────────────────────────────────

  /**
   * Track quiz started
   */
  trackQuizStarted(questionCount: number, mode: string): void {
    this.sessionMetrics.quizCount++;
    this.track('quiz_started', {
      question_count: questionCount,
      quiz_mode: mode,
      session_quiz_count: this.sessionMetrics.quizCount,
    });
  }

  /**
   * Track quiz completed
   */
  trackQuizCompleted(metrics: {
    score: number;
    correct: number;
    total: number;
    timeTaken: number;
    mode: string;
  }): void {
    this.track('quiz_completed', {
      quiz_score: metrics.score,
      correct_answers: metrics.correct,
      total_questions: metrics.total,
      time_taken_seconds: metrics.timeTaken,
      quiz_mode: metrics.mode,
      accuracy_rate: (metrics.correct / metrics.total) * 100,
    });

    // Update user properties
    this.setUserProperties({
      last_quiz_score: metrics.score,
      last_quiz_date: new Date().toISOString(),
    });
  }

  /**
   * Track quiz frequency (called periodically)
   */
  trackQuizFrequency(metrics: QuizMetrics): void {
    this.setUserProperties({
      quiz_frequency_total: metrics.quiz_count,
      quiz_average_score: metrics.average_score,
      quiz_total_questions: metrics.total_questions,
    });
  }

  // ─── Weak Node Metrics ──────────────────────────────────────

  /**
   * Track weak node detection
   */
  trackWeakNodeDetection(metrics: {
    weakCount: number;
    isolatedCount: number;
    rapidDecayCount: number;
    healthRatio: number;
  }): void {
    this.track('weak_node_detected', {
      weak_count: metrics.weakCount,
      isolated_count: metrics.isolatedCount,
      rapid_decay_count: metrics.rapidDecayCount,
      health_ratio: metrics.healthRatio,
      total_weak: metrics.weakCount + metrics.isolatedCount + metrics.rapidDecayCount,
    });
  }

  /**
   * Track weak node resolution
   */
  trackWeakNodeResolved(conceptId: string, conceptName: string, resolutionMethod: string): void {
    this.sessionMetrics.weakNodesResolved++;
    this.track('weak_node_resolved', {
      concept_id: conceptId,
      concept_name: conceptName,
      resolution_method: resolutionMethod,
      session_resolved_count: this.sessionMetrics.weakNodesResolved,
    });
  }

  /**
   * Track weak node resolution rate
   */
  trackWeakNodeResolutionRate(metrics: {
    totalWeak: number;
    resolved: number;
    resolutionRate: number;
  }): void {
    this.setUserProperties({
      weak_node_total: metrics.totalWeak,
      weak_node_resolved: metrics.resolved,
      weak_node_resolution_rate: metrics.resolutionRate,
    });
  }

  // ─── Retention Metrics ──────────────────────────────────────

  /**
   * Track 7-day and 30-day retention
   */
  trackRetention(metrics: RetentionMetrics): void {
    this.setUserProperties({
      retention_7d: metrics.retention_7d,
      retention_30d: metrics.retention_30d,
      average_retrievability: metrics.average_retrievability,
      concepts_at_risk: metrics.concepts_at_risk,
    });

    // Also track as event for time-series analysis
    this.track('feature_used', {
      feature: 'retention_check',
      retention_7d: metrics.retention_7d,
      retention_30d: metrics.retention_30d,
      average_retrievability: metrics.average_retrievability,
    });
  }

  // ─── Mastery Growth Metrics ─────────────────────────────────

  /**
   * Track concept mastery
   */
  trackConceptMastered(conceptId: string, conceptName: string, category: string): void {
    this.track('concept_mastered', {
      concept_id: conceptId,
      concept_name: conceptName,
      category,
    });
  }

  /**
   * Track mastery growth rate
   */
  trackMasteryGrowth(metrics: MasteryMetrics): void {
    this.setUserProperties({
      mastery_growth_rate: metrics.mastery_growth_rate,
      concepts_mastered_week: metrics.concepts_mastered_this_week,
      concepts_mastered_month: metrics.concepts_mastered_this_month,
      streak_days: metrics.streak_days,
    });

    this.track('feature_used', {
      feature: 'mastery_growth',
      growth_rate: metrics.mastery_growth_rate,
      weekly_mastered: metrics.concepts_mastered_this_week,
      monthly_mastered: metrics.concepts_mastered_this_month,
      streak: metrics.streak_days,
    });
  }

  // ─── Content Ingestion Metrics ──────────────────────────────

  /**
   * Track content ingestion
   */
  trackContentIngested(metrics: {
    contentType: string;
    conceptsExtracted: number;
    relationsCreated: number;
    sourceUrl?: string;
  }): void {
    this.track('content_ingested', {
      content_type: metrics.contentType,
      concepts_extracted: metrics.conceptsExtracted,
      relations_created: metrics.relationsCreated,
      has_source_url: !!metrics.sourceUrl,
    });
  }

  // ─── Study Session Metrics ──────────────────────────────────

  /**
   * Track study session
   */
  trackStudySession(metrics: {
    duration: number;
    conceptsReviewed: number;
    tasksCompleted: number;
    focused: boolean;
  }): void {
    this.track('study_session_completed', {
      duration_minutes: metrics.duration,
      concepts_reviewed: metrics.conceptsReviewed,
      tasks_completed: metrics.tasksCompleted,
      was_focused: metrics.focused,
    });
  }

  // ─── User Properties ────────────────────────────────────────

  /**
   * Set user properties for segmentation
   */
  private setUserProperties(properties: EventProperties): void {
    // PostHog
    if (this.config.posthogApiKey && this.userId) {
      posthog.people.set(properties);
    }

    // GA4
    if (this.config.ga4MeasurementId && (window as any).gtag) {
      (window as any).gtag('set', 'user_properties', properties);
    }
  }

  // ─── Feature Flags (PostHog) ────────────────────────────────

  /**
   * Check if feature flag is enabled
   */
  isFeatureEnabled(flag: string): boolean {
    if (this.config.posthogApiKey) {
      return posthog.isFeatureEnabled(flag) ?? false;
    }
    return false;
  }

  /**
   * Get feature flag value
   */
  getFeatureFlag(flag: string): string | boolean | undefined {
    if (this.config.posthogApiKey) {
      return posthog.getFeatureFlag(flag);
    }
    return undefined;
  }

  // ─── A/B Testing Helpers ────────────────────────────────────

  /**
   * Track experiment exposure
   */
  trackExperiment(experimentName: string, variant: string): void {
    this.track('feature_used', {
      feature: 'experiment',
      experiment_name: experimentName,
      variant,
    });
  }
}

// ─── Singleton Export ───────────────────────────────────────

export const analytics = new Analytics();

// ─── React Hooks ────────────────────────────────────────────

import { useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Hook for automatic page view tracking
 */
export function usePageTracking(): void {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) {
      analytics.pageView(pathname);
    }
  }, [pathname]);
}

/**
 * Hook for tracking events
 */
export function useTrackEvent() {
  return useCallback((event: AnalyticsEvent, properties?: EventProperties) => {
    analytics.track(event, properties);
  }, []);
}

/**
 * Hook for tracking quiz metrics
 */
export function useQuizTracking() {
  return {
    trackStart: useCallback((questionCount: number, mode: string) => {
      analytics.trackQuizStarted(questionCount, mode);
    }, []),
    trackComplete: useCallback((metrics: {
      score: number;
      correct: number;
      total: number;
      timeTaken: number;
      mode: string;
    }) => {
      analytics.trackQuizCompleted(metrics);
    }, []),
  };
}

/**
 * Hook for tracking graph metrics
 */
export function useGraphTracking() {
  return useCallback((metrics: KnowledgeMetrics) => {
    analytics.trackGraphCompletion(metrics);
  }, []);
}

/**
 * Hook for tracking weak node resolution
 */
export function useWeakNodeTracking() {
  return {
    trackDetection: useCallback((metrics: {
      weakCount: number;
      isolatedCount: number;
      rapidDecayCount: number;
      healthRatio: number;
    }) => {
      analytics.trackWeakNodeDetection(metrics);
    }, []),
    trackResolution: useCallback((conceptId: string, conceptName: string, method: string) => {
      analytics.trackWeakNodeResolved(conceptId, conceptName, method);
    }, []),
  };
}

// ─── Metrics Calculator ─────────────────────────────────────

export interface CognitoMetrics {
  graphCompletionRate: number;
  quizFrequency: number;
  weakNodeResolutionRate: number;
  retention7d: number;
  retention30d: number;
  masteryGrowthRate: number;
}

/**
 * Calculate all tracked metrics from analytics data
 */
export function calculateMetrics(data: {
  totalConcepts: number;
  masteredConcepts: number;
  weakConcepts: number;
  quizCount: number;
  daysActive: number;
  resolvedWeakNodes: number;
  totalWeakNodes: number;
  retentionData: { date: string; retrievability: number }[];
  masteryHistory: { date: string; mastered: number }[];
}): CognitoMetrics {
  // Graph completion rate: % of concepts that are mastered
  const graphCompletionRate = data.totalConcepts > 0
    ? (data.masteredConcepts / data.totalConcepts) * 100
    : 0;

  // Quiz frequency: quizzes per day
  const quizFrequency = data.daysActive > 0
    ? data.quizCount / data.daysActive
    : 0;

  // Weak node resolution rate: % of weak nodes resolved
  const weakNodeResolutionRate = data.totalWeakNodes > 0
    ? (data.resolvedWeakNodes / data.totalWeakNodes) * 100
    : 100; // 100% if no weak nodes

  // 7-day retention: average retrievability over last 7 days
  const last7Days = data.retentionData.slice(-7);
  const retention7d = last7Days.length > 0
    ? last7Days.reduce((sum, d) => sum + d.retrievability, 0) / last7Days.length
    : 0;

  // 30-day retention: average retrievability over last 30 days
  const last30Days = data.retentionData.slice(-30);
  const retention30d = last30Days.length > 0
    ? last30Days.reduce((sum, d) => sum + d.retrievability, 0) / last30Days.length
    : 0;

  // Mastery growth rate: concepts mastered per week (averaged)
  const recentMastery = data.masteryHistory.slice(-4); // Last 4 weeks
  const masteryGrowthRate = recentMastery.length > 0
    ? recentMastery.reduce((sum, w) => sum + w.mastered, 0) / recentMastery.length
    : 0;

  return {
    graphCompletionRate,
    quizFrequency,
    weakNodeResolutionRate,
    retention7d,
    retention30d,
    masteryGrowthRate,
  };
}

export default analytics;
