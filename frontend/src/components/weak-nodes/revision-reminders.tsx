"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Clock,
  Brain,
  Zap,
  Target,
  PlayCircle,
  AlertTriangle,
  CheckCircle2,
  Timer,
  TrendingUp,
  ChevronRight,
  RefreshCw,
  Calendar,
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
import type { RevisionReminder, ReinforcementTask, StudySession } from "@/types";

const urgencyConfig: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
  critical: {
    color: "text-red-500 bg-red-500/10 border-red-500/20",
    icon: <AlertTriangle className="w-4 h-4" />,
    label: "Critical",
  },
  urgent: {
    color: "text-orange-500 bg-orange-500/10 border-orange-500/20",
    icon: <Clock className="w-4 h-4" />,
    label: "Urgent",
  },
  soon: {
    color: "text-yellow-500 bg-yellow-500/10 border-yellow-500/20",
    icon: <Timer className="w-4 h-4" />,
    label: "Soon",
  },
  upcoming: {
    color: "text-blue-500 bg-blue-500/10 border-blue-500/20",
    icon: <Calendar className="w-4 h-4" />,
    label: "Upcoming",
  },
  scheduled: {
    color: "text-green-500 bg-green-500/10 border-green-500/20",
    icon: <CheckCircle2 className="w-4 h-4" />,
    label: "On Track",
  },
};

const taskTypeConfig: Record<string, { icon: React.ReactNode; label: string }> = {
  quick_review: { icon: <Zap className="w-4 h-4" />, label: "Quick Review" },
  quiz_session: { icon: <Brain className="w-4 h-4" />, label: "Quiz Session" },
  targeted_review: { icon: <Target className="w-4 h-4" />, label: "Targeted Review" },
  connection_building: { icon: <TrendingUp className="w-4 h-4" />, label: "Build Connections" },
  cluster_review: { icon: <Brain className="w-4 h-4" />, label: "Cluster Review" },
  spaced_repetition: { icon: <RefreshCw className="w-4 h-4" />, label: "Spaced Practice" },
};

export function RevisionReminders() {
  const {
    reminders,
    remindersLoading,
    fetchReminders,
    studySession,
    sessionLoading,
    generateStudySession,
    reinforcementTasks,
    tasksLoading,
    fetchReinforcementTasks,
  } = useCognitoStore();

  const [sessionDuration, setSessionDuration] = useState(30);
  const [activeTab, setActiveTab] = useState<"reminders" | "tasks" | "session">("reminders");

  useEffect(() => {
    fetchReminders();
    fetchReinforcementTasks();
  }, [fetchReminders, fetchReinforcementTasks]);

  const handleGenerateSession = () => {
    generateStudySession(sessionDuration);
    setActiveTab("session");
  };

  if (remindersLoading && !reminders) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-3">
          <Bell className="w-10 h-10 mx-auto animate-pulse text-primary" />
          <p className="text-muted-foreground">Loading reminders...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient">Revision Reminders</h1>
          <p className="text-muted-foreground mt-1">
            Smart reminders and study sessions based on your memory decay patterns
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            fetchReminders();
            fetchReinforcementTasks();
          }}
          disabled={remindersLoading}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${remindersLoading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Summary Cards */}
      {reminders && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="glass">
            <CardContent className="p-4 text-center">
              <Bell className="w-6 h-6 mx-auto mb-1 text-primary" />
              <p className="text-2xl font-bold">{reminders.upcoming_count}</p>
              <p className="text-xs text-muted-foreground">Upcoming Reviews</p>
            </CardContent>
          </Card>

          <Card className="glass border-red-500/20">
            <CardContent className="p-4 text-center">
              <AlertTriangle className="w-6 h-6 mx-auto mb-1 text-red-500" />
              <p className="text-2xl font-bold text-red-500">{reminders.critical_count}</p>
              <p className="text-xs text-muted-foreground">Critical</p>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardContent className="p-4 text-center">
              <Clock className="w-6 h-6 mx-auto mb-1 text-blue-400" />
              <p className="text-sm font-medium">
                {reminders.next_review_time
                  ? new Date(reminders.next_review_time).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "—"}
              </p>
              <p className="text-xs text-muted-foreground">Next Review</p>
            </CardContent>
          </Card>

          <Card className={`glass ${reminders.study_session_recommended ? "border-primary/40" : ""}`}>
            <CardContent className="p-4 text-center">
              <Brain className={`w-6 h-6 mx-auto mb-1 ${reminders.study_session_recommended ? "text-primary" : "text-muted-foreground"}`} />
              <p className="text-sm font-medium">
                {reminders.study_session_recommended ? "Recommended" : "Optional"}
              </p>
              <p className="text-xs text-muted-foreground">Study Session</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Quick Session Generator */}
      <Card className="glass border-primary/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <PlayCircle className="w-5 h-5 text-primary" />
            Generate Study Session
          </CardTitle>
          <CardDescription>
            Create an optimized study session based on your available time
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Duration:</span>
              <div className="flex gap-1">
                {[15, 30, 45, 60].map((mins) => (
                  <Button
                    key={mins}
                    variant={sessionDuration === mins ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSessionDuration(mins)}
                  >
                    {mins}m
                  </Button>
                ))}
              </div>
            </div>
            <Button onClick={handleGenerateSession} disabled={sessionLoading}>
              {sessionLoading ? (
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <PlayCircle className="w-4 h-4 mr-2" />
              )}
              Start Session
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tab Navigation */}
      <div className="flex gap-2 border-b border-border pb-2">
        <Button
          variant={activeTab === "reminders" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("reminders")}
        >
          <Bell className="w-4 h-4 mr-2" />
          Reminders ({reminders?.reminders.length || 0})
        </Button>
        <Button
          variant={activeTab === "tasks" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("tasks")}
        >
          <Target className="w-4 h-4 mr-2" />
          Tasks ({reinforcementTasks?.total_tasks || 0})
        </Button>
        <Button
          variant={activeTab === "session" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("session")}
          disabled={!studySession}
        >
          <Brain className="w-4 h-4 mr-2" />
          Session
        </Button>
      </div>

      {/* Reminders Tab */}
      {activeTab === "reminders" && reminders && (
        <div className="space-y-3">
          {reminders.reminders.length === 0 ? (
            <Card className="glass">
              <CardContent className="p-6 text-center">
                <CheckCircle2 className="w-10 h-10 mx-auto mb-3 text-green-500" />
                <h3 className="font-semibold text-green-500">All Caught Up!</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  No urgent reviews needed right now.
                </p>
              </CardContent>
            </Card>
          ) : (
            reminders.reminders.map((reminder: RevisionReminder) => {
              const config = urgencyConfig[reminder.urgency] || urgencyConfig.scheduled;
              return (
                <Card
                  key={reminder.concept_id}
                  className={`glass border ${config.color}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-lg ${config.color}`}>
                          {config.icon}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium">{reminder.concept_name}</span>
                            <Badge variant="outline" className="text-xs">
                              {reminder.category}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {reminder.message}
                          </p>
                          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                            <span>
                              Memory: {(reminder.retrievability * 100).toFixed(0)}%
                            </span>
                            <span>
                              Confidence: {(reminder.confidence_score * 100).toFixed(0)}%
                            </span>
                            <span>
                              Due in: {reminder.hours_until_due.toFixed(1)}h
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            reminder.urgency === "critical"
                              ? "danger"
                              : reminder.urgency === "urgent"
                              ? "warning"
                              : "outline"
                          }
                        >
                          {config.label}
                        </Badge>
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      </div>
                    </div>
                    <Progress
                      value={reminder.retrievability * 100}
                      className="h-1.5 mt-3"
                    />
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Tasks Tab */}
      {activeTab === "tasks" && reinforcementTasks && (
        <div className="space-y-3">
          {reinforcementTasks.tasks.length === 0 ? (
            <Card className="glass">
              <CardContent className="p-6 text-center">
                <CheckCircle2 className="w-10 h-10 mx-auto mb-3 text-green-500" />
                <h3 className="font-semibold">No Tasks Needed</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Your knowledge is in good shape!
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{reinforcementTasks.total_tasks} tasks</span>
                <span>~{reinforcementTasks.estimated_total_time} min total</span>
              </div>
              {reinforcementTasks.tasks.map((task: ReinforcementTask, idx: number) => {
                const taskConfig = taskTypeConfig[task.task_type] || taskTypeConfig.quick_review;
                return (
                  <Card key={idx} className="glass">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-lg bg-primary/10 text-primary">
                          {taskConfig.icon}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium">{taskConfig.label}</span>
                            <Badge variant="outline" className="text-xs">
                              ~{task.estimated_time_minutes} min
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">
                            {task.reason}
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {task.concept_names.slice(0, 4).map((name, i) => (
                              <Badge key={i} variant="secondary" className="text-xs">
                                {name}
                              </Badge>
                            ))}
                            {task.concept_names.length > 4 && (
                              <Badge variant="secondary" className="text-xs">
                                +{task.concept_names.length - 4} more
                              </Badge>
                            )}
                          </div>
                        </div>
                        <Button size="sm" variant="outline">
                          Start
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </>
          )}
        </div>
      )}

      {/* Session Tab */}
      {activeTab === "session" && studySession && (
        <div className="space-y-4">
          <Card className="glass border-primary/20">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">
                    {studySession.session_type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} Session
                  </CardTitle>
                  <CardDescription>
                    {studySession.total_tasks} tasks · {studySession.total_concepts} concepts · ~{studySession.estimated_duration_minutes} min
                  </CardDescription>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary">
                    {studySession.efficiency_score}
                  </p>
                  <p className="text-xs text-muted-foreground">Efficiency Score</p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {studySession.tasks.map((task: ReinforcementTask, idx: number) => {
                  const taskConfig = taskTypeConfig[task.task_type] || taskTypeConfig.quick_review;
                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-3 p-3 rounded-lg border border-border/50 bg-background/50"
                    >
                      <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-medium">
                        {idx + 1}
                      </div>
                      <div className="p-1.5 rounded bg-primary/10 text-primary">
                        {taskConfig.icon}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium">{taskConfig.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {task.concept_names.slice(0, 3).join(", ")}
                          {task.concept_names.length > 3 && ` +${task.concept_names.length - 3}`}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {task.estimated_time_minutes}m
                      </Badge>
                    </div>
                  );
                })}
              </div>
              <Button className="w-full mt-4" size="lg">
                <PlayCircle className="w-5 h-5 mr-2" />
                Begin Study Session
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
