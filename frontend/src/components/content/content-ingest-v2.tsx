"use client";

import { useState, useRef, useEffect } from "react";
import {
  FileText,
  Link2,
  Upload,
  Sparkles,
  CheckCircle2,
  Loader2,
  Youtube,
  FileUp,
  Globe,
  AlertTriangle,
  Layers,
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

export function ContentIngest() {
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
  const [activeTab, setActiveTab] = useState("text");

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

  // ─── Text Submission ─────────────────────────────────────────

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;

    setIsSubmitting(true);
    setResult(null);
    setError(null);

    try {
      const res = await ingestContent({
        title: title.trim(),
        body: body.trim(),
        content_type: "text",
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      });
      setResult(res);
      resetForm();
    } catch (err: any) {
      setError(err.message || "Failed to ingest content");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── PDF Submission ──────────────────────────────────────────

  const handlePdfSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile) return;

    setIsSubmitting(true);
    setResult(null);
    setError(null);

    try {
      const res = await ingestPdf(pdfFile, pdfTags);
      setResult(res);
      resetForm();
    } catch (err: any) {
      setError(err.message || "Failed to process PDF");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── YouTube Submission ──────────────────────────────────────

  const handleYouTubeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!youtubeUrl.trim()) return;

    setIsSubmitting(true);
    setResult(null);
    setError(null);

    try {
      const res = await ingestYouTube(youtubeUrl.trim(), youtubeTags);
      setResult(res);
      resetForm();
    } catch (err: any) {
      setError(err.message || "Failed to fetch YouTube transcript");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── URL Submission ──────────────────────────────────────────

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webUrl.trim()) return;

    setIsSubmitting(true);
    setResult(null);
    setError(null);

    try {
      const res = await ingestUrl(webUrl.trim(), urlTags);
      setResult(res);
      resetForm();
    } catch (err: any) {
      setError(err.message || "Failed to scrape URL content");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle PDF drag-and-drop
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type === "application/pdf") {
      setPdfFile(file);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gradient">Ingest Knowledge</h1>
        <p className="text-muted-foreground mt-1">
          Feed content from multiple sources into COGNITO OS. AI will extract
          concepts, build graph connections, and initialize forgetting curves.
        </p>
      </div>

      {/* Content Type Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="text" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Text
          </TabsTrigger>
          <TabsTrigger value="pdf" className="flex items-center gap-2">
            <FileUp className="w-4 h-4" />
            PDF
            {ingestionCapabilities && !ingestionCapabilities.pdf && (
              <span className="w-2 h-2 rounded-full bg-yellow-500" />
            )}
          </TabsTrigger>
          <TabsTrigger value="youtube" className="flex items-center gap-2">
            <Youtube className="w-4 h-4" />
            YouTube
            {ingestionCapabilities && !ingestionCapabilities.youtube && (
              <span className="w-2 h-2 rounded-full bg-yellow-500" />
            )}
          </TabsTrigger>
          <TabsTrigger value="url" className="flex items-center gap-2">
            <Globe className="w-4 h-4" />
            URL
          </TabsTrigger>
        </TabsList>

        {/* ─── Text Tab ───────────────────────────────────────── */}
        <TabsContent value="text">
          <form onSubmit={handleTextSubmit} className="space-y-4">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" />
                  Text Content
                </CardTitle>
                <CardDescription>
                  Paste notes, articles, study material, or any text content
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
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
                    {body.length} characters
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
              className="w-full"
              disabled={isSubmitting || !title.trim() || !body.trim()}
            >
              {isSubmitting ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Extracting Concepts...</>
              ) : (
                <><Upload className="w-5 h-5 mr-2" /> Ingest & Extract Concepts</>
              )}
            </Button>
          </form>
        </TabsContent>

        {/* ─── PDF Tab ────────────────────────────────────────── */}
        <TabsContent value="pdf">
          <form onSubmit={handlePdfSubmit} className="space-y-4">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileUp className="w-5 h-5 text-cognito-accent" />
                  PDF Upload
                </CardTitle>
                <CardDescription>
                  Upload a PDF document. Text will be extracted from all pages and processed for concept extraction.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Drop Zone */}
                <div
                  className="border-2 border-dashed border-border/50 rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
                  onDrop={handleDrop}
                  onDragOver={(e) => e.preventDefault()}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setPdfFile(file);
                    }}
                  />
                  {pdfFile ? (
                    <div className="space-y-2">
                      <FileUp className="w-10 h-10 mx-auto text-cognito-success" />
                      <p className="font-medium">{pdfFile.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {(pdfFile.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPdfFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <FileUp className="w-10 h-10 mx-auto text-muted-foreground" />
                      <p className="text-muted-foreground">
                        Drag & drop a PDF here, or click to browse
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Max 50MB, up to 200 pages
                      </p>
                    </div>
                  )}
                </div>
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
              </CardContent>
            </Card>
            <Button
              type="submit"
              variant="cognito"
              size="lg"
              className="w-full"
              disabled={isSubmitting || !pdfFile}
            >
              {isSubmitting ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Processing PDF...</>
              ) : (
                <><Upload className="w-5 h-5 mr-2" /> Upload & Extract Concepts</>
              )}
            </Button>
          </form>
        </TabsContent>

        {/* ─── YouTube Tab ────────────────────────────────────── */}
        <TabsContent value="youtube">
          <form onSubmit={handleYouTubeSubmit} className="space-y-4">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Youtube className="w-5 h-5 text-red-500" />
                  YouTube Transcript
                </CardTitle>
                <CardDescription>
                  Paste a YouTube video link. The system will fetch the transcript,
                  clean it, and extract concepts.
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
              className="w-full"
              disabled={isSubmitting || !youtubeUrl.trim()}
            >
              {isSubmitting ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Fetching Transcript...</>
              ) : (
                <><Youtube className="w-5 h-5 mr-2" /> Fetch & Extract Concepts</>
              )}
            </Button>
          </form>
        </TabsContent>

        {/* ─── URL Tab ────────────────────────────────────────── */}
        <TabsContent value="url">
          <form onSubmit={handleUrlSubmit} className="space-y-4">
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
              className="w-full"
              disabled={isSubmitting || !webUrl.trim()}
            >
              {isSubmitting ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Scraping Content...</>
              ) : (
                <><Globe className="w-5 h-5 mr-2" /> Scrape & Extract Concepts</>
              )}
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      {/* Processing Progress */}
      {isSubmitting && (
        <Card className="glass border-primary/30">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-3">
              <Layers className="w-5 h-5 text-primary animate-pulse" />
              <span className="font-medium">Processing Pipeline</span>
            </div>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>1. Extracting raw text...</p>
              <p>2. Preprocessing & cleaning...</p>
              <p>3. AI concept extraction (GPT + spaCy)...</p>
              <p>4. Building knowledge graph connections...</p>
              <p>5. Initializing forgetting curves...</p>
            </div>
            <Progress value={undefined} className="mt-3" />
          </CardContent>
        </Card>
      )}

      {/* Success Result */}
      {result && !error && (
        <Card className="glass border-cognito-success/30 glow-success">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <CheckCircle2 className="w-6 h-6 text-cognito-success" />
              <div>
                <h3 className="font-semibold text-lg">
                  Content Ingested Successfully
                </h3>
                <p className="text-sm text-muted-foreground">
                  AI extracted {result.concepts_extracted} concepts
                  {result.relations_created > 0 &&
                    ` and created ${result.relations_created} relationships`}
                </p>
              </div>
            </div>
            <div className="flex gap-2 flex-wrap mb-3">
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
                <Badge key={tag} variant="outline">{tag}</Badge>
              ))}
            </div>
            {result.preprocessing && (
              <div className="text-xs text-muted-foreground space-y-1 border-t border-border/30 pt-3">
                <p>Preprocessing: {result.preprocessing.original_length.toLocaleString()} chars → {result.preprocessing.cleaned_length.toLocaleString()} chars</p>
                <p>Chunks processed: {result.preprocessing.chunks_processed}</p>
                {result.preprocessing.language !== "unknown" && (
                  <p>Language: {result.preprocessing.language}</p>
                )}
              </div>
            )}
            {result.pdf_metadata && (
              <div className="text-xs text-muted-foreground border-t border-border/30 pt-3 mt-2">
                <p>Pages: {result.pdf_metadata.page_count} | Size: {(result.pdf_metadata.file_size_bytes / 1024).toFixed(0)} KB</p>
                {result.pdf_metadata.author && <p>Author: {result.pdf_metadata.author}</p>}
              </div>
            )}
            {result.youtube_metadata && (
              <div className="text-xs text-muted-foreground border-t border-border/30 pt-3 mt-2">
                <p>Transcript type: {result.youtube_metadata.transcript_type}</p>
                <p>Segments: {result.youtube_metadata.segment_count} | Duration: {Math.round(result.youtube_metadata.duration_seconds / 60)} min</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Error */}
      {error && (
        <Card className="glass border-cognito-danger/30">
          <CardContent className="p-6 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-cognito-danger flex-shrink-0" />
            <p className="text-cognito-danger">{error}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
