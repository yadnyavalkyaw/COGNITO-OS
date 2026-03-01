"use client";

import { useEffect } from "react";
import {
  Brain,
  BookOpen,
  TrendingUp,
  AlertTriangle,
  Trophy,
  Zap,
  ArrowUpRight,
  Clock,
  ShieldAlert,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCognitoStore } from "@/stores/cognito-store";
import Link from "next/link";

export function DashboardOverview() {
  const { analytics, analyticsLoading, fetchAnalytics, dueConcepts, fetchDueConcepts, weakNodeData, detectWeakNodes } =
    useCognitoStore();

  useEffect(() => {
    fetchAnalytics();
    fetchDueConcepts();
    detectWeakNodes();
  }, [fetchAnalytics, fetchDueConcepts, detectWeakNodes]);

  const overview = analytics?.overview;

  // Stat cards data
  const stats = [
    {
      title: "Knowledge Score",
      value: overview?.knowledge_score?.toFixed(1) || "0",
      suffix: "/100",
      icon: Brain,
      color: "text-cognito-primary",
      bg: "bg-cognito-primary/10",
      glow: "glow-primary",
    },
    {
      title: "Total Concepts",
      value: overview?.total_concepts || 0,
      icon: BookOpen,
      color: "text-cognito-accent",
      bg: "bg-cognito-accent/10",
      glow: "glow-accent",
    },
    {
      title: "Mastered",
      value: overview?.concepts_mastered || 0,
      icon: Trophy,
      color: "text-cognito-success",
      bg: "bg-cognito-success/10",
      glow: "glow-success",
    },
    {
      title: "At Risk",
      value: overview?.concepts_at_risk || 0,
      icon: AlertTriangle,
      color: "text-cognito-danger",
      bg: "bg-cognito-danger/10",
      glow: "glow-danger",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 font-bold text-gradient">Cognitive Dashboard</h1>
          <p className="text-muted-foreground mt-1 text-body">
            Your knowledge intelligence at a glance
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/ingest">
            <Button variant="cognito">
              <Zap className="w-4 h-4 mr-2" />
              Ingest Content
            </Button>
          </Link>
          <Link href="/quiz">
            <Button variant="outline">
              <BookOpen className="w-4 h-4 mr-2" />
              Start Quiz
            </Button>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.title} className={`glass ${stat.glow}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className={`p-2.5 rounded-lg ${stat.bg}`}>
                  <stat.icon className={`w-5 h-5 ${stat.color}`} />
                </div>
                <ArrowUpRight className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">{stat.title}</p>
                <p className="text-3xl font-bold">
                  {stat.value}
                  {stat.suffix && (
                    <span className="text-lg text-muted-foreground ml-1">
                      {stat.suffix}
                    </span>
                  )}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Confidence & Retrievability Meters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Average Confidence</CardTitle>
            <CardDescription>
              How well your concepts are understood
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Confidence Level</span>
                <span className="font-medium">
                  {((overview?.average_confidence || 0) * 100).toFixed(1)}%
                </span>
              </div>
              <Progress
                value={(overview?.average_confidence || 0) * 100}
                className="h-3"
                indicatorClassName="cognito-gradient"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Average Retrievability</CardTitle>
            <CardDescription>
              Memory retention across all concepts
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Retention Level</span>
                <span className="font-medium">
                  {((overview?.average_retrievability || 0) * 100).toFixed(1)}%
                </span>
              </div>
              <Progress
                value={(overview?.average_retrievability || 0) * 100}
                className="h-3"
                indicatorClassName={
                  (overview?.average_retrievability || 0) > 0.6
                    ? "bg-cognito-success"
                    : (overview?.average_retrievability || 0) > 0.3
                    ? "bg-cognito-warning"
                    : "bg-cognito-danger"
                }
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Due for Review & Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Weak Nodes Summary */}
        <Card className="glass border-cognito-danger/20">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-cognito-danger" />
                  Weak Nodes
                </CardTitle>
                <CardDescription>
                  Knowledge areas needing attention
                </CardDescription>
              </div>
              <Link href="/weak-nodes">
                <Button size="sm" variant="outline">
                  Details
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {!weakNodeData || weakNodeData.summary.total_weak === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                No weak nodes detected. Your knowledge is strong!
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-cognito-danger/10">
                  <span className="text-sm">Weak Concepts</span>
                  <Badge variant="danger">{weakNodeData.summary.total_weak}</Badge>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-cognito-warning/10">
                  <span className="text-sm">Rapid Decay</span>
                  <Badge variant="warning">{weakNodeData.summary.rapid_decay_count}</Badge>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                  <span className="text-sm">Isolated Nodes</span>
                  <Badge variant="outline">{weakNodeData.summary.isolated_count}</Badge>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                  <span className="text-sm">Graph Health</span>
                  <span className="text-sm font-bold">
                    {weakNodeData.summary.graph_health_percentage.toFixed(0)}%
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Due Concepts */}
        <Card className="glass">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Due for Review</CardTitle>
                <CardDescription>
                  Concepts at risk of being forgotten
                </CardDescription>
              </div>
              <Link href="/quiz">
                <Button size="sm" variant="cognito">
                  Review Now
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {dueConcepts.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                No concepts due for review. Great retention!
              </p>
            ) : (
              <div className="space-y-3">
                {dueConcepts.slice(0, 5).map((concept: any) => (
                  <div
                    key={concept.id || concept.concept_id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-2 h-2 rounded-full ${
                          concept.urgency === "critical"
                            ? "bg-cognito-danger animate-pulse"
                            : concept.urgency === "high"
                            ? "bg-cognito-warning"
                            : "bg-cognito-accent"
                        }`}
                      />
                      <div>
                        <p className="text-sm font-medium">{concept.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {concept.category}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge
                        variant={
                          concept.urgency === "critical"
                            ? "danger"
                            : concept.urgency === "high"
                            ? "warning"
                            : "accent"
                        }
                      >
                        {((concept.retrievability || 0) * 100).toFixed(0)}%
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Category Breakdown */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Knowledge Categories</CardTitle>
            <CardDescription>
              Distribution across domains
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!analytics?.categories?.length ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Ingest content to see category breakdown
              </p>
            ) : (
              <div className="space-y-3">
                {analytics.categories.map((cat) => (
                  <div key={cat.category} className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="capitalize font-medium">
                        {cat.category}
                      </span>
                      <span className="text-muted-foreground">
                        {cat.concept_count} concepts
                      </span>
                    </div>
                    <Progress
                      value={cat.average_confidence * 100}
                      className="h-2"
                      indicatorClassName="bg-cognito-secondary"
                    />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats Footer */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="glass p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="w-4 h-4" />
            <span className="text-xs">Total Reviews</span>
          </div>
          <p className="text-2xl font-bold mt-1">
            {overview?.total_reviews || 0}
          </p>
        </Card>
        <Card className="glass p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <TrendingUp className="w-4 h-4" />
            <span className="text-xs">Content Items</span>
          </div>
          <p className="text-2xl font-bold mt-1">
            {overview?.total_content || 0}
          </p>
        </Card>
        <Card className="glass p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Zap className="w-4 h-4" />
            <span className="text-xs">Streak</span>
          </div>
          <p className="text-2xl font-bold mt-1">
            {overview?.streak_days || 0}d
          </p>
        </Card>
        <Card className="glass p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Brain className="w-4 h-4" />
            <span className="text-xs">Avg Stability</span>
          </div>
          <p className="text-2xl font-bold mt-1">
            {((overview?.average_confidence || 0) * 100).toFixed(0)}%
          </p>
        </Card>
      </div>
    </div>
  );
}
