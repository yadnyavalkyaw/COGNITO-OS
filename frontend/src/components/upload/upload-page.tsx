"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  FileText,
  Upload,
  Sparkles,
  CheckCircle2,
  Loader2,
  Youtube,
  FileUp,
  Globe,
  AlertTriangle,
  Brain,
  Network,
  ArrowRight,
  X,
  File,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { useCognitoStore } from "@/stores/cognito-store";
import { cn } from "@/lib/utils";
import Link from "next/link";

/* ─── Processing Pipeline Steps ─────────────────────────────── */
const PIPELINE_STEPS = [
  { label: "Extracting raw text", icon: FileText },
  { label: "Preprocessing & cleaning", icon: Sparkles },
  { label: "AI concept extraction", icon: Brain },
  { label: "Building graph connections", icon: Network },
  { label: "Initializing forgetting curves", icon: Sparkles },
];

/* ─── Pipeline Progress Component ───────────────────────────── */
function ProcessingPipeline({ isActive }: { isActive: boolean }) {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setCurrentStep(0);
      return;
    }

    const interval = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev < PIPELINE_STEPS.length - 1) return prev + 1;
        return prev;
      });
    }, 2500);

    return () => clearInterval(interval);
  }, [isActive]);

  if (!isActive) return null;

  const progress = ((currentStep + 1) / PIPELINE_STEPS.length) * 100;

  return (
    <Card className="glass border-cognito-primary/30 glow-primary">
      <CardContent className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg cognito-gradient flex items-center justify-center animate-pulse-glow">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold">AI Processing Pipeline</h3>
            <p className="text-xs text-muted-foreground">
              Step {currentStep + 1} of {PIPELINE_STEPS.length}
            </p>
          </div>
        </div>

        <Progress
          value={progress}
          className="h-2 mb-5"
          indicatorClassName="cognito-gradient transition-all duration-500"
        />

        <div className="space-y-2.5">
          {PIPELINE_STEPS.map((step, i) => {
            const StepIcon = step.icon;
            const isComplete = i < currentStep;
            const isCurrent = i === currentStep;
            const isPending = i > currentStep;

            return (
              <div
                key={i}
                className={cn(
                  "flex items-center gap-3 p-2.5 rounded-lg transition-all duration-300",
                  isCurrent && "bg-cognito-primary/10 border border-cognito-primary/20",
                  isComplete && "opacity-60",
                  isPending && "opacity-30"
                )}
              >
                {isComplete ? (
                  <CheckCircle2 className="w-4 h-4 text-cognito-success shrink-0" />
                ) : isCurrent ? (
                  <Loader2 className="w-4 h-4 text-cognito-primary animate-spin shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-border shrink-0" />
                )}
                <span
                  className={cn(
                    "text-sm",
                    isCurrent && "text-foreground font-medium",
                    isComplete && "text-muted-foreground line-through",
                    isPending && "text-muted-foreground"
                  )}
                >
                  {step.label}
                  {isCurrent && (
                    <span className="text-cognito-primary ml-1">...</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Drop Zone ─────────────────────────────────────────────── */
function DropZone({
  file,
  onFile,
  onClear,
  inputRef,
}: {
  file: File | null;
  onFile: (f: File) => void;
  onClear: () => void;
  inputRef: React.RefObject<HTMLInputElement>;
}) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile?.type === "application/pdf") {
        onFile(droppedFile);
      }
    },
    [onFile]
  );

  return (
    <div
      className={cn(
        "relative border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-300",
        isDragging
          ? "border-cognito-primary bg-cognito-primary/5 scale-[1.02]"
          : file
          ? "border-cognito-success/40 bg-cognito-success/5"
          : "border-border/40 hover:border-primary/40 hover:bg-white/[0.02]"
      )}
      onDragEnter={handleDragEnter}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
    >
      <input
        type="file"
        ref={inputRef as any}
        accept=".pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
        }}
      />

      {file ? (
        <div className="space-y-3">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-cognito-success/10 flex items-center justify-center">
            <File className="w-8 h-8 text-cognito-success" />
          </div>
          <div>
            <p className="font-medium">{file.name}</p>
            <p className="text-sm text-muted-foreground">
              {(file.size / (1024 * 1024)).toFixed(2)} MB
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
          >
            <X className="w-3 h-3 mr-1" />
            Remove
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div
            className={cn(
              "w-16 h-16 mx-auto rounded-2xl flex items-center justify-center transition-colors",
              isDragging ? "bg-cognito-primary/20" : "bg-muted/50"
            )}
          >
            <Upload
              className={cn(
                "w-8 h-8 transition-colors",
                isDragging ? "text-cognito-primary" : "text-muted-foreground"
              )}
            />
          </div>
          <div>
            <p className="font-medium">
              {isDragging ? "Drop your PDF here" : "Drag & drop a PDF"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              or click to browse &middot; Max 50MB, up to 200 pages
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Success Result Card ───────────────────────────────────── */
function SuccessResult({ result }: { result: any }) {
  return (
    <Card className="glass border-cognito-success/20 glow-success">
      <CardContent className="p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-cognito-success/10 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-cognito-success" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-lg mb-1">
              Content Ingested Successfully
            </h3>
            <p className="text-sm text-muted-foreground mb-3">
              AI extracted{" "}
              <span className="text-foreground font-medium">
                {result.concepts_extracted} concepts
              </span>
              {result.relations_created > 0 && (
                <>
                  {" "}and created{" "}
                  <span className="text-foreground font-medium">
                    {result.relations_created} relationships
                  </span>
                </>
              )}
            </p>

            {/* Badges */}
            <div className="flex gap-2 flex-wrap mb-4">
              <Badge variant="success">
                {result.concepts_extracted} Concepts
              </Badge>
              {result.relations_created > 0 && (
                <Badge variant="accent">
                  {result.relations_created} Relations
                </Badge>
              )}
              <Badge variant="outline">{result.content_type}</Badge>
              {result.tags?.map((tag: string) => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>

            {/* Preprocessing stats */}
            {result.preprocessing && (
              <div className="text-xs text-muted-foreground space-y-0.5 border-t border-border/30 pt-3">
                <p>
                  {result.preprocessing.original_length.toLocaleString()} chars
                  → {result.preprocessing.cleaned_length.toLocaleString()} chars
                  ({result.preprocessing.chunks_processed} chunks)
                </p>
                {result.preprocessing.language !== "unknown" && (
                  <p>Language: {result.preprocessing.language}</p>
                )}
              </div>
            )}

            {/* PDF metadata */}
            {result.pdf_metadata && (
              <div className="text-xs text-muted-foreground border-t border-border/30 pt-3 mt-2">
                <p>
                  Pages: {result.pdf_metadata.page_count} | Size:{" "}
                  {(result.pdf_metadata.file_size_bytes / 1024).toFixed(0)} KB
                </p>
                {result.pdf_metadata.author && (
                  <p>Author: {result.pdf_metadata.author}</p>
                )}
              </div>
            )}

            {/* YouTube metadata */}
            {result.youtube_metadata && (
              <div className="text-xs text-muted-foreground border-t border-border/30 pt-3 mt-2">
                <p>
                  Transcript: {result.youtube_metadata.transcript_type} |{" "}
                  {result.youtube_metadata.segment_count} segments |{" "}
                  {Math.round(result.youtube_metadata.duration_seconds / 60)} min
                </p>
              </div>
            )}

            {/* Navigation */}
            <div className="flex gap-2 mt-4">
              <Link href="/graph">
                <Button variant="outline" size="sm">
                  <Network className="w-3 h-3 mr-1" />
                  View Graph
                </Button>
              </Link>
              <Link href="/concepts">
                <Button variant="outline" size="sm">
                  <Brain className="w-3 h-3 mr-1" />
                  See Concepts
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Main Upload Component ─────────────────────────────────── */
export function UploadPage() {
  // Text state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");

  // PDF state
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfTags, setPdfTags] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // YouTube state
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [youtubeTags, setYoutubeTags] = useState("");

  // URL state
  const [webUrl, setWebUrl] = useState("");
  const [urlTags, setUrlTags] = useState("");

  // Shared state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("pdf");

  const {
    ingestContent,
    ingestPdf,
    ingestYouTube,
    ingestUrl,
    ingestionCapabilities,
    fetchCapabilities,
  } = useCognitoStore();

  useEffect(() => {
    fetchCapabilities();
  }, [fetchCapabilities]);

  const resetForm = () => {
    setTitle("");
    setBody("");
    setTags("");
    setPdfFile(null);
    setPdfTags("");
    setYoutubeUrl("");
    setYoutubeTags("");
    setWebUrl("");
    setUrlTags("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (
    submitFn: () => Promise<any>,
    errorMsg: string
  ) => {
    setIsSubmitting(true);
    setResult(null);
    setError(null);
    try {
      const res = await submitFn();
      setResult(res);
      resetForm();
    } catch (err: any) {
      setError(err.message || errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      {/* ─── Header ─────────────────────────────────────────── */}
      <div>
        <h1 className="text-3xl font-bold text-gradient">Upload & Ingest</h1>
        <p className="text-muted-foreground mt-1">
          Feed content from multiple sources. AI will extract concepts, build
          graph connections, and initialize forgetting curves.
        </p>
      </div>

      {/* ─── Source Tabs ────────────────────────────────────── */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4 h-12">
          <TabsTrigger value="pdf" className="flex items-center gap-2 data-[state=active]:bg-cognito-primary/20">
            <FileUp className="w-4 h-4" />
            <span className="hidden sm:inline">PDF Upload</span>
            <span className="sm:hidden">PDF</span>
          </TabsTrigger>
          <TabsTrigger value="text" className="flex items-center gap-2 data-[state=active]:bg-cognito-primary/20">
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">Paste Text</span>
            <span className="sm:hidden">Text</span>
          </TabsTrigger>
          <TabsTrigger value="youtube" className="flex items-center gap-2 data-[state=active]:bg-cognito-primary/20">
            <Youtube className="w-4 h-4" />
            YouTube
          </TabsTrigger>
          <TabsTrigger value="url" className="flex items-center gap-2 data-[state=active]:bg-cognito-primary/20">
            <Globe className="w-4 h-4" />
            URL
          </TabsTrigger>
        </TabsList>

        {/* ─── PDF Tab ────────────────────────────────────── */}
        <TabsContent value="pdf" className="space-y-4 mt-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!pdfFile) return;
              handleSubmit(
                () => ingestPdf(pdfFile, pdfTags),
                "Failed to process PDF"
              );
            }}
            className="space-y-4"
          >
            <DropZone
              file={pdfFile}
              onFile={setPdfFile}
              onClear={() => {
                setPdfFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              inputRef={fileInputRef}
            />

            <div>
              <label className="text-sm font-medium mb-2 block">
                Tags (comma-separated)
              </label>
              <Input
                placeholder="e.g., research-paper, biology"
                value={pdfTags}
                onChange={(e) => setPdfTags(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              variant="cognito"
              size="lg"
              className="w-full py-6 text-base"
              disabled={isSubmitting || !pdfFile}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Processing PDF...
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5 mr-2" />
                  Upload & Extract Concepts
                </>
              )}
            </Button>
          </form>
        </TabsContent>

        {/* ─── Text Tab ───────────────────────────────────── */}
        <TabsContent value="text" className="space-y-4 mt-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim() || !body.trim()) return;
              handleSubmit(
                () =>
                  ingestContent({
                    title: title.trim(),
                    body: body.trim(),
                    content_type: "text",
                    tags: tags
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean),
                  }),
                "Failed to ingest content"
              );
            }}
            className="space-y-4"
          >
            <Card className="glass">
              <CardContent className="p-6 space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Title</label>
                  <Input
                    placeholder="e.g., Introduction to Neural Networks"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Content</label>
                  <Textarea
                    placeholder="Paste your content here... The AI will extract key concepts automatically."
                    className="min-h-[250px] font-mono text-sm"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {body.length.toLocaleString()} characters
                    {body.length > 8000 && (
                      <span className="text-cognito-accent ml-2">
                        (will be chunked for processing)
                      </span>
                    )}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Tags (comma-separated)
                  </label>
                  <Input
                    placeholder="e.g., machine-learning, AI, study"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Button
              type="submit"
              variant="cognito"
              size="lg"
              className="w-full py-6 text-base"
              disabled={isSubmitting || !title.trim() || !body.trim()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Extracting Concepts...
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5 mr-2" />
                  Ingest & Extract Concepts
                </>
              )}
            </Button>
          </form>
        </TabsContent>

        {/* ─── YouTube Tab ────────────────────────────────── */}
        <TabsContent value="youtube" className="space-y-4 mt-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!youtubeUrl.trim()) return;
              handleSubmit(
                () => ingestYouTube(youtubeUrl.trim(), youtubeTags),
                "Failed to fetch YouTube transcript"
              );
            }}
            className="space-y-4"
          >
            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Youtube className="w-5 h-5 text-red-500" />
                  YouTube Transcript
                </CardTitle>
                <CardDescription>
                  Paste a video link. The system will fetch the transcript, clean,
                  and extract concepts.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    YouTube URL
                  </label>
                  <Input
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Supports standard URLs, short links (youtu.be), and video IDs
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Tags (comma-separated)
                  </label>
                  <Input
                    placeholder="e.g., lecture, physics, MIT"
                    value={youtubeTags}
                    onChange={(e) => setYoutubeTags(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Button
              type="submit"
              variant="cognito"
              size="lg"
              className="w-full py-6 text-base"
              disabled={isSubmitting || !youtubeUrl.trim()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Fetching Transcript...
                </>
              ) : (
                <>
                  <Youtube className="w-5 h-5 mr-2" />
                  Fetch & Extract Concepts
                </>
              )}
            </Button>
          </form>
        </TabsContent>

        {/* ─── URL Tab ────────────────────────────────────── */}
        <TabsContent value="url" className="space-y-4 mt-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!webUrl.trim()) return;
              handleSubmit(
                () => ingestUrl(webUrl.trim(), urlTags),
                "Failed to scrape URL content"
              );
            }}
            className="space-y-4"
          >
            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Globe className="w-5 h-5 text-blue-500" />
                  Web URL
                </CardTitle>
                <CardDescription>
                  Provide a URL and the system will scrape the article content,
                  clean it, and extract concepts.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">URL</label>
                  <Input
                    placeholder="https://en.wikipedia.org/wiki/..."
                    value={webUrl}
                    onChange={(e) => setWebUrl(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Tags (comma-separated)
                  </label>
                  <Input
                    placeholder="e.g., article, technology"
                    value={urlTags}
                    onChange={(e) => setUrlTags(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Button
              type="submit"
              variant="cognito"
              size="lg"
              className="w-full py-6 text-base"
              disabled={isSubmitting || !webUrl.trim()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Scraping Content...
                </>
              ) : (
                <>
                  <Globe className="w-5 h-5 mr-2" />
                  Scrape & Extract Concepts
                </>
              )}
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      {/* ─── Processing Pipeline ────────────────────────────── */}
      <ProcessingPipeline isActive={isSubmitting} />

      {/* ─── Success Result ─────────────────────────────────── */}
      {result && !error && <SuccessResult result={result} />}

      {/* ─── Error ──────────────────────────────────────────── */}
      {error && (
        <Card className="glass border-cognito-danger/30">
          <CardContent className="p-5 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-cognito-danger shrink-0" />
            <p className="text-sm text-cognito-danger">{error}</p>
            <Button
              variant="outline"
              size="sm"
              className="ml-auto shrink-0"
              onClick={() => setError(null)}
            >
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
