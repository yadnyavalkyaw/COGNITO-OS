"use client";

import { useEffect } from "react";
import {
  Lightbulb,
  Search,
  AlertTriangle,
  CheckCircle,
  Clock,
  ArrowDownRight,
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
import { useCognitoStore } from "@/stores/cognito-store";

function getUrgencyColor(urgency?: string) {
  switch (urgency) {
    case "critical":
      return "bg-cognito-danger";
    case "high":
      return "bg-cognito-warning";
    case "medium":
      return "bg-cognito-accent";
    default:
      return "bg-cognito-success";
  }
}

function getUrgencyBadge(urgency?: string) {
  switch (urgency) {
    case "critical":
      return "danger" as const;
    case "high":
      return "warning" as const;
    case "medium":
      return "accent" as const;
    default:
      return "success" as const;
  }
}

export function ConceptsList() {
  const { concepts, conceptsLoading, fetchConcepts } = useCognitoStore();

  useEffect(() => {
    fetchConcepts();
  }, [fetchConcepts]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gradient">Concepts</h1>
        <p className="text-muted-foreground mt-1">
          All extracted knowledge concepts with memory decay tracking
        </p>
      </div>

      {/* Stats bar */}
      <div className="flex gap-4">
        <Card className="glass flex-1 p-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-cognito-primary" />
            <span className="text-sm text-muted-foreground">Total</span>
          </div>
          <p className="text-2xl font-bold">{concepts.length}</p>
        </Card>
        <Card className="glass flex-1 p-4">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-cognito-success" />
            <span className="text-sm text-muted-foreground">Mastered</span>
          </div>
          <p className="text-2xl font-bold">
            {concepts.filter((c) => c.confidence_score >= 0.85).length}
          </p>
        </Card>
        <Card className="glass flex-1 p-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-cognito-danger" />
            <span className="text-sm text-muted-foreground">At Risk</span>
          </div>
          <p className="text-2xl font-bold">
            {concepts.filter((c) => c.is_due).length}
          </p>
        </Card>
      </div>

      {/* Concepts Grid */}
      {concepts.length === 0 ? (
        <Card className="glass">
          <CardContent className="p-12 text-center">
            <Lightbulb className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Concepts Yet</h3>
            <p className="text-muted-foreground">
              Ingest some content to start building your knowledge graph
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {concepts.map((concept) => (
            <Card
              key={concept.id}
              className={`glass transition-all hover:scale-[1.02] ${
                concept.is_due ? "border-cognito-danger/30" : ""
              }`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-2.5 h-2.5 rounded-full ${getUrgencyColor(
                        concept.urgency
                      )} ${
                        concept.urgency === "critical" ? "animate-pulse" : ""
                      }`}
                    />
                    <CardTitle className="text-base">{concept.name}</CardTitle>
                  </div>
                  <Badge variant={getUrgencyBadge(concept.urgency)}>
                    {concept.urgency || "stable"}
                  </Badge>
                </div>
                <CardDescription className="line-clamp-2">
                  {concept.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Confidence */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Confidence</span>
                    <span>{(concept.confidence_score * 100).toFixed(0)}%</span>
                  </div>
                  <Progress
                    value={concept.confidence_score * 100}
                    className="h-1.5"
                    indicatorClassName="bg-cognito-primary"
                  />
                </div>

                {/* Retrievability */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">
                      Retrievability
                    </span>
                    <span>{(concept.retrievability * 100).toFixed(0)}%</span>
                  </div>
                  <Progress
                    value={concept.retrievability * 100}
                    className="h-1.5"
                    indicatorClassName={
                      concept.retrievability > 0.6
                        ? "bg-cognito-success"
                        : concept.retrievability > 0.3
                        ? "bg-cognito-warning"
                        : "bg-cognito-danger"
                    }
                  />
                </div>

                {/* Meta */}
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <Badge variant="outline" className="text-[10px]">
                    {concept.category}
                  </Badge>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    {concept.review_count} reviews
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
