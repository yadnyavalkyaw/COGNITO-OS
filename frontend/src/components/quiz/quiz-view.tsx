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
import type { QuizQuestion, QuizAnswer } from "@/types";

type Phase = "setup" | "active" | "results";

export function QuizView() {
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

  const handleStartQuiz = async () => {
    try {
      await generateQuiz(questionCount, mode);
      setPhase("active");
      setCurrentIndex(0);
      setAnswers([]);
      setQuestionStart(Date.now());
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
    setSelectedAnswer("");

    if (currentIndex + 1 < currentQuiz.questions.length) {
      setCurrentIndex(currentIndex + 1);
      setQuestionStart(Date.now());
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
  };

  // ─── Setup Phase ──────────────────────────────────────────
  if (phase === "setup") {
    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-bold text-gradient">
            Adaptive Quiz
          </h1>
          <p className="text-muted-foreground mt-1">
            Reinforce your knowledge with AI-generated questions based on your
            forgetting curve
          </p>
        </div>

        {/* Mode Selection */}
        <div className="grid grid-cols-3 gap-4">
          {[
            {
              id: "adaptive",
              icon: Brain,
              title: "Adaptive",
              desc: "AI selects concepts near forgetting threshold",
              color: "cognito-primary",
            },
            {
              id: "due",
              icon: Clock,
              title: "Due Review",
              desc: "Only concepts past their review date",
              color: "cognito-warning",
            },
            {
              id: "random",
              icon: Shuffle,
              title: "Random",
              desc: "Random selection from all concepts",
              color: "cognito-accent",
            },
          ].map((m) => (
            <Card
              key={m.id}
              className={`glass cursor-pointer transition-all hover:scale-[1.02] ${
                mode === m.id ? `border-${m.color}/50 glow-primary` : ""
              }`}
              onClick={() => setMode(m.id)}
            >
              <CardContent className="p-4 text-center">
                <m.icon
                  className={`w-8 h-8 mx-auto mb-2 text-${m.color}`}
                />
                <h3 className="font-medium text-sm">{m.title}</h3>
                <p className="text-xs text-muted-foreground mt-1">{m.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Question Count */}
        <Card className="glass">
          <CardContent className="p-6">
            <label className="text-sm font-medium mb-3 block">
              Number of Questions
            </label>
            <div className="flex gap-2">
              {[3, 5, 10, 15].map((n) => (
                <Button
                  key={n}
                  variant={questionCount === n ? "cognito" : "outline"}
                  size="sm"
                  onClick={() => setQuestionCount(n)}
                >
                  {n}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Start */}
        <Button
          variant="cognito"
          size="lg"
          className="w-full"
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

  // ─── Active Quiz Phase ────────────────────────────────────
  if (phase === "active" && currentQuiz) {
    const question = currentQuiz.questions[currentIndex];
    const progress =
      ((currentIndex + 1) / currentQuiz.total_questions) * 100;

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              Question {currentIndex + 1} of {currentQuiz.total_questions}
            </span>
            <Badge variant="outline">{question.concept_name}</Badge>
          </div>
          <Progress
            value={progress}
            className="h-2"
            indicatorClassName="cognito-gradient"
          />
        </div>

        {/* Question Card */}
        <Card className="glass">
          <CardHeader>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="accent">{question.question_type.replace("_", " ")}</Badge>
              <Badge variant="outline">
                {(question.difficulty * 100).toFixed(0)}% difficulty
              </Badge>
            </div>
            <CardTitle className="text-xl leading-relaxed">
              {question.question}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Multiple Choice */}
            {question.question_type === "multiple_choice" &&
              question.options.length > 0 && (
                <div className="space-y-2">
                  {question.options.map((option, i) => (
                    <button
                      key={i}
                      className={`w-full text-left p-4 rounded-lg border transition-all ${
                        selectedAnswer === option
                          ? "border-cognito-primary bg-cognito-primary/10 glow-primary"
                          : "border-border hover:border-muted-foreground hover:bg-muted/30"
                      }`}
                      onClick={() => setSelectedAnswer(option)}
                    >
                      <span className="text-sm">{option}</span>
                    </button>
                  ))}
                </div>
              )}

            {/* True/False */}
            {question.question_type === "true_false" && (
              <div className="grid grid-cols-2 gap-3">
                {["True", "False"].map((opt) => (
                  <button
                    key={opt}
                    className={`p-4 rounded-lg border text-center transition-all ${
                      selectedAnswer === opt
                        ? "border-cognito-primary bg-cognito-primary/10 glow-primary"
                        : "border-border hover:border-muted-foreground hover:bg-muted/30"
                    }`}
                    onClick={() => setSelectedAnswer(opt)}
                  >
                    <span className="font-medium">{opt}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Short Answer / Fill Blank */}
            {(question.question_type === "short_answer" ||
              question.question_type === "fill_blank") && (
              <Input
                placeholder="Type your answer..."
                value={selectedAnswer}
                onChange={(e) => setSelectedAnswer(e.target.value)}
                className="text-base"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && selectedAnswer.trim()) {
                    handleAnswer();
                  }
                }}
              />
            )}

            {/* Submit Answer */}
            <Button
              variant="cognito"
              className="w-full"
              disabled={!selectedAnswer.trim()}
              onClick={handleAnswer}
            >
              {currentIndex + 1 < currentQuiz.total_questions ? (
                <>
                  Next Question
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              ) : (
                <>
                  Submit Quiz
                  <CheckCircle2 className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Results Phase ────────────────────────────────────────
  if (phase === "results" && quizResult) {
    const scoreColor =
      quizResult.score >= 80
        ? "text-cognito-success"
        : quizResult.score >= 50
        ? "text-cognito-warning"
        : "text-cognito-danger";

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        {/* Score Card */}
        <Card className="glass text-center">
          <CardContent className="py-12">
            <Trophy className={`w-16 h-16 mx-auto mb-4 ${scoreColor}`} />
            <h1 className={`text-6xl font-bold ${scoreColor}`}>
              {quizResult.score.toFixed(0)}%
            </h1>
            <p className="text-muted-foreground mt-2">
              {quizResult.correct_answers} of {quizResult.total_questions}{" "}
              correct
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Completed in{" "}
              {quizResult.time_taken_seconds > 60
                ? `${(quizResult.time_taken_seconds / 60).toFixed(1)} min`
                : `${quizResult.time_taken_seconds.toFixed(0)}s`}
            </p>
          </CardContent>
        </Card>

        {/* Concept Updates */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-lg">Concept Updates</CardTitle>
            <CardDescription>
              Memory metrics updated based on your performance
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {quizResult.concept_updates.map((update, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
              >
                <div className="flex items-center gap-3">
                  {update.was_correct ? (
                    <CheckCircle2 className="w-5 h-5 text-cognito-success" />
                  ) : (
                    <XCircle className="w-5 h-5 text-cognito-danger" />
                  )}
                  <div>
                    <p className="text-sm font-medium">
                      {update.concept_name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {update.feedback}
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <p className="text-muted-foreground">
                    Next review in{" "}
                    {update.next_review_hours > 24
                      ? `${(update.next_review_hours / 24).toFixed(1)}d`
                      : `${update.next_review_hours.toFixed(0)}h`}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recommendations */}
        {quizResult.recommendations.length > 0 && (
          <Card className="glass">
            <CardHeader>
              <CardTitle className="text-lg">Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {quizResult.recommendations.map((rec, i) => (
                  <li
                    key={i}
                    className="text-sm text-muted-foreground flex items-start gap-2"
                  >
                    <Target className="w-4 h-4 mt-0.5 text-cognito-accent shrink-0" />
                    {rec}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Button variant="cognito" className="flex-1" onClick={handleReset}>
            <Zap className="w-4 h-4 mr-2" />
            New Quiz
          </Button>
          <Button variant="outline" className="flex-1" onClick={handleReset}>
            Back to Setup
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
