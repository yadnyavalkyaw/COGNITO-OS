"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Brain,
  Network,
  Zap,
  BookOpen,
  BarChart3,
  ChevronRight,
  Sparkles,
  Shield,
  TrendingUp,
  ArrowRight,
  Target,
  Layers,
  Eye,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* ─── Animated Counter ──────────────────────────────────────── */
function AnimatedNumber({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let start = 0;
    const duration = 2000;
    const step = target / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= target) {
        setValue(target);
        clearInterval(timer);
      } else {
        setValue(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [target]);
  return (
    <span>
      {value.toLocaleString()}
      {suffix}
    </span>
  );
}

/* ─── Feature Card ──────────────────────────────────────────── */
function FeatureCard({
  icon: Icon,
  title,
  description,
  color,
}: {
  icon: any;
  title: string;
  description: string;
  color: string;
}) {
  return (
    <div className="group relative glass rounded-2xl p-6 hover:bg-white/[0.08] transition-all duration-300 hover:-translate-y-1">
      <div
        className={cn(
          "w-12 h-12 rounded-xl flex items-center justify-center mb-4",
          color
        )}
      >
        <Icon className="w-6 h-6 text-white" />
      </div>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <p className="text-muted-foreground text-sm leading-relaxed">
        {description}
      </p>
    </div>
  );
}

/* ─── Step Card ─────────────────────────────────────────────── */
function StepCard({
  step,
  title,
  description,
}: {
  step: number;
  title: string;
  description: string;
}) {
  return (
    <div className="relative flex gap-4">
      <div className="flex flex-col items-center">
        <div className="w-10 h-10 rounded-full cognito-gradient flex items-center justify-center text-white font-bold text-sm shrink-0">
          {step}
        </div>
        {step < 4 && <div className="w-px flex-1 bg-gradient-to-b from-cognito-primary/50 to-transparent mt-2" />}
      </div>
      <div className="pb-10">
        <h4 className="font-semibold text-base mb-1">{title}</h4>
        <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

/* ─── Main Landing ──────────────────────────────────────────── */
export function LandingPage() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      {/* ─── Navbar ─────────────────────────────────────────── */}
      <nav
        className={cn(
          "fixed top-0 inset-x-0 z-50 transition-all duration-300",
          scrolled
            ? "bg-background/80 backdrop-blur-xl border-b border-border"
            : "bg-transparent"
        )}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl cognito-gradient flex items-center justify-center">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg text-gradient">COGNITO OS</span>
          </Link>

          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-foreground transition-colors">
              Pricing
            </a>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/auth">
              <Button variant="ghost" size="sm">
                Log In
              </Button>
            </Link>
            <Link href="/auth?mode=signup">
              <Button variant="cognito" size="sm">
                Get Started
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── Hero ───────────────────────────────────────────── */}
      <section className="relative pt-32 pb-20 px-6">
        {/* Background Glow */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[600px] rounded-full bg-cognito-primary/10 blur-[120px]" />
          <div className="absolute top-1/3 left-1/3 w-[400px] h-[400px] rounded-full bg-cognito-accent/8 blur-[100px]" />
        </div>

        <div className="relative max-w-5xl mx-auto text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass text-xs text-muted-foreground mb-8">
            <Sparkles className="w-3.5 h-3.5 text-cognito-accent" />
            AI-Powered Knowledge Intelligence
          </div>

          {/* Main Headline */}
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight leading-[1.1] mb-6">
            Measure Your{" "}
            <span className="text-gradient">Mind.</span>
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-4 leading-relaxed">
            COGNITO OS is an AI-powered knowledge operating system that
            extracts concepts from anything you read, builds a living knowledge
            graph, and uses neuroscience-backed spaced repetition to make sure
            you never forget.
          </p>

          <p className="text-sm text-muted-foreground/70 max-w-xl mx-auto mb-10">
            Upload PDFs, paste text, link YouTube videos — the AI does the rest.
            Track your mastery with precision. Learn smarter, not harder.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <Link href="/auth?mode=signup">
              <Button variant="cognito" size="lg" className="text-base px-8 py-6 rounded-xl">
                <Zap className="w-5 h-5 mr-2" />
                Start Building Your Knowledge Graph
              </Button>
            </Link>
            <a href="#features">
              <Button variant="outline" size="lg" className="text-base px-8 py-6 rounded-xl">
                See How It Works
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </a>
          </div>

          {/* Hero Stats */}
          <div className="grid grid-cols-3 gap-6 max-w-lg mx-auto">
            {[
              { value: 10000, suffix: "+", label: "Concepts Mapped" },
              { value: 98, suffix: "%", label: "Retention Accuracy" },
              { value: 50, suffix: "+", label: "Knowledge Sources" },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-2xl md:text-3xl font-bold text-gradient">
                  <AnimatedNumber target={stat.value} suffix={stat.suffix} />
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Floating Preview */}
        <div className="relative max-w-4xl mx-auto mt-20">
          <div className="glass-strong rounded-2xl p-1 shadow-2xl shadow-cognito-primary/10">
            <div className="bg-cognito-dark rounded-xl overflow-hidden">
              {/* Mock Dashboard Header */}
              <div className="bg-card/80 border-b border-border px-6 py-3 flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-cognito-danger/60" />
                <div className="w-3 h-3 rounded-full bg-cognito-warning/60" />
                <div className="w-3 h-3 rounded-full bg-cognito-success/60" />
                <span className="text-xs text-muted-foreground ml-4">
                  COGNITO OS — Cognitive Dashboard
                </span>
              </div>
              {/* Mock Dashboard Body */}
              <div className="p-6 grid grid-cols-4 gap-4">
                {[
                  { label: "Knowledge Score", val: "87.4/100", color: "text-cognito-primary" },
                  { label: "Total Concepts", val: "342", color: "text-cognito-accent" },
                  { label: "Mastered", val: "218", color: "text-cognito-success" },
                  { label: "At Risk", val: "12", color: "text-cognito-danger" },
                ].map((card) => (
                  <div key={card.label} className="glass rounded-lg p-4">
                    <p className="text-[10px] text-muted-foreground">{card.label}</p>
                    <p className={cn("text-xl font-bold mt-1", card.color)}>{card.val}</p>
                  </div>
                ))}
              </div>
              {/* Mock Graph Preview */}
              <div className="px-6 pb-6">
                <div className="glass rounded-lg p-4 h-48 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 opacity-20">
                    {/* Simulated graph lines */}
                    <svg width="100%" height="100%" className="text-cognito-primary">
                      <line x1="20%" y1="30%" x2="50%" y2="50%" stroke="currentColor" strokeWidth="1" opacity="0.5" />
                      <line x1="50%" y1="50%" x2="80%" y2="25%" stroke="currentColor" strokeWidth="1" opacity="0.5" />
                      <line x1="50%" y1="50%" x2="35%" y2="75%" stroke="currentColor" strokeWidth="1" opacity="0.5" />
                      <line x1="50%" y1="50%" x2="70%" y2="70%" stroke="currentColor" strokeWidth="1" opacity="0.5" />
                      <line x1="20%" y1="30%" x2="35%" y2="75%" stroke="currentColor" strokeWidth="1" opacity="0.3" />
                      <circle cx="20%" cy="30%" r="8" fill="#6C5CE7" opacity="0.8" />
                      <circle cx="50%" cy="50%" r="12" fill="#00CEC9" opacity="0.8" />
                      <circle cx="80%" cy="25%" r="6" fill="#A29BFE" opacity="0.8" />
                      <circle cx="35%" cy="75%" r="7" fill="#FDCB6E" opacity="0.8" />
                      <circle cx="70%" cy="70%" r="9" fill="#00B894" opacity="0.8" />
                    </svg>
                  </div>
                  <div className="relative text-center">
                    <Network className="w-8 h-8 text-cognito-primary mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">Interactive Knowledge Graph</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Features ───────────────────────────────────────── */}
      <section id="features" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Everything Your Brain Needs,{" "}
              <span className="text-gradient">Automated.</span>
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              From ingesting raw content to measuring precise memory retention —
              COGNITO OS handles the entire knowledge lifecycle.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={Layers}
              title="Multi-Source Ingestion"
              description="Upload PDFs, paste text, link YouTube videos, or scrape web articles. The AI preprocessing pipeline cleans and chunks everything automatically."
              color="bg-cognito-primary"
            />
            <FeatureCard
              icon={Brain}
              title="AI Concept Extraction"
              description="GPT-4 and spaCy work together to extract key concepts, definitions, relationships, and categories from any content you provide."
              color="bg-cognito-secondary"
            />
            <FeatureCard
              icon={Network}
              title="Living Knowledge Graph"
              description="Every concept connects to others in an interactive, visual knowledge graph. See how ideas relate and discover hidden connections."
              color="bg-cognito-accent"
            />
            <FeatureCard
              icon={TrendingUp}
              title="Forgetting Curve Engine"
              description="Based on Ebbinghaus research, the system tracks exactly when you'll forget each concept and schedules optimal review times."
              color="bg-cognito-success"
            />
            <FeatureCard
              icon={Target}
              title="Adaptive Quizzes"
              description="AI-generated questions target your weakest concepts. Each answer updates your confidence scores and adjusts future review schedules."
              color="bg-cognito-warning"
            />
            <FeatureCard
              icon={Shield}
              title="Weak Node Detection"
              description="Automatically identifies concepts at risk of being forgotten, isolated knowledge islands, and rapidly decaying memories."
              color="bg-cognito-danger"
            />
          </div>
        </div>
      </section>

      {/* ─── How It Works ───────────────────────────────────── */}
      <section id="how-it-works" className="py-24 px-6 relative">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute bottom-0 right-0 w-[600px] h-[600px] rounded-full bg-cognito-accent/5 blur-[120px]" />
        </div>

        <div className="relative max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              How <span className="text-gradient">COGNITO OS</span> Works
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Four simple steps from raw content to lasting knowledge.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16">
            <div>
              <StepCard
                step={1}
                title="Ingest Any Content"
                description="Drag & drop a PDF, paste text, or link a YouTube video. The preprocessing pipeline cleans, chunks, and normalizes everything for the AI."
              />
              <StepCard
                step={2}
                title="AI Extracts Concepts"
                description="GPT-4 identifies key concepts, definitions, and relationships. spaCy validates entities. Everything is stored in a Neo4j knowledge graph."
              />
            </div>
            <div>
              <StepCard
                step={3}
                title="Track Your Memory"
                description="The Ebbinghaus forgetting curve engine calculates exactly when you'll forget each concept. A composite confidence model scores your mastery."
              />
              <StepCard
                step={4}
                title="Reinforce & Master"
                description="Take adaptive quizzes that target your weakest areas. Every answer updates your scores. Weak nodes are detected and reinforced automatically."
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─── Pricing / CTA ──────────────────────────────────── */}
      <section id="pricing" className="py-24 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to <span className="text-gradient">Measure Your Mind?</span>
          </h2>
          <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
            Start building your personal knowledge graph today. Free to use
            during beta — all features unlocked.
          </p>

          <div className="glass-strong rounded-2xl p-8 max-w-md mx-auto mb-8">
            <p className="text-xs text-cognito-accent uppercase tracking-wider font-medium mb-2">
              Beta Access
            </p>
            <p className="text-4xl font-bold mb-1">Free</p>
            <p className="text-sm text-muted-foreground mb-6">
              Full access during beta period
            </p>
            <ul className="text-sm text-left space-y-3 mb-8">
              {[
                "Unlimited content ingestion",
                "AI concept extraction (GPT-4)",
                "Interactive knowledge graph",
                "Adaptive quiz engine",
                "Forgetting curve tracking",
                "Weak node detection & reinforcement",
                "Full analytics dashboard",
              ].map((feat) => (
                <li key={feat} className="flex items-center gap-3">
                  <Check className="w-4 h-4 text-cognito-success shrink-0" />
                  <span className="text-muted-foreground">{feat}</span>
                </li>
              ))}
            </ul>
            <Link href="/auth?mode=signup" className="block">
              <Button variant="cognito" size="lg" className="w-full text-base py-6 rounded-xl">
                <Zap className="w-5 h-5 mr-2" />
                Start Building Your Knowledge Graph
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ─── Footer ─────────────────────────────────────────── */}
      <footer className="border-t border-border py-12 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg cognito-gradient flex items-center justify-center">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="font-semibold text-gradient">COGNITO OS</span>
          </div>
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} COGNITO OS. Built for learners who build.
          </p>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#" className="hover:text-foreground transition-colors">
              Privacy
            </a>
            <a href="#" className="hover:text-foreground transition-colors">
              Terms
            </a>
            <a href="#" className="hover:text-foreground transition-colors">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
