"use client";

import * as React from "react";
import { ListChecks, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { FileDropzone } from "@/components/file-dropzone";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import {
  ConfidenceBadge,
  ErrorAlert,
  NoKeyHint,
  VisionTip,
} from "@/components/feedback";
import { SaveDialog } from "@/components/save-dialog";
import { useSettings } from "@/lib/use-settings";
import { saveItem, effectiveModels } from "@/lib/storage";
import { uid } from "@/lib/utils";
import type { McqAnswer } from "@/lib/types";

export default function McqPage() {
  const { settings } = useSettings();
  const [files, setFiles] = React.useState<File[]>([]);
  const [text, setText] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [answers, setAnswers] = React.useState<McqAnswer[] | null>(null);

  async function solve() {
    if (!text.trim() && files.length === 0) {
      toast.error("Add a question or upload a file first");
      return;
    }
    setLoading(true);
    setError("");
    setAnswers(null);
    try {
      const fields: Record<string, string | Blob> = { text };
      const data = await callApiFormMulti(settings, files, fields);
      setAnswers(data.answers);
      if (data.answers.length)
        toast.success(`Solved ${data.answers.length} question(s)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function save(title: string) {
    if (!answers) return;
    saveItem({
      id: uid(),
      kind: "mcq",
      title,
      createdAt: Date.now(),
      answers,
    });
  }

  return (
    <div>
      <PageHeader
        icon={ListChecks}
        title="MCQ Solver"
        description="Upload images or PDFs of multiple-choice questions, or paste them as text. Get the correct option, a justification, a worked explanation and a confidence level."
      />
      <NoKeyHint />
      <VisionTip />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <FileDropzone
            files={files}
            onFilesChange={setFiles}
            accept="image/*,application/pdf"
            hint="PNG, JPG or PDF — multiple allowed"
          />
          <div className="space-y-2">
            <Label htmlFor="mcq-text">Or type / paste the question</Label>
            <Textarea
              id="mcq-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                "e.g. Which of the following is a noble gas?\nA) Oxygen\nB) Nitrogen\nC) Argon\nD) Hydrogen"
              }
              className="min-h-[160px]"
            />
          </div>
          <Button onClick={solve} disabled={loading} className="w-full sm:w-auto">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Solving…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> Solve question(s)
              </>
            )}
          </Button>
        </div>

        <div className="space-y-4">
          {error && <ErrorAlert message={error} />}

          {loading && (
            <Card>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
            </Card>
          )}

          {answers && answers.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-muted-foreground">
                  {answers.length} answer{answers.length > 1 ? "s" : ""}
                </h2>
                <SaveDialog
                  defaultTitle={`MCQ — ${new Date().toLocaleDateString()}`}
                  onSave={save}
                />
              </div>
              {answers.map((a, i) => (
                <McqAnswerCard key={i} answer={a} />
              ))}
              <p className="text-xs text-muted-foreground">
                Always verify Low-confidence answers against your syllabus.
              </p>
            </div>
          )}

          {!loading && !answers && !error && (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              <ListChecks className="mb-2 h-8 w-8 opacity-50" />
              Answers will appear here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function McqAnswerCard({ answer }: { answer: McqAnswer }) {
  return (
    <Card className="animate-fade-in">
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              Q{answer.questionNumber}
            </span>
            <span className="flex h-9 min-w-9 items-center justify-center rounded-lg bg-primary px-2 text-base font-bold text-primary-foreground">
              {answer.correctOption}
            </span>
          </div>
          <ConfidenceBadge level={answer.confidence} />
        </div>
        {answer.questionText && (
          <p className="text-sm font-medium">{answer.questionText}</p>
        )}
        <p className="text-sm text-muted-foreground">{answer.justification}</p>
        <div className="rounded-lg bg-muted/50 p-3">
          <Markdown>{answer.explanation}</Markdown>
        </div>
      </CardContent>
    </Card>
  );
}

// Local helper: send files + fields to solve-mcq.
async function callApiFormMulti(
  settings: ReturnType<typeof useSettings>["settings"],
  files: File[],
  fields: Record<string, string | Blob>,
) {
  // solve-mcq accepts multiple "files" entries, so we build the form directly.
  const models = effectiveModels(settings);
  const form = new FormData();
  form.set("provider", settings.provider);
  form.set("apiKey", settings.apiKey);
  form.set("model", models.textModel);
  form.set("visionModel", models.visionModel);
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  for (const f of files) form.append("files", f);

  const res = await fetch("/api/solve-mcq", { method: "POST", body: form });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  return (await res.json()) as { answers: McqAnswer[]; modelUsed: string };
}
