"use client";

import { useEffect } from "react";
import { useCognitoStore } from "@/stores/cognito-store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  BarChart3,
  Brain,
  CalendarCheck,
  Flame,
  Target,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";

export function MetricsDashboard() {
  const { engagementMetrics, metricsLoading, fetchEngagementMetrics } =
    useCognitoStore();

  useEffect(() => {
    fetchEngagementMetrics();
  }, [fetchEngagementMetrics]);

  if (metricsLoading && !engagementMetrics) {
    return <MetricsSkeleton />;
  }

  if (!engagementMetrics) {
    return (
      <div className="text-center text-muted-foreground py-8">
        No metrics data available
      </div>
    );
  }

  const {
    overall_health_score,
    graph_completion,
    quiz_frequency,
    weak_node_resolution,
    retention,
    mastery_growth,
  } = engagementMetrics;

  return (
    <div className="space-y-6">
      {/* Overall Health Score */}
      <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Brain className="h-5 w-5 text-primary" />
            Overall Knowledge Health
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="text-4xl font-bold text-primary">
              {overall_health_score.toFixed(0)}%
            </div>
            <div className="flex-1">
              <Progress value={overall_health_score} className="h-3" />
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            Weighted score based on graph completion, quiz engagement, retention, and mastery growth
          </p>
        </CardContent>
      </Card>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Graph Completion */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Target className="h-4 w-4 text-blue-500" />
              Graph Completion
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {graph_completion.completion_rate.toFixed(1)}%
            </div>
            <Progress value={graph_completion.completion_rate} className="h-2 mt-2" />
            <div className="grid grid-cols-2 gap-2 mt-3 text-xs text-muted-foreground">
              <div>
                <span className="text-foreground font-medium">
                  {graph_completion.mastered_concepts}
                </span>{" "}
                mastered
              </div>
              <div>
                <span className="text-foreground font-medium">
                  {graph_completion.total_concepts}
                </span>{" "}
                total
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quiz Frequency */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <BarChart3 className="h-4 w-4 text-green-500" />
              Quiz Frequency
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {quiz_frequency.weekly_average.toFixed(1)}
              <span className="text-sm font-normal text-muted-foreground ml-1">
                /week
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3 text-xs text-muted-foreground">
              <div>
                <span className="text-foreground font-medium">
                  {quiz_frequency.quizzes_7d}
                </span>{" "}
                last 7 days
              </div>
              <div>
                <span className="text-foreground font-medium">
                  {quiz_frequency.average_score.toFixed(0)}%
                </span>{" "}
                avg score
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Weak Node Resolution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              {weak_node_resolution.current_weak_count > 0 ? (
                <AlertTriangle className="h-4 w-4 text-yellow-500" />
              ) : (
                <CheckCircle className="h-4 w-4 text-green-500" />
              )}
              Weak Node Resolution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {weak_node_resolution.resolution_rate.toFixed(1)}%
            </div>
            <Progress
              value={weak_node_resolution.resolution_rate}
              className="h-2 mt-2"
            />
            <div className="grid grid-cols-2 gap-2 mt-3 text-xs text-muted-foreground">
              <div>
                <span className="text-foreground font-medium">
                  {weak_node_resolution.weak_nodes_resolved}
                </span>{" "}
                resolved
              </div>
              <div>
                <span className="text-foreground font-medium">
                  {weak_node_resolution.current_weak_count}
                </span>{" "}
                current weak
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 7-Day Retention */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <CalendarCheck className="h-4 w-4 text-purple-500" />
              7-Day Retention
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold">
                {retention.retention_7d.toFixed(1)}%
              </span>
              <TrendBadge trend={retention.trend_7d} />
            </div>
            <Progress value={retention.retention_7d} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {retention.concepts_at_risk} concepts at risk
            </p>
          </CardContent>
        </Card>

        {/* 30-Day Retention */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <CalendarCheck className="h-4 w-4 text-indigo-500" />
              30-Day Retention
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold">
                {retention.retention_30d.toFixed(1)}%
              </span>
              <TrendBadge trend={retention.trend_30d} />
            </div>
            <Progress value={retention.retention_30d} className="h-2 mt-2" />
          </CardContent>
        </Card>

        {/* Mastery Growth */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <TrendingUp className="h-4 w-4 text-orange-500" />
              Mastery Growth
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold">
                +{mastery_growth.concepts_mastered_7d}
              </span>
              <span className="text-sm text-muted-foreground">this week</span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3 text-xs text-muted-foreground">
              <div>
                <span className="text-foreground font-medium">
                  {mastery_growth.concepts_mastered_total}
                </span>{" "}
                total mastered
              </div>
              <div className="flex items-center gap-1">
                <Flame className="h-3 w-3 text-orange-500" />
                <span className="text-foreground font-medium">
                  {mastery_growth.streak_days}
                </span>{" "}
                day streak
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function TrendBadge({ trend }: { trend: "improving" | "stable" | "declining" }) {
  const config = {
    improving: {
      label: "↑ Improving",
      className: "bg-green-500/10 text-green-500",
    },
    stable: {
      label: "→ Stable",
      className: "bg-yellow-500/10 text-yellow-500",
    },
    declining: {
      label: "↓ Declining",
      className: "bg-red-500/10 text-red-500",
    },
  };

  const { label, className } = config[trend];

  return (
    <span className={`text-xs px-2 py-0.5 rounded-full ${className}`}>
      {label}
    </span>
  );
}

function MetricsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-32 bg-muted rounded-lg" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-36 bg-muted rounded-lg" />
        ))}
      </div>
    </div>
  );
}

export default MetricsDashboard;
