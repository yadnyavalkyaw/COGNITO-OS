"use client";

import { useState } from "react";
import {
  FileText,
  Link2,
  Upload,
  Sparkles,
  CheckCircle2,
  Loader2,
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
import { useCognitoStore } from "@/stores/cognito-store";

export function ContentIngest() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [contentType, setContentType] = useState("text");
  const [sourceUrl, setSourceUrl] = useState("");
  const [tags, setTags] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  const ingestContent = useCognitoStore((s) => s.ingestContent);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;

    setIsSubmitting(true);
    setResult(null);

    try {
      const res = await ingestContent({
        title: title.trim(),
        body: body.trim(),
        content_type: contentType,
        source_url: sourceUrl || undefined,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setResult(res);
      setTitle("");
      setBody("");
      setSourceUrl("");
      setTags("");
    } catch (error: any) {
      console.error(error);
      setResult({ error: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gradient">Ingest Knowledge</h1>
        <p className="text-muted-foreground mt-1">
          Feed content into COGNITO OS. AI will extract concepts, build graph
          connections, and initialize forgetting curves.
        </p>
      </div>

      {/* Content Type Tabs */}
      <Tabs defaultValue="text" onValueChange={setContentType}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="text" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Text / Notes
          </TabsTrigger>
          <TabsTrigger value="url" className="flex items-center gap-2">
            <Link2 className="w-4 h-4" />
            URL / Article
          </TabsTrigger>
          <TabsTrigger value="highlight" className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            Highlight
          </TabsTrigger>
        </TabsList>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <TabsContent value="text">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-lg">Text Content</CardTitle>
                <CardDescription>
                  Paste notes, articles, study material, or any text content
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Title
                  </label>
                  <Input
                    placeholder="e.g., Introduction to Neural Networks"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Content
                  </label>
                  <Textarea
                    placeholder="Paste your content here... The AI will extract key concepts automatically."
                    className="min-h-[250px] font-mono text-sm"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {body.length} characters
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="url">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-lg">URL Content</CardTitle>
                <CardDescription>
                  Provide a URL and paste the article content
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Title
                  </label>
                  <Input
                    placeholder="Article title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Source URL
                  </label>
                  <Input
                    placeholder="https://..."
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Content
                  </label>
                  <Textarea
                    placeholder="Paste the article content here..."
                    className="min-h-[200px]"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    required
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="highlight">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-lg">Quick Highlight</CardTitle>
                <CardDescription>
                  Capture a key insight or highlight from your reading
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Title / Source
                  </label>
                  <Input
                    placeholder="Where is this from?"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Highlight
                  </label>
                  <Textarea
                    placeholder="The key insight or passage..."
                    className="min-h-[120px]"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    required
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tags */}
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

          {/* Submit */}
          <Button
            type="submit"
            variant="cognito"
            size="lg"
            className="w-full"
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
      </Tabs>

      {/* Result */}
      {result && !result.error && (
        <Card className="glass border-cognito-success/30 glow-success">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <CheckCircle2 className="w-6 h-6 text-cognito-success" />
              <div>
                <h3 className="font-semibold text-lg">
                  Content Ingested Successfully
                </h3>
                <p className="text-sm text-muted-foreground">
                  AI extracted {result.concepts_extracted} concepts from your
                  content
                </p>
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Badge variant="success">
                {result.concepts_extracted} Concepts Extracted
              </Badge>
              <Badge variant="accent">{result.content_type}</Badge>
              {result.tags?.map((tag: string) => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {result?.error && (
        <Card className="glass border-cognito-danger/30 glow-danger">
          <CardContent className="p-6">
            <p className="text-cognito-danger">{result.error}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
