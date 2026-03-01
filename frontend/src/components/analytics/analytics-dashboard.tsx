"use client";

import { useEffect } from "react";
import {
  BarChart3,
  Brain,
  TrendingUp,
  Target,
  AlertTriangle,
  Trophy,
  Loader2,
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
} from "recharts";
import { useCognitoStore } from "@/stores/cognito-store";

const CATEGORY_COLORS = [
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

export function AnalyticsDashboard() {
  const { analytics, analyticsLoading, fetchAnalytics } = useCognitoStore();

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (analyticsLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-cognito-primary" />
        <span className="ml-3 text-muted-foreground">Loading analytics...</span>
      </div>
    );
  }

  const overview = analytics?.overview;
  const categories = analytics?.categories || [];

  // Prepare chart data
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

  // Mock retention trend data (would come from real API)
  const retentionData = [
    { day: "Mon", retrievability: 85, reviews: 12 },
    { day: "Tue", retrievability: 78, reviews: 8 },
    { day: "Wed", retrievability: 82, reviews: 15 },
    { day: "Thu", retrievability: 75, reviews: 10 },
    { day: "Fri", retrievability: 88, reviews: 20 },
    { day: "Sat", retrievability: 72, reviews: 5 },
    { day: "Sun", retrievability: 80, reviews: 14 },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gradient">
          Cognitive Analytics
        </h1>
        <p className="text-muted-foreground mt-1">
          Deep insights into your learning patterns and memory performance
        </p>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          {
            label: "Knowledge Score",
            value: `${overview?.knowledge_score?.toFixed(1) || 0}`,
            icon: Brain,
            color: "text-cognito-primary",
          },
          {
            label: "Total Concepts",
            value: overview?.total_concepts || 0,
            icon: Target,
            color: "text-cognito-accent",
          },
          {
            label: "Mastered",
            value: overview?.concepts_mastered || 0,
            icon: Trophy,
            color: "text-cognito-success",
          },
          {
            label: "At Risk",
            value: overview?.concepts_at_risk || 0,
            icon: AlertTriangle,
            color: "text-cognito-danger",
          },
          {
            label: "Total Reviews",
            value: overview?.total_reviews || 0,
            icon: TrendingUp,
            color: "text-cognito-secondary",
          },
        ].map((metric) => (
          <Card key={metric.label} className="glass">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <metric.icon className={`w-4 h-4 ${metric.color}`} />
                <span className="text-xs text-muted-foreground">
                  {metric.label}
                </span>
              </div>
              <p className="text-2xl font-bold">{metric.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Category Performance Bar Chart */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Category Performance</CardTitle>
            <CardDescription>
              Confidence and retrievability by knowledge domain
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categoryChartData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                No data yet. Ingest content to see category analytics.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E1E3E" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#888", fontSize: 11 }}
                    axisLine={{ stroke: "#1E1E3E" }}
                  />
                  <YAxis
                    tick={{ fill: "#888", fontSize: 11 }}
                    axisLine={{ stroke: "#1E1E3E" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#12122A",
                      border: "1px solid #1E1E3E",
                      borderRadius: "8px",
                      color: "#fff",
                    }}
                  />
                  <Bar
                    dataKey="confidence"
                    fill="#6C5CE7"
                    radius={[4, 4, 0, 0]}
                    name="Confidence %"
                  />
                  <Bar
                    dataKey="retrievability"
                    fill="#00CEC9"
                    radius={[4, 4, 0, 0]}
                    name="Retrievability %"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Radar Chart */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Knowledge Radar</CardTitle>
            <CardDescription>
              Multi-dimensional view of your knowledge strengths
            </CardDescription>
          </CardHeader>
          <CardContent>
            {radarData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                Build your knowledge base to see the radar.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                  <PolarGrid stroke="#1E1E3E" />
                  <PolarAngleAxis
                    dataKey="category"
                    tick={{ fill: "#888", fontSize: 10 }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    tick={{ fill: "#888", fontSize: 9 }}
                  />
                  <Radar
                    name="Confidence"
                    dataKey="confidence"
                    stroke="#6C5CE7"
                    fill="#6C5CE7"
                    fillOpacity={0.3}
                  />
                  <Radar
                    name="Retrievability"
                    dataKey="retrievability"
                    stroke="#00CEC9"
                    fill="#00CEC9"
                    fillOpacity={0.2}
                  />
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Retention Trend */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Retention Trend</CardTitle>
            <CardDescription>
              Weekly memory retention pattern
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={retentionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E1E3E" />
                <XAxis
                  dataKey="day"
                  tick={{ fill: "#888", fontSize: 11 }}
                  axisLine={{ stroke: "#1E1E3E" }}
                />
                <YAxis
                  tick={{ fill: "#888", fontSize: 11 }}
                  axisLine={{ stroke: "#1E1E3E" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#12122A",
                    border: "1px solid #1E1E3E",
                    borderRadius: "8px",
                    color: "#fff",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="retrievability"
                  stroke="#6C5CE7"
                  fill="url(#colorRetention)"
                  name="Retrievability %"
                />
                <defs>
                  <linearGradient
                    id="colorRetention"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#6C5CE7" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#6C5CE7" stopOpacity={0} />
                  </linearGradient>
                </defs>
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Pie Chart */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Knowledge Distribution</CardTitle>
            <CardDescription>
              Concepts by category
            </CardDescription>
          </CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                No categories yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                    labelLine={{ stroke: "#888" }}
                  >
                    {pieData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#12122A",
                      border: "1px solid #1E1E3E",
                      borderRadius: "8px",
                      color: "#fff",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Strongest & Weakest Concepts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="glass">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-cognito-success" />
              <CardTitle className="text-lg">Strongest Concepts</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {(analytics?.strongest_concepts || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No data yet.</p>
            ) : (
              <div className="space-y-3">
                {(analytics?.strongest_concepts || []).map(
                  (c: any, i: number) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-2 rounded-lg bg-muted/20"
                    >
                      <div>
                        <p className="text-sm font-medium">{c.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">
                          {c.category}
                        </p>
                      </div>
                      <Badge variant="success">
                        {(c.confidence_score * 100).toFixed(0)}%
                      </Badge>
                    </div>
                  )
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-cognito-danger" />
              <CardTitle className="text-lg">Weakest Concepts</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {(analytics?.weakest_concepts || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No data yet.</p>
            ) : (
              <div className="space-y-3">
                {(analytics?.weakest_concepts || []).map(
                  (c: any, i: number) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-2 rounded-lg bg-muted/20"
                    >
                      <div>
                        <p className="text-sm font-medium">{c.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">
                          {c.category}
                        </p>
                      </div>
                      <Badge variant="danger">
                        {(c.confidence_score * 100).toFixed(0)}%
                      </Badge>
                    </div>
                  )
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
