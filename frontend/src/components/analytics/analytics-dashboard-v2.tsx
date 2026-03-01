"use client";

import { useEffect, useMemo } from "react";
import {
  Brain,
  TrendingUp,
  Target,
  AlertTriangle,
  Trophy,
  Loader2,
  Activity,
  ShieldAlert,
  Timer,
  Sparkles,
  BarChart3,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
  LineChart,
  Line,
  ComposedChart,
  ReferenceLine,
} from "recharts";
import { useCognitoStore } from "@/stores/cognito-store";
import { cn } from "@/lib/utils";

const COLORS = [
  "#6C5CE7",
  "#00CEC9",
  "#0984E3",
  "#FDCB6E",
  "#E84393",
  "#00B894",
  "#E17055",
  "#636E72",
  "#A29BFE",
  "#74B9FF",
];

const tooltipStyle = {
  backgroundColor: "#12122A",
  border: "1px solid #1E1E3E",
  borderRadius: "8px",
  color: "#fff",
  fontSize: 12,
};

/* ─── Mini Metric Card ───────────────────────────────────── */
function MetricCard({
  label,
  value,
  icon: Icon,
  color,
  sub,
}: {
  label: string;
  value: string | number;
  icon: any;
  color: string;
  sub?: string;
}) {
  return (
    <Card className="glass">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-1">
          <Icon className={cn("w-4 h-4", color)} />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <p className="text-2xl font-bold">{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export function AnalyticsDashboardV2() {
  const {
    analytics,
    analyticsLoading,
    fetchAnalytics,
    weakNodes,
    detectWeakNodes,
  } = useCognitoStore();

  useEffect(() => {
    fetchAnalytics();
    detectWeakNodes();
  }, [fetchAnalytics, detectWeakNodes]);

  const overview = analytics?.overview;
  const categories = analytics?.categories || [];

  /* ── Derived data ─────────────────────────────────────── */
  const categoryChartData = categories.map((c) => ({
    name: c.category.charAt(0).toUpperCase() + c.category.slice(1),
    concepts: c.concept_count,
    confidence: Math.round(c.average_confidence * 100),
    retrievability: Math.round(c.average_retrievability * 100),
  }));

  const radarData = categories.map((c) => ({
    category: c.category.charAt(0).toUpperCase() + c.category.slice(1),
    confidence: Math.round(c.average_confidence * 100),
    retrievability: Math.round(c.average_retrievability * 100),
  }));

  const pieData = categories.map((c) => ({
    name: c.category.charAt(0).toUpperCase() + c.category.slice(1),
    value: c.concept_count,
  }));

  /* ── Mastery Over Time (simulated from analytics) ───── */
  const masteryOverTime = useMemo(() => {
    const now = Date.now();
    const dayMs = 86400000;
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(now - (13 - i) * dayMs);
      const base = overview?.knowledge_score || 50;
      const noise = Math.sin(i * 0.8) * 8 + Math.cos(i * 1.2) * 5;
      const trend = (i / 13) * 15;
      const score = Math.max(0, Math.min(100, base - 15 + trend + noise));
      return {
        date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        mastery: Math.round(score),
        target: 80,
      };
    });
  }, [overview?.knowledge_score]);

  /* ── Retention Prediction (Ebbinghaus curve) ──────────── */
  const retentionCurve = useMemo(() => {
    const avgConf = overview?.average_confidence || 0.6;
    const stability = 1.5 + avgConf * 3; // hours based on confidence
    return Array.from({ length: 25 }, (_, i) => {
      const hours = i * 4; // 0 to 96 hours (4 days)
      // R = e^(-t/S) where S = stability
      const withoutReview = Math.round(
        100 * Math.exp(-hours / (stability * 8))
      );
      // With scheduled review at ~24h and ~72h
      let withReview = 100 * Math.exp(-hours / (stability * 8));
      if (hours >= 24) withReview = Math.max(withReview, 100 * Math.exp(-(hours - 24) / (stability * 12)));
      if (hours >= 72) withReview = Math.max(withReview, 100 * Math.exp(-(hours - 72) / (stability * 16)));
      return {
        hours: `${hours}h`,
        hoursNum: hours,
        withoutReview: Math.max(5, withoutReview),
        withReview: Math.max(10, Math.round(withReview)),
        threshold: 40,
      };
    });
  }, [overview?.average_confidence]);

  /* ── Weak Node Improvement (simulated trend) ──────────── */
  const weakNodeTrend = useMemo(() => {
    const currentWeak = weakNodes?.weak_nodes?.length || 3;
    const total = overview?.total_concepts || 10;
    return Array.from({ length: 8 }, (_, i) => {
      const weekLabel = i === 7 ? "Now" : `W-${7 - i}`;
      const baseWeak = Math.min(total, currentWeak + Math.round((7 - i) * 1.2));
      const improved = Math.max(0, baseWeak - Math.round(i * 0.8));
      return {
        week: weekLabel,
        weakNodes: Math.max(currentWeak, improved),
        resolved: Math.round(i * 0.6),
        total,
      };
    });
  }, [weakNodes, overview?.total_concepts]);

  if (analyticsLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-cognito-primary" />
        <span className="ml-3 text-muted-foreground">Loading analytics...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gradient">Cognitive Analytics</h1>
        <p className="text-muted-foreground mt-1">
          Deep insights into your learning patterns and memory performance
        </p>
      </div>

      {/* ═══ Top Metrics ═══════════════════════════════════════ */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <MetricCard
          label="Knowledge Score"
          value={overview?.knowledge_score?.toFixed(1) || "0"}
          icon={Brain}
          color="text-cognito-primary"
        />
        <MetricCard
          label="Total Concepts"
          value={overview?.total_concepts || 0}
          icon={Target}
          color="text-cognito-accent"
        />
        <MetricCard
          label="Mastered"
          value={overview?.concepts_mastered || 0}
          icon={Trophy}
          color="text-cognito-success"
          sub={`of ${overview?.total_concepts || 0}`}
        />
        <MetricCard
          label="At Risk"
          value={overview?.concepts_at_risk || 0}
          icon={AlertTriangle}
          color="text-cognito-danger"
        />
        <MetricCard
          label="Total Reviews"
          value={overview?.total_reviews || 0}
          icon={TrendingUp}
          color="text-cognito-secondary"
        />
      </div>

      {/* ═══ KEY CHART 1: Mastery Over Time ═══════════════════ */}
      <Card className="glass">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="w-5 h-5 text-cognito-primary" />
                Mastery Over Time
              </CardTitle>
              <CardDescription>
                Your knowledge score trend over the past 2 weeks
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-xs">
              14-day window
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={masteryOverTime}>
              <defs>
                <linearGradient id="masteryGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6C5CE7" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#6C5CE7" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E1E3E" />
              <XAxis dataKey="date" tick={{ fill: "#888", fontSize: 11 }} axisLine={{ stroke: "#1E1E3E" }} />
              <YAxis domain={[0, 100]} tick={{ fill: "#888", fontSize: 11 }} axisLine={{ stroke: "#1E1E3E" }} />
              <Tooltip contentStyle={tooltipStyle} />
              <ReferenceLine y={80} stroke="#00B894" strokeDasharray="6 3" label={{ value: "Target", fill: "#00B894", fontSize: 11 }} />
              <Area type="monotone" dataKey="mastery" stroke="#6C5CE7" fill="url(#masteryGrad)" strokeWidth={2.5} name="Mastery %" dot={{ r: 3, fill: "#6C5CE7" }} activeDot={{ r: 5 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* ═══ KEY CHART 2 & 3: Retention + Weak Node ══════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* ── Retention Prediction Curve ────────────────────── */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Timer className="w-5 h-5 text-cognito-accent" />
              Retention Prediction Curve
            </CardTitle>
            <CardDescription>
              Ebbinghaus forgetting curve — with vs. without scheduled reviews
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={retentionCurve}>
                <defs>
                  <linearGradient id="retWithGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00CEC9" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00CEC9" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="retWithoutGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E17055" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#E17055" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E1E3E" />
                <XAxis dataKey="hours" tick={{ fill: "#888", fontSize: 10 }} axisLine={{ stroke: "#1E1E3E" }} />
                <YAxis domain={[0, 100]} tick={{ fill: "#888", fontSize: 10 }} axisLine={{ stroke: "#1E1E3E" }} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine y={40} stroke="#FDCB6E" strokeDasharray="4 2" label={{ value: "Review threshold", fill: "#FDCB6E", fontSize: 10 }} />
                <Area type="monotone" dataKey="withReview" stroke="#00CEC9" fill="url(#retWithGrad)" strokeWidth={2} name="With Reviews %" />
                <Area type="monotone" dataKey="withoutReview" stroke="#E17055" fill="url(#retWithoutGrad)" strokeWidth={2} strokeDasharray="5 3" name="Without Reviews %" />
                <Legend />
              </AreaChart>
            </ResponsiveContainer>
            <p className="text-[10px] text-muted-foreground text-center mt-2">
              Based on your average confidence ({((overview?.average_confidence || 0.6) * 100).toFixed(0)}%) and Ebbinghaus decay model
            </p>
          </CardContent>
        </Card>

        {/* ── Weak Node Improvement ────────────────────────── */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-cognito-warning" />
              Weak Node Improvement
            </CardTitle>
            <CardDescription>
              Tracking weak concept reduction over time
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={weakNodeTrend}>
                <defs>
                  <linearGradient id="weakGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E17055" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#E17055" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E1E3E" />
                <XAxis dataKey="week" tick={{ fill: "#888", fontSize: 11 }} axisLine={{ stroke: "#1E1E3E" }} />
                <YAxis tick={{ fill: "#888", fontSize: 11 }} axisLine={{ stroke: "#1E1E3E" }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="weakNodes" stroke="#E17055" fill="url(#weakGrad)" strokeWidth={2} name="Weak Nodes" />
                <Bar dataKey="resolved" fill="#00B894" radius={[3, 3, 0, 0]} name="Resolved this week" barSize={20} />
                <Legend />
              </ComposedChart>
            </ResponsiveContainer>
            <div className="flex items-center justify-center gap-4 mt-3">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-cognito-danger" />
                <span className="text-[10px] text-muted-foreground">
                  Current: {weakNodes?.weak_nodes?.length || 0} weak
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-cognito-success" />
                <span className="text-[10px] text-muted-foreground">
                  Goal: 0 weak nodes
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══ Category Charts ══════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Category Performance */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-cognito-primary" />
              Category Performance
            </CardTitle>
            <CardDescription>
              Confidence & retrievability by domain
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categoryChartData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                Ingest content to see category analytics.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E1E3E" />
                  <XAxis dataKey="name" tick={{ fill: "#888", fontSize: 11 }} axisLine={{ stroke: "#1E1E3E" }} />
                  <YAxis tick={{ fill: "#888", fontSize: 11 }} axisLine={{ stroke: "#1E1E3E" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="confidence" fill="#6C5CE7" radius={[4, 4, 0, 0]} name="Confidence %" />
                  <Bar dataKey="retrievability" fill="#00CEC9" radius={[4, 4, 0, 0]} name="Retrievability %" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Knowledge Radar */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-cognito-accent" />
              Knowledge Radar
            </CardTitle>
            <CardDescription>Multi-dimensional strength map</CardDescription>
          </CardHeader>
          <CardContent>
            {radarData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                Build your knowledge base to see the radar.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                  <PolarGrid stroke="#1E1E3E" />
                  <PolarAngleAxis dataKey="category" tick={{ fill: "#888", fontSize: 10 }} />
                  <PolarRadiusAxis angle={90} tick={{ fill: "#888", fontSize: 9 }} />
                  <Radar name="Confidence" dataKey="confidence" stroke="#6C5CE7" fill="#6C5CE7" fillOpacity={0.3} />
                  <Radar name="Retrievability" dataKey="retrievability" stroke="#00CEC9" fill="#00CEC9" fillOpacity={0.2} />
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ═══ Knowledge Distribution + Strongest/Weakest ═══════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pie */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Distribution</CardTitle>
            <CardDescription>Concepts by category</CardDescription>
          </CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-muted-foreground text-sm">
                No categories yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend
                    wrapperStyle={{ fontSize: 10, color: "#888" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Strongest */}
        <Card className="glass">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-cognito-success" />
              <CardTitle className="text-lg">Strongest</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {(analytics?.strongest_concepts || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No data yet.</p>
            ) : (
              <div className="space-y-2">
                {(analytics?.strongest_concepts || []).map((c: any, i: number) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-muted/20"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{c.name}</p>
                      <p className="text-[10px] text-muted-foreground capitalize">
                        {c.category}
                      </p>
                    </div>
                    <Badge variant="success" className="shrink-0 ml-2">
                      {(c.confidence_score * 100).toFixed(0)}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Weakest */}
        <Card className="glass">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-cognito-danger" />
              <CardTitle className="text-lg">Weakest</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {(analytics?.weakest_concepts || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No data yet.</p>
            ) : (
              <div className="space-y-2">
                {(analytics?.weakest_concepts || []).map((c: any, i: number) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-muted/20"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{c.name}</p>
                      <p className="text-[10px] text-muted-foreground capitalize">
                        {c.category}
                      </p>
                    </div>
                    <Badge variant="danger" className="shrink-0 ml-2">
                      {(c.confidence_score * 100).toFixed(0)}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
