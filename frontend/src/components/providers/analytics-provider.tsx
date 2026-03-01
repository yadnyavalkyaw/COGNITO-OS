"use client";

import { useEffect, ReactNode } from "react";
import { analytics, usePageTracking } from "@/lib/analytics";
import { useAuthStore } from "@/stores/auth-store";

interface AnalyticsProviderProps {
  children: ReactNode;
}

/**
 * Analytics Provider Component
 * 
 * Initializes GA4 and PostHog, handles user identification,
 * and provides automatic page view tracking.
 */
export function AnalyticsProvider({ children }: AnalyticsProviderProps) {
  const { user, isAuthenticated } = useAuthStore();

  // Initialize analytics on mount
  useEffect(() => {
    analytics.init({
      ga4MeasurementId: process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID,
      posthogApiKey: process.env.NEXT_PUBLIC_POSTHOG_API_KEY,
      posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com",
      debug: process.env.NODE_ENV === "development",
    });
  }, []);

  // Identify user when authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      analytics.identify({
        id: user.id,
        email: user.email,
        name: user.name,
        created_at: user.created_at,
      });
    } else {
      analytics.reset();
    }
  }, [isAuthenticated, user]);

  // Track page views
  usePageTracking();

  return <>{children}</>;
}

export default AnalyticsProvider;
