"use client";

import { useState } from "react";
import {
  BookOpen,
  Brain,
  Zap,
  Target,
  Shuffle,
  Clock,
  Loader2,
  CheckCircle2,
  XCircle,
  Trophy,
  ArrowRight,
  RotateCcw,
  Sparkles,
  TrendingUp,
  ChevronRight,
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
import { Input } from "@/components/ui/input";
import { useCognitoStore } from "@/stores/cognito-store";
import { cn } from "@/lib/utils";
import Link from "next/link";
import type { QuizQuestion, QuizAnswer } from "@/types";

type Phase = "setup" | "active" | "feedback" | "results";

/* ─── Confidence Dot ────────────────────────────────────────── */
function ConfidenceDot({ value, size = "md" }: { value: number; size?: "sm" | "md" }) {
  const s = size === "sm" ? "w-2.5 h-2.5" : "w-3.5 h-3.5";
  const color =
    value > 0.7 ? "bg-cognito-success" : value > 0.4 ? "bg-cognito-warning" : "bg-cognito-danger";
  return (
    <div
      className={cn(s, "rounded-full", color)}
      title={`Confidence: ${(value * 100).toFixed(0)}%`}
    />
  );
}

export function QuizPageView() {
  const {
    currentQuiz,
    quizResult,
    quizLoading,
    generateQuiz,
    submitQuiz,
    clearQuiz,
  } = useCognitoStore();

  const [phase, setPhase] = useState<Phase>("setup");
  const [questionCount, setQuestionCount] = useState(5);
  const [mode, setMode] = useState("adaptive");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [questionStart, setQuestionStart] = useState(Date.now());
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [confidenceAnim, setConfidenceAnim] = useState(0);

  const handleStartQuiz = async () => {
    try {
      await generateQuiz(questionCount, mode);
      setPhase("active");
      setCurrentIndex(0);
      setAnswers([]);
      setQuestionStart(Date.now());
      setLastCorrect(null);
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleAnswer = () => {
    if (!currentQuiz || !selectedAnswer.trim()) return;

    const question = currentQuiz.questions[currentIndex];
    const timeTaken = (Date.now() - questionStart) / 1000;

    const answer: QuizAnswer = {
      question_id: question.id,
      concept_id: question.concept_id,
      user_answer: selectedAnswer,
      time_taken_seconds: timeTaken,
    };

    const newAnswers = [...answers, answer];
    setAnswers(newAnswers);

    // Simulate confidence feedback animation
    const isCorrect = selectedAnswer.toLowerCase().trim() ===
      (question.options?.[0]?.toLowerCase().trim() || "");
    // We don't know the actual answer, so show neutral feedback
    // The real correctness comes from the backend
    setConfidenceAnim(isCorrect ? 1 : -1);

    if (currentIndex + 1 < currentQuiz.questions.length) {
      // Brief feedback then next question
      setTimeout(() => {
        setCurrentIndex(currentIndex + 1);
        setQuestionStart(Date.now());
        setSelectedAnswer("");
        setConfidenceAnim(0);
      }, 300);
    } else {
      // Submit quiz
      handleSubmit(newAnswers);
    }
  };

  const handleSubmit = async (finalAnswers: QuizAnswer[]) => {
    if (!currentQuiz) return;
    try {
      await submitQuiz(currentQuiz.session_id, finalAnswers);
      setPhase("results");
    } catch (err) {
      console.error(err);
    }
  };

  const handleReset = () => {
    clearQuiz();
    setPhase("setup");
    setCurrentIndex(0);
    setAnswers([]);
    setSelectedAnswer("");
    setLastCorrect(null);
    setConfidenceAnim(0);
  };

  /* ═══════════════════════════════════════════════════════════
     SETUP PHASE
     ═══════════════════════════════════════════════════════════ */
  if (phase === "setup") {
    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-bold text-gradient">Adaptive Quiz</h1>
          <p className="text-muted-foreground mt-1">
            AI-generated questions that target your weakest concepts. Each answer
            updates your confidence scores.
          </p>
        </div>

        {/* Mode Selection */}
        <div className="grid grid-cols-3 gap-4">
          {[
            {
              id: "adaptive",
              icon: Brain,
              title: "Adaptive",
              desc: "AI targets concepts near forgetting threshold",
              color: "cognito-primary",
            },
            {
              id: "due",
              icon: Clock,
              title: "Due Review",
              desc: "Only concepts past their scheduled review date",
              color: "cognito-warning",
            },
            {
              id: "random",
              icon: Shuffle,
              title: "Random",
              desc: "Random selection from all learned concepts",
              color: "cognito-accent",
            },
          ].map((m) => (
            <Card
              key={m.id}
              className={cn(
                "glass cursor-pointer transition-all duration-200 hover:scale-[1.02]",
                mode === m.id
                  ? `border-${m.color}/50 glow-primary bg-white/[0.05]`
                  : "hover:bg-white/[0.03]"
              )}
              onClick={() => setMode(m.id)}
            >
              <CardContent className="p-4 text-center">
                <div
                  className={cn(
                    "w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center",
                    mode === m.id ? `bg-${m.color}/20` : "bg-muted/50"
                  )}
                >
                  <m.icon
                    className={cn(
                      "w-6 h-6",
                      mode === m.id ? `text-${m.color}` : "text-muted-foreground"
                    )}
                  />
                </div>
                <h3 className="font-medium text-sm">{m.title}</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  {m.desc}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Question Count */}
        <Card className="glass">
          <CardContent className="p-6">
            <label className="text-sm font-medium mb-4 block">
              Number of Questions
            </label>
            <div className="flex gap-3">
              {[3, 5, 10, 15].map((n) => (
                <Button
                  key={n}
                  variant={questionCount === n ? "cognito" : "outline"}
                  size="lg"
                  className={cn(
                    "flex-1 text-lg font-medium",
                    questionCount === n && "glow-primary"
                  )}
                  onClick={() => setQuestionCount(n)}
                >
                  {n}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Start Button */}
        <Button
          variant="cognito"
          size="lg"
          className="w-full py-7 text-lg"
          onClick={handleStartQuiz}
          disabled={quizLoading}
        >
          {quizLoading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              Generating Questions...
            </>
          ) : (
            <>
              <Zap className="w-5 h-5 mr-2" />
              Start Quiz
            </>
          )}
        </Button>
      </div>
    );
  }

  /* ═══════════════════════════════════════════════════════════
     ACTIVE QUIZ — ONE QUESTION PER SCREEN
     ═══════════════════════════════════════════════════════════ */
  if (phase === "active" && currentQuiz) {
    const question = currentQuiz.questions[currentIndex];
    const progress = ((currentIndex + 1) / currentQuiz.total_questions) * 100;
    const answeredCount = currentIndex;

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        {/* ─── Top Bar: Progress ──────────────────────────── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">
                Question{" "}
                <span className="text-foreground font-bold">
                  {currentIndex + 1}
                </span>{" "}
                of {currentQuiz.total_questions}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                {question.concept_name}
              </Badge>
              <Badge variant="accent" className="text-xs">
                {question.question_type.replace("_", " ")}
              </Badge>
            </div>
          </div>
          <Progress
            value={progress}
            className="h-2.5"
            indicatorClassName="cognito-gradient transition-all duration-500"
          />
          {/* Question dots */}
          <div className="flex gap-1.5 justify-center">
            {currentQuiz.questions.map((_, i) => (
              <div
                key={i}
                className={cn(
                  "w-2 h-2 rounded-full transition-all",
                  i < currentIndex
                    ? "bg-cognito-success"
                    : i === currentIndex
                    ? "bg-cognito-primary scale-125"
                    : "bg-muted"
                )}
              />
            ))}
          </div>
        </div>

        {/* ─── Question Card ──────────────────────────────── */}
        <Card className="glass">
          <CardContent className="p-8">
            {/* Difficulty indicator */}
            <div className="flex items-center gap-3 mb-6">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((level) => (
                  <div
                    key={level}
                    className={cn(
                      "w-1.5 h-4 rounded-full",
                      level <= Math.ceil(question.difficulty * 5)
                        ? "bg-cognito-primary"
                        : "bg-muted"
                    )}
                  />
                ))}
              </div>
              <span className="text-xs text-muted-foreground">
                Difficulty: {(question.difficulty * 100).toFixed(0)}%
              </span>
            </div>

            {/* Question text */}
            <h2 className="text-xl font-semibold leading-relaxed mb-8">
              {question.question}
            </h2>

            {/* ── Multiple Choice ─────────────────────────── */}
            {question.question_type === "multiple_choice" &&
              question.options.length > 0 && (
                <div className="space-y-3">
                  {question.options.map((option, i) => {
                    const letters = ["A", "B", "C", "D", "E", "F"];
                    const isSelected = selectedAnswer === option;

                    return (
                      <button
                        key={i}
                        className={cn(
                          "w-full text-left p-4 rounded-xl border-2 transition-all duration-200 flex items-center gap-4",
                          isSelected
                            ? "border-cognito-primary bg-cognito-primary/10 glow-primary"
                            : "border-border/50 hover:border-muted-foreground/50 hover:bg-white/[0.03]"
                        )}
                        onClick={() => setSelectedAnswer(option)}
                      >
                        <div
                          className={cn(
                            "w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 transition-colors",
                            isSelected
                              ? "bg-cognito-primary text-white"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {letters[i]}
                        </div>
                        <span className="text-sm">{option}</span>
                      </button>
                    );
                  })}
                </div>
              )}

            {/* ── True / False ────────────────────────────── */}
            {question.question_type === "true_false" && (
              <div className="grid grid-cols-2 gap-4">
                {["True", "False"].map((opt) => (
                  <button
                    key={opt}
                    className={cn(
                      "p-6 rounded-xl border-2 text-center transition-all duration-200",
                      selectedAnswer === opt
                        ? "border-cognito-primary bg-cognito-primary/10 glow-primary"
                        : "border-border/50 hover:border-muted-foreground/50 hover:bg-white/[0.03]"
                    )}
                    onClick={() => setSelectedAnswer(opt)}
                  >
                    <span className="text-lg font-semibold">{opt}</span>
                  </button>
                ))}
              </div>
            )}

            {/* ── Short Answer / Fill Blank ────────────────── */}
            {(question.question_type === "short_answer" ||
              question.question_type === "fill_blank") && (
              <div>
                <Input
                  placeholder="Type your answer..."
                  value={selectedAnswer}
                  onChange={(e) => setSelectedAnswer(e.target.value)}
                  className="text-base py-6 bg-muted/30 border-border/50"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && selectedAnswer.trim()) {
                      handleAnswer();
                    }
                  }}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* ─── Submit Button ──────────────────────────────── */}
        <Button
          variant="cognito"
          size="lg"
          className="w-full py-6 text-base"
          disabled={!selectedAnswer.trim()}
          onClick={handleAnswer}
        >
          {currentIndex + 1 < currentQuiz.total_questions ? (
            <>
              Next Question
              <ArrowRight className="w-5 h-5 ml-2" />
            </>
          ) : (
            <>
              Submit Quiz
              <CheckCircle2 className="w-5 h-5 ml-2" />
            </>
          )}
        </Button>

        {/* Keyboard hint */}
        <p className="text-xs text-muted-foreground text-center">
          Press <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Enter</kbd> to submit
        </p>
      </div>
    );
  }

  /* ═══════════════════════════════════════════════════════════
     RESULTS PHASE
     ═══════════════════════════════════════════════════════════ */
  if (phase === "results" && quizResult) {
    const scoreColor =
      quizResult.score >= 80
        ? "text-cognito-success"
        : quizResult.score >= 50
        ? "text-cognito-warning"
        : "text-cognito-danger";

    const scoreBg =
      quizResult.score >= 80
        ? "bg-cognito-success/10"
        : quizResult.score >= 50
        ? "bg-cognito-warning/10"
        : "bg-cognito-danger/10";

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        {/* ─── Score Hero Card ────────────────────────────── */}
        <Card className="glass overflow-hidden">
          <div className={cn("p-12 text-center", scoreBg)}>
            <Trophy className={cn("w-16 h-16 mx-auto mb-4", scoreColor)} />
            <h1 className={cn("text-7xl font-bold tracking-tight", scoreColor)}>
              {quizResult.score.toFixed(0)}%
            </h1>
            <p className="text-muted-foreground mt-2 text-lg">
              {quizResult.correct_answers} of {quizResult.total_questions}{" "}
              correct
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Completed in{" "}
              {quizResult.time_taken_seconds > 60
                ? `${(quizResult.time_taken_seconds / 60).toFixed(1)} minutes`
                : `${quizResult.time_taken_seconds.toFixed(0)} seconds`}
            </p>
          </div>
        </Card>

        {/* ─── Confidence Updates Per Concept ────────────── */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-cognito-accent" />
              Confidence Updates
            </CardTitle>
            <CardDescription>
              Memory metrics updated based on your performance
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {quizResult.concept_updates.map((update, i) => (
              <div
                key={i}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border transition-all",
                  update.was_correct
                    ? "border-cognito-success/20 bg-cognito-success/5"
                    : "border-cognito-danger/20 bg-cognito-danger/5"
                )}
              >
                <div
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                    update.was_correct
                      ? "bg-cognito-success/10"
                      : "bg-cognito-danger/10"
                  )}
                >
                  {update.was_correct ? (
                    <CheckCircle2 className="w-5 h-5 text-cognito-success" />
                  ) : (
                    <XCircle className="w-5 h-5 text-cognito-danger" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{update.concept_name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {update.feedback}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-muted-foreground">Next review</p>
                  <p className="text-sm font-medium">
                    {update.next_review_hours > 24
                      ? `${(update.next_review_hours / 24).toFixed(1)}d`
                      : `${update.next_review_hours.toFixed(0)}h`}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* ─── Recommendations ────────────────────────────── */}
        {quizResult.recommendations.length > 0 && (
          <Card className="glass">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cognito-accent" />
                AI Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {quizResult.recommendations.map((rec, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-3 text-sm text-muted-foreground p-3 rounded-lg bg-muted/20"
                  >
                    <Target className="w-4 h-4 mt-0.5 text-cognito-accent shrink-0" />
                    <span className="leading-relaxed">{rec}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* ─── Actions ────────────────────────────────────── */}
        <div className="flex gap-3">
          <Button
            variant="cognito"
            size="lg"
            className="flex-1 py-6"
            onClick={handleReset}
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            New Quiz
          </Button>
          <Link href="/analytics" className="flex-1">
            <Button variant="outline" size="lg" className="w-full py-6">
              <TrendingUp className="w-4 h-4 mr-2" />
              View Analytics
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return null;
}
