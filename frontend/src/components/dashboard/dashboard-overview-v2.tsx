"use client";

import { useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Brain,
  BookOpen,
  TrendingUp,
  AlertTriangle,
  Trophy,
  Zap,
  Clock,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  Network,
  Target,
  BarChart3,
  Lightbulb,
  ChevronRight,
  Loader2,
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

/* ─── SVG Circular Score Ring ───────────────────────────────── */
function MasteryCircle({ score, label }: { score: number; label: string }) {
  const radius = 80;
  const stroke = 10;
  const normalizedRadius = radius - stroke / 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const progress = Math.min(Math.max(score, 0), 100);
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  const color =
    score >= 75
      ? "#00B894"
      : score >= 50
      ? "#FDCB6E"
      : score >= 25
      ? "#E17055"
      : "#E84393";

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <svg height={radius * 2} width={radius * 2} className="-rotate-90">
          {/* Background ring */}
          <circle
            stroke="hsl(240 10% 15%)"
            fill="transparent"
            strokeWidth={stroke}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
          {/* Progress ring */}
          <circle
            stroke={color}
            fill="transparent"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
            className="transition-all duration-1000 ease-out"
            style={{
              filter: `drop-shadow(0 0 8px ${color}40)`,
            }}
          />
        </svg>
        {/* Center Text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-bold" style={{ color }}>
            {score.toFixed(1)}
          </span>
          <span className="text-xs text-muted-foreground">/ 100</span>
        </div>
      </div>
      <p className="text-sm font-medium mt-3">{label}</p>
    </div>
  );
}

/* ─── Mini Stat Card ────────────────────────────────────────── */
function MiniStat({
  icon: Icon,
  label,
  value,
  color,
  glow,
  href,
}: {
  icon: any;
  label: string;
  value: string | number;
  color: string;
  glow?: string;
  href?: string;
}) {
  const inner = (
    <Card className={`glass ${glow || ""} ${href ? "cursor-pointer hover:bg-white/[0.08] transition-all" : ""}`}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div className={`p-2 rounded-lg bg-${color}/10`}>
            <Icon className={`w-5 h-5 text-${color}`} />
          </div>
          {href && <ChevronRight className="w-4 h-4 text-muted-foreground" />}
        </div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
      </CardContent>
    </Card>
  );

  return href ? <Link href={href}>{inner}</Link> : inner;
}

/* ─── Main Dashboard ────────────────────────────────────────── */
export function DashboardOverview() {
  const {
    analytics,
    analyticsLoading,
    fetchAnalytics,
    dueConcepts,
    fetchDueConcepts,
    weakNodeData,
    detectWeakNodes,
    graphData,
    fetchGraph,
  } = useCognitoStore();

  useEffect(() => {
    fetchAnalytics();
    fetchDueConcepts();
    detectWeakNodes();
    fetchGraph();
  }, [fetchAnalytics, fetchDueConcepts, detectWeakNodes, fetchGraph]);

  const overview = analytics?.overview;
  const masteryScore = overview?.knowledge_score || 0;
  const weakCount = weakNodeData?.summary?.weak_count ?? (overview?.concepts_at_risk || 0);
  const graphHealth = weakNodeData?.summary?.health_ratio
    ? (weakNodeData.summary.health_ratio * 100).toFixed(0)
    : "—";

  // Next revision — pick the earliest due concept
  const nextRevision = useMemo(() => {
    if (!dueConcepts.length) return null;
    const first: any = dueConcepts[0];
    return first;
  }, [dueConcepts]);

  // AI suggestions based on current state
  const suggestions = useMemo(() => {
    const items: { icon: any; text: string; action: string; href: string; priority: "high" | "medium" | "low" }[] = [];

    if (weakCount > 0) {
      items.push({
        icon: ShieldAlert,
        text: `You have ${weakCount} weak concept${weakCount > 1 ? "s" : ""}. Review them to strengthen your knowledge graph.`,
        action: "Review Weak Nodes",
        href: "/weak-nodes",
        priority: "high",
      });
    }

    if (dueConcepts.length > 0) {
      items.push({
        icon: Clock,
        text: `${dueConcepts.length} concept${dueConcepts.length > 1 ? "s" : ""} are due for review. Take a quiz to reinforce your memory.`,
        action: "Start Quiz",
        href: "/quiz",
        priority: "high",
      });
    }

    if ((overview?.total_concepts || 0) < 10) {
      items.push({
        icon: Lightbulb,
        text: "Ingest more content to build a richer knowledge graph. Upload PDFs, YouTube links, or paste text.",
        action: "Ingest Content",
        href: "/ingest",
        priority: "medium",
      });
    }

    if ((overview?.average_confidence || 0) < 0.5) {
      items.push({
        icon: Target,
        text: "Your average confidence is below 50%. Focus on adaptive quizzes to boost retention.",
        action: "Take Adaptive Quiz",
        href: "/quiz",
        priority: "medium",
      });
    }

    if (items.length === 0) {
      items.push({
        icon: Trophy,
        text: "Looking great! Keep building your knowledge. Try ingesting new content to expand your graph.",
        action: "Ingest Content",
        href: "/ingest",
        priority: "low",
      });
    }

    return items;
  }, [weakCount, dueConcepts, overview]);

  if (analyticsLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-cognito-primary" />
        <span className="ml-3 text-muted-foreground">Loading dashboard...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ─── Header ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient">
            Cognitive Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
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

      {/* ─── Top Row: Mastery Circle + Key Stats ────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Mastery Score Circle */}
        <Card className="glass lg:col-span-4 glow-primary">
          <CardContent className="p-8 flex flex-col items-center justify-center">
            <MasteryCircle score={masteryScore} label="Mastery Score" />
            <div className="flex gap-4 mt-6 w-full">
              <div className="flex-1 text-center p-3 rounded-lg bg-muted/30">
                <p className="text-lg font-bold text-cognito-success">
                  {overview?.concepts_mastered || 0}
                </p>
                <p className="text-[10px] text-muted-foreground">Mastered</p>
              </div>
              <div className="flex-1 text-center p-3 rounded-lg bg-muted/30">
                <p className="text-lg font-bold">
                  {overview?.total_concepts || 0}
                </p>
                <p className="text-[10px] text-muted-foreground">Total</p>
              </div>
              <div className="flex-1 text-center p-3 rounded-lg bg-muted/30">
                <p className="text-lg font-bold text-cognito-danger">
                  {overview?.concepts_at_risk || 0}
                </p>
                <p className="text-[10px] text-muted-foreground">At Risk</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats Grid */}
        <div className="lg:col-span-8 grid grid-cols-2 md:grid-cols-4 gap-4">
          <MiniStat
            icon={ShieldAlert}
            label="Weak Nodes"
            value={weakCount}
            color="cognito-danger"
            glow={weakCount > 0 ? "glow-danger" : ""}
            href="/weak-nodes"
          />
          <MiniStat
            icon={Clock}
            label="Due for Review"
            value={dueConcepts.length}
            color="cognito-warning"
            href="/quiz"
          />
          <MiniStat
            icon={Network}
            label="Graph Health"
            value={`${graphHealth}%`}
            color="cognito-accent"
            href="/graph"
          />
          <MiniStat
            icon={TrendingUp}
            label="Total Reviews"
            value={overview?.total_reviews || 0}
            color="cognito-secondary"
          />

          {/* Confidence & Retrievability bars */}
          <Card className="glass col-span-2">
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground mb-3">Average Confidence</p>
              <div className="flex items-center gap-3">
                <Progress
                  value={(overview?.average_confidence || 0) * 100}
                  className="h-2.5 flex-1"
                  indicatorClassName="cognito-gradient"
                />
                <span className="text-sm font-bold w-12 text-right">
                  {((overview?.average_confidence || 0) * 100).toFixed(0)}%
                </span>
              </div>
            </CardContent>
          </Card>
          <Card className="glass col-span-2">
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground mb-3">Average Retrievability</p>
              <div className="flex items-center gap-3">
                <Progress
                  value={(overview?.average_retrievability || 0) * 100}
                  className="h-2.5 flex-1"
                  indicatorClassName={
                    (overview?.average_retrievability || 0) > 0.6
                      ? "bg-cognito-success"
                      : (overview?.average_retrievability || 0) > 0.3
                      ? "bg-cognito-warning"
                      : "bg-cognito-danger"
                  }
                />
                <span className="text-sm font-bold w-12 text-right">
                  {((overview?.average_retrievability || 0) * 100).toFixed(0)}%
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ─── Next Revision Reminder ─────────────────────────── */}
      {nextRevision && (
        <Card className="glass border-cognito-warning/20">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-cognito-warning/10 flex items-center justify-center">
                <Clock className="w-5 h-5 text-cognito-warning" />
              </div>
              <div>
                <p className="text-sm font-medium">Next Revision Due</p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {nextRevision.name}
                  </span>
                  {" — "}
                  {nextRevision.category}
                  {nextRevision.retrievability != null && (
                    <span className="ml-2">
                      ({(nextRevision.retrievability * 100).toFixed(0)}% retention)
                    </span>
                  )}
                </p>
              </div>
            </div>
            <Link href="/quiz">
              <Button variant="cognito" size="sm">
                Review Now
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* ─── Knowledge Graph Preview + Due Concepts ─────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive Knowledge Graph CTA */}
        <Card className="glass lg:col-span-2 overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Network className="w-5 h-5 text-cognito-accent" />
                  Knowledge Graph
                </CardTitle>
                <CardDescription>
                  {graphData
                    ? `${graphData.total_concepts} concepts, ${graphData.total_relations} connections`
                    : "Your connected knowledge network"}
                </CardDescription>
              </div>
              <Link href="/graph">
                <Button variant="outline" size="sm">
                  Open Graph
                  <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {/* Graph preview visualization */}
            <div className="relative h-64 rounded-lg bg-muted/20 overflow-hidden">
              {!graphData || graphData.nodes.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full">
                  <Network className="w-12 h-12 text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">
                    Ingest content to build your graph
                  </p>
                </div>
              ) : (
                <div className="relative w-full h-full">
                  {/* Render a mini SVG preview of the graph */}
                  <svg width="100%" height="100%" className="absolute inset-0">
                    {/* Edges */}
                    {graphData.edges.slice(0, 30).map((edge, i) => {
                      const sourceNode = graphData.nodes.find((n) => n.id === edge.source);
                      const targetNode = graphData.nodes.find((n) => n.id === edge.target);
                      if (!sourceNode || !targetNode) return null;

                      const sIdx = graphData.nodes.indexOf(sourceNode);
                      const tIdx = graphData.nodes.indexOf(targetNode);
                      const total = graphData.nodes.length;

                      const sx = 50 + 35 * Math.cos((2 * Math.PI * sIdx) / total + sIdx * 0.3);
                      const sy = 50 + 35 * Math.sin((2 * Math.PI * sIdx) / total + sIdx * 0.3);
                      const tx = 50 + 35 * Math.cos((2 * Math.PI * tIdx) / total + tIdx * 0.3);
                      const ty = 50 + 35 * Math.sin((2 * Math.PI * tIdx) / total + tIdx * 0.3);

                      return (
                        <line
                          key={`e-${i}`}
                          x1={`${sx}%`}
                          y1={`${sy}%`}
                          x2={`${tx}%`}
                          y2={`${ty}%`}
                          stroke="#6C5CE7"
                          strokeWidth="1"
                          opacity={0.15 + edge.weight * 0.2}
                        />
                      );
                    })}
                    {/* Nodes */}
                    {graphData.nodes.slice(0, 25).map((node, i) => {
                      const total = Math.min(graphData.nodes.length, 25);
                      const cx = 50 + 35 * Math.cos((2 * Math.PI * i) / total + i * 0.3);
                      const cy = 50 + 35 * Math.sin((2 * Math.PI * i) / total + i * 0.3);
                      const r = 3 + node.size * 0.05;

                      const nodeColor = node.is_weak
                        ? "#E17055"
                        : node.confidence > 0.7
                        ? "#00B894"
                        : node.confidence > 0.4
                        ? "#FDCB6E"
                        : "#6C5CE7";

                      return (
                        <g key={node.id}>
                          <circle
                            cx={`${cx}%`}
                            cy={`${cy}%`}
                            r={r}
                            fill={nodeColor}
                            opacity={0.7 + node.confidence * 0.3}
                          />
                          {node.is_weak && (
                            <circle
                              cx={`${cx}%`}
                              cy={`${cy}%`}
                              r={r + 3}
                              fill="none"
                              stroke="#E17055"
                              strokeWidth="1"
                              opacity="0.5"
                              className="animate-pulse"
                            />
                          )}
                        </g>
                      );
                    })}
                  </svg>

                  {/* Overlay label */}
                  <div className="absolute bottom-3 left-3 flex gap-2">
                    {graphData.weak_summary && graphData.weak_summary.needs_attention && (
                      <Badge variant="danger" className="text-[10px]">
                        {graphData.weak_summary.weak_count} weak nodes
                      </Badge>
                    )}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Due for Review */}
        <Card className="glass">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Due for Review</CardTitle>
              <Link href="/quiz">
                <Button size="sm" variant="cognito">
                  Review
                </Button>
              </Link>
            </div>
            <CardDescription>
              Concepts at risk of being forgotten
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dueConcepts.length === 0 ? (
              <div className="text-center py-8">
                <Trophy className="w-10 h-10 text-cognito-success/40 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  No concepts due. Great retention!
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {dueConcepts.slice(0, 6).map((concept: any) => (
                  <div
                    key={concept.id || concept.concept_id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-muted/30"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          concept.urgency === "critical"
                            ? "bg-cognito-danger animate-pulse"
                            : concept.urgency === "high"
                            ? "bg-cognito-warning"
                            : "bg-cognito-accent"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {concept.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {concept.category}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        concept.urgency === "critical"
                          ? "danger"
                          : concept.urgency === "high"
                          ? "warning"
                          : "accent"
                      }
                      className="shrink-0 ml-2 text-[10px]"
                    >
                      {((concept.retrievability || 0) * 100).toFixed(0)}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ─── AI Suggestions Panel ───────────────────────────── */}
      <Card className="glass border-cognito-primary/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cognito-accent" />
            AI Suggestions
          </CardTitle>
          <CardDescription>
            Personalized recommendations to optimize your learning
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {suggestions.map((suggestion, i) => (
              <div
                key={i}
                className={`flex items-start gap-4 p-4 rounded-lg transition-colors ${
                  suggestion.priority === "high"
                    ? "bg-cognito-danger/5 border border-cognito-danger/10"
                    : suggestion.priority === "medium"
                    ? "bg-cognito-warning/5 border border-cognito-warning/10"
                    : "bg-muted/30 border border-border/50"
                }`}
              >
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    suggestion.priority === "high"
                      ? "bg-cognito-danger/10"
                      : suggestion.priority === "medium"
                      ? "bg-cognito-warning/10"
                      : "bg-cognito-accent/10"
                  }`}
                >
                  <suggestion.icon
                    className={`w-4 h-4 ${
                      suggestion.priority === "high"
                        ? "text-cognito-danger"
                        : suggestion.priority === "medium"
                        ? "text-cognito-warning"
                        : "text-cognito-accent"
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm leading-relaxed">{suggestion.text}</p>
                </div>
                <Link href={suggestion.href} className="shrink-0">
                  <Button
                    variant={suggestion.priority === "high" ? "cognito" : "outline"}
                    size="sm"
                  >
                    {suggestion.action}
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ─── Category Breakdown + Quick Stats ───────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Categories */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Knowledge Categories</CardTitle>
            <CardDescription>Mastery distribution across domains</CardDescription>
          </CardHeader>
          <CardContent>
            {!analytics?.categories?.length ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Ingest content to see category breakdown
              </p>
            ) : (
              <div className="space-y-4">
                {analytics.categories.map((cat) => (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="capitalize font-medium">
                        {cat.category}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {cat.concept_count} concepts &middot;{" "}
                        {(cat.average_confidence * 100).toFixed(0)}%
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

        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="glass p-5">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <BookOpen className="w-4 h-4" />
              <span className="text-xs">Content Items</span>
            </div>
            <p className="text-3xl font-bold">
              {overview?.total_content || 0}
            </p>
          </Card>
          <Card className="glass p-5">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Zap className="w-4 h-4" />
              <span className="text-xs">Streak</span>
            </div>
            <p className="text-3xl font-bold">
              {overview?.streak_days || 0}
              <span className="text-lg text-muted-foreground ml-1">days</span>
            </p>
          </Card>
          <Card className="glass p-5">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <BarChart3 className="w-4 h-4" />
              <span className="text-xs">Total Reviews</span>
            </div>
            <p className="text-3xl font-bold">
              {overview?.total_reviews || 0}
            </p>
          </Card>
          <Card className="glass p-5">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Brain className="w-4 h-4" />
              <span className="text-xs">Avg Stability</span>
            </div>
            <p className="text-3xl font-bold">
              {((overview?.average_confidence || 0) * 100).toFixed(0)}
              <span className="text-lg text-muted-foreground ml-0.5">%</span>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
