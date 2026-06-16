"use client";

import * as React from "react";
import { Copy, Download, Loader2, NotebookPen, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { FileDropzone } from "@/components/file-dropzone";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ErrorAlert, NoKeyHint } from "@/components/feedback";
import { SaveDialog } from "@/components/save-dialog";
import { useSettings } from "@/lib/use-settings";
import { callApiForm } from "@/lib/client-api";
import { saveItem } from "@/lib/storage";
import { downloadTextFile, uid } from "@/lib/utils";

type Detail = "brief" | "standard" | "detailed";

const SUBJECTS = [
  "Biology",
  "Chemistry",
  "Physics",
  "Mathematics",
  "Economics",
  "Business",
  "Computer Science",
  "Geography",
  "History",
  "English",
];

export default function NotesPage() {
  const { settings } = useSettings();
  const [files, setFiles] = React.useState<File[]>([]);
  const [text, setText] = React.useState("");
  const [detail, setDetail] = React.useState<Detail>("standard");
  const [subject, setSubject] = React.useState<string>("auto");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [markdown, setMarkdown] = React.useState("");

  async function generate() {
    if (files.length === 0 && !text.trim()) {
      toast.error("Upload a PDF or paste some text first");
      return;
    }
    setLoading(true);
    setError("");
    setMarkdown("");
    try {
      const data = await callApiForm<{ markdown: string }>("notes", settings, {
        file: files[0],
        text: text.trim() || undefined,
        detail,
        subject: subject === "auto" ? "" : subject,
      });
      setMarkdown(data.markdown);
      toast.success("Notes generated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function save(title: string) {
    if (!markdown) return;
    saveItem({
      id: uid(),
      kind: "notes",
      title,
      createdAt: Date.now(),
      markdown,
      subject: subject === "auto" ? undefined : subject,
    });
  }

  return (
    <div>
      <PageHeader
        icon={NotebookPen}
        title="Notes Generator"
        description="Upload a PDF (textbook chapter or past paper) or paste text, and get clean, organised revision notes."
      />
      <NoKeyHint />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <FileDropzone
            files={files}
            onFilesChange={setFiles}
            accept="application/pdf"
            multiple={false}
            hint="A single text-based PDF"
          />
          <div className="space-y-2">
            <Label htmlFor="notes-text">Or paste text</Label>
            <Textarea
              id="notes-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste a chapter, article or your rough notes…"
              className="min-h-[120px]"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Detail level</Label>
              <Select value={detail} onValueChange={(v) => setDetail(v as Detail)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="brief">Brief</SelectItem>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="detailed">Detailed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Subject (optional)</Label>
              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto-detect</SelectItem>
                  {SUBJECTS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={generate} disabled={loading} className="w-full sm:w-auto">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Generating…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> Generate notes
              </>
            )}
          </Button>
          <p className="text-xs text-muted-foreground">
            Scanned/image-only PDFs can&apos;t be read as text — use a
            text-based PDF, or paste the content.
          </p>
        </div>

        <div className="space-y-4">
          {error && <ErrorAlert message={error} />}

          {loading && (
            <Card>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-7 w-1/2" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
            </Card>
          )}

          {markdown && (
            <Card>
              <CardContent className="p-5">
                <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(markdown);
                      toast.success("Copied markdown");
                    }}
                  >
                    <Copy className="h-4 w-4" /> Copy
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadTextFile(
                        `notes-${Date.now()}.md`,
                        markdown,
                      )
                    }
                  >
                    <Download className="h-4 w-4" /> .md
                  </Button>
                  <SaveDialog
                    defaultTitle={`Notes — ${
                      subject === "auto" ? "" : subject + " "
                    }${new Date().toLocaleDateString()}`}
                    onSave={save}
                  />
                </div>
                <Markdown>{markdown}</Markdown>
              </CardContent>
            </Card>
          )}

          {!loading && !markdown && !error && (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              <NotebookPen className="mb-2 h-8 w-8 opacity-50" />
              Your notes will appear here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
