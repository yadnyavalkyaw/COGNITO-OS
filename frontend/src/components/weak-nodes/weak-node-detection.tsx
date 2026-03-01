"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ShieldAlert,
  Zap,
  Link2Off,
  Target,
  ArrowRight,
  RefreshCw,
  Brain,
  TrendingDown,
  Layers,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useCognitoStore } from "@/stores/cognito-store";
import type { WeakNodeDetectionResult, ReinforcementAction } from "@/types";

const severityColors: Record<string, string> = {
  critical: "text-mastery-low bg-mastery-low/10 border-mastery-low/20",
  high: "text-mastery-medium bg-mastery-medium/10 border-mastery-medium/20",
  medium: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  low: "text-primary bg-primary/10 border-primary/20",
};

const priorityIcons: Record<string, React.ReactNode> = {
  critical: <ShieldAlert className="w-4 h-4 text-mastery-low" />,
  high: <AlertTriangle className="w-4 h-4 text-mastery-medium" />,
  medium: <Target className="w-4 h-4 text-yellow-400" />,
  low: <Zap className="w-4 h-4 text-primary" />,
};

export function WeakNodeDetection() {
  const { weakNodeData, weakNodeLoading, detectWeakNodes } = useCognitoStore();
  const [expandedClusters, setExpandedClusters] = useState<Set<number>>(new Set());

  useEffect(() => {
    detectWeakNodes();
  }, [detectWeakNodes]);

  const toggleCluster = (idx: number) => {
    setExpandedClusters((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  if (weakNodeLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-3">
          <Brain className="w-10 h-10 mx-auto animate-pulse text-primary" />
          <p className="text-muted-foreground">Analyzing knowledge graph...</p>
        </div>
      </div>
    );
  }

  const data = weakNodeData;

  if (!data || data.summary.total_concepts === 0) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h1 className="text-h1 font-bold text-gradient">Weak Node Detection</h1>
          <p className="text-muted-foreground mt-1 text-body">
            No concepts found. Ingest some content first to build your knowledge graph.
          </p>
        </div>
      </div>
    );
  }

  const healthPercent = Math.round(data.summary.health_ratio * 100);

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient">Weak Node Detection</h1>
          <p className="text-muted-foreground mt-1">
            Identifying knowledge gaps, weak clusters, and memory decay hotspots
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => detectWeakNodes()}
          disabled={weakNodeLoading}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${weakNodeLoading ? "animate-spin" : ""}`} />
          Re-scan
        </Button>
      </div>

      {/* Health Summary */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card className="glass col-span-2">
          <CardContent className="p-6 flex items-center gap-4">
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold ${
                healthPercent >= 70
                  ? "bg-green-500/20 text-green-400"
                  : healthPercent >= 40
                  ? "bg-yellow-500/20 text-yellow-400"
                  : "bg-red-500/20 text-red-400"
              }`}
            >
              {healthPercent}%
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Graph Health</p>
              <p className="text-lg font-semibold">
                {healthPercent >= 70 ? "Healthy" : healthPercent >= 40 ? "Needs Work" : "Critical"}
              </p>
              <p className="text-xs text-muted-foreground">
                {data.summary.total_concepts} total concepts
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardContent className="p-4 text-center">
            <AlertTriangle className="w-6 h-6 mx-auto mb-1 text-orange-400" />
            <p className="text-2xl font-bold">{data.summary.weak_count}</p>
            <p className="text-xs text-muted-foreground">Weak Nodes</p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardContent className="p-4 text-center">
            <Link2Off className="w-6 h-6 mx-auto mb-1 text-blue-400" />
            <p className="text-2xl font-bold">{data.summary.isolated_count}</p>
            <p className="text-xs text-muted-foreground">Isolated</p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardContent className="p-4 text-center">
            <TrendingDown className="w-6 h-6 mx-auto mb-1 text-red-400" />
            <p className="text-2xl font-bold">{data.summary.rapid_decay_count}</p>
            <p className="text-xs text-muted-foreground">Rapid Decay</p>
          </CardContent>
        </Card>
      </div>

      {/* Reinforcement Plan */}
      {data.reinforcement_plan.length > 0 && (
        <Card className="glass border-primary/20">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              Reinforcement Plan
            </CardTitle>
            <CardDescription>
              Ordered actions to strengthen your weakest areas
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.reinforcement_plan.map((action: ReinforcementAction, idx: number) => (
                <div
                  key={idx}
                  className={`p-4 rounded-lg border ${severityColors[action.priority] || severityColors.medium}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {priorityIcons[action.priority] || priorityIcons.medium}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge
                          variant={
                            action.priority === "critical" ? "danger" :
                            action.priority === "high" ? "warning" : "outline"
                          }
                          className="text-xs"
                        >
                          {action.priority}
                        </Badge>
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">
                          {action.action.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-sm font-medium">
                        {action.concept_name || action.concept_names?.join(", ")}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {action.suggestion}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Weak Clusters */}
      {data.weak_clusters.length > 0 && (
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Layers className="w-5 h-5 text-orange-400" />
              Weak Clusters
            </CardTitle>
            <CardDescription>
              Groups of connected concepts that are all below 50% confidence
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.weak_clusters.map((cluster, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-lg border border-orange-500/20 bg-orange-500/5"
                >
                  <div
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => toggleCluster(idx)}
                  >
                    <div className="flex items-center gap-3">
                      <Badge variant="warning">{cluster.size} nodes</Badge>
                      <span className="text-sm">
                        Avg confidence: {(cluster.average_confidence * 100).toFixed(0)}%
                      </span>
                      <div className="flex gap-1">
                        {cluster.categories.map((cat) => (
                          <Badge key={cat} variant="outline" className="text-xs">
                            {cat}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    {expandedClusters.has(idx) ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                  {expandedClusters.has(idx) && (
                    <div className="mt-3 space-y-2">
                      {cluster.nodes.map((node) => (
                        <div
                          key={node.id}
                          className="flex items-center justify-between text-sm p-2 rounded bg-background/50"
                        >
                          <span>{node.name}</span>
                          <div className="flex items-center gap-2">
                            <Progress
                              value={node.confidence_score * 100}
                              className="w-20 h-2"
                            />
                            <span className="text-xs text-muted-foreground w-10">
                              {(node.confidence_score * 100).toFixed(0)}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rapid Decay Nodes */}
      {data.rapid_decay_nodes.length > 0 && (
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-red-400" />
              Rapid Memory Decay
            </CardTitle>
            <CardDescription>
              These concepts have low stability and are being forgotten quickly
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.rapid_decay_nodes.map((node) => (
                <div
                  key={node.id}
                  className="p-3 rounded-lg border border-red-500/20 bg-red-500/5"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-sm">{node.name}</span>
                    <Badge
                      variant={node.urgency === "critical" ? "danger" : "warning"}
                      className="text-xs"
                    >
                      {node.urgency}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    <div>
                      <span>Stability: </span>
                      <span className="text-foreground">{(node.stability * 100).toFixed(0)}%</span>
                    </div>
                    <div>
                      <span>Memory: </span>
                      <span className="text-foreground">{(node.retrievability * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                  <Progress
                    value={node.retrievability * 100}
                    className="h-1.5 mt-2"
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Isolated Nodes */}
      {data.isolated_nodes.length > 0 && (
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Link2Off className="w-5 h-5 text-blue-400" />
              Isolated Concepts
            </CardTitle>
            <CardDescription>
              These concepts have few or no connections to other knowledge
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {data.isolated_nodes.map((node) => (
                <div
                  key={node.id}
                  className="flex items-center gap-2 p-2 px-3 rounded-lg border border-blue-500/20 bg-blue-500/5 text-sm"
                >
                  <span>{node.name}</span>
                  <span className="text-xs text-muted-foreground">
                    ({node.connection_count} links)
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* All Clear */}
      {!data.summary.needs_attention && (
        <Card className="glass border-green-500/20">
          <CardContent className="p-6 text-center">
            <Brain className="w-10 h-10 mx-auto mb-3 text-green-400" />
            <h3 className="text-lg font-semibold text-green-400">
              Knowledge Graph is Healthy!
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              No critical weak nodes detected. Keep reviewing to maintain your knowledge.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
