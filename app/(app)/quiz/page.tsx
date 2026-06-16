"use client";

import * as React from "react";
import {
  BookOpenCheck,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { FileDropzone } from "@/components/file-dropzone";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorAlert, NoKeyHint } from "@/components/feedback";
import { SaveDialog } from "@/components/save-dialog";
import { useSettings } from "@/lib/use-settings";
import { callApiForm } from "@/lib/client-api";
import { saveItem } from "@/lib/storage";
import { cn, uid } from "@/lib/utils";
import type { QuizQuestion } from "@/lib/types";

export default function QuizPage() {
  const { settings } = useSettings();
  const [files, setFiles] = React.useState<File[]>([]);
  const [text, setText] = React.useState("");
  const [count, setCount] = React.useState(5);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [questions, setQuestions] = React.useState<QuizQuestion[] | null>(null);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [submitted, setSubmitted] = React.useState(false);

  async function generate() {
    if (files.length === 0 && !text.trim()) {
      toast.error("Upload a PDF or paste some text first");
      return;
    }
    setLoading(true);
    setError("");
    setQuestions(null);
    setAnswers({});
    setSubmitted(false);
    try {
      const data = await callApiForm<{ questions: QuizQuestion[] }>(
        "quiz",
        settings,
        {
          file: files[0],
          text: text.trim() || undefined,
          count: String(count),
        },
      );
      setQuestions(data.questions);
      toast.success(`Generated ${data.questions.length} questions`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const score = React.useMemo(() => {
    if (!questions) return { correct: 0, total: 0 };
    const correct = questions.filter(
      (q) => answers[q.id] === q.correctOption,
    ).length;
    return { correct, total: questions.length };
  }, [questions, answers]);

  function save(title: string) {
    if (!questions) return;
    saveItem({
      id: uid(),
      kind: "quiz",
      title,
      createdAt: Date.now(),
      questions,
      score: submitted ? score : undefined,
    });
  }

  function reset() {
    setQuestions(null);
    setAnswers({});
    setSubmitted(false);
    setError("");
  }

  return (
    <div>
      <PageHeader
        icon={BookOpenCheck}
        title="Practice Quiz"
        description="Generate fresh multiple-choice questions from a PDF or your notes, attempt them, and get graded with explanations."
      />
      <NoKeyHint />

      {!questions && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <FileDropzone
              files={files}
              onFilesChange={setFiles}
              accept="application/pdf"
              multiple={false}
              hint="A text-based PDF"
            />
            <div className="space-y-2">
              <Label htmlFor="quiz-text">Or paste notes / text</Label>
              <Textarea
                id="quiz-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste the material to be quizzed on…"
                className="min-h-[140px]"
              />
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <div className="space-y-2">
                <Label htmlFor="quiz-count">Number of questions</Label>
                <Input
                  id="quiz-count"
                  type="number"
                  min={1}
                  max={15}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-28"
                />
              </div>
              <Button onClick={generate} disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Generating…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Generate quiz
                  </>
                )}
              </Button>
            </div>
            {error && <ErrorAlert message={error} />}
          </div>
          <div className="hidden lg:block">
            {loading ? (
              <Card>
                <CardContent className="space-y-3 p-5">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </CardContent>
              </Card>
            ) : (
              <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                <BookOpenCheck className="mb-2 h-8 w-8 opacity-50" />
                Your quiz will appear here.
              </div>
            )}
          </div>
        </div>
      )}

      {questions && questions.length > 0 && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-muted-foreground">
              {questions.length} questions
            </h2>
            <div className="flex items-center gap-2">
              {submitted && (
                <SaveDialog
                  defaultTitle={`Quiz — ${new Date().toLocaleDateString()}`}
                  onSave={save}
                />
              )}
              <Button variant="ghost" size="sm" onClick={reset}>
                <RotateCcw className="h-4 w-4" /> New quiz
              </Button>
            </div>
          </div>

          {submitted && (
            <Card className="border-primary/40 bg-primary/5">
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-sm text-muted-foreground">Your score</p>
                  <p className="text-3xl font-bold">
                    {score.correct} / {score.total}
                  </p>
                </div>
                <div className="text-right text-sm text-muted-foreground">
                  {Math.round((score.correct / score.total) * 100)}%
                </div>
              </CardContent>
            </Card>
          )}

          {questions.map((q, i) => (
            <QuizCard
              key={q.id}
              q={q}
              index={i}
              selected={answers[q.id]}
              submitted={submitted}
              onSelect={(letter) =>
                !submitted && setAnswers((a) => ({ ...a, [q.id]: letter }))
              }
            />
          ))}

          {!submitted ? (
            <Button
              onClick={() => {
                if (Object.keys(answers).length < questions.length) {
                  toast.message("Some questions are unanswered", {
                    description: "You can still submit to see the answers.",
                  });
                }
                setSubmitted(true);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="w-full sm:w-auto"
            >
              Submit answers
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">
              Review the explanations above. Generated questions are practice
              material — verify against your syllabus.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function QuizCard({
  q,
  index,
  selected,
  submitted,
  onSelect,
}: {
  q: QuizQuestion;
  index: number;
  selected?: string;
  submitted: boolean;
  onSelect: (letter: string) => void;
}) {
  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div className="flex gap-2">
          <span className="text-sm font-semibold text-muted-foreground">
            {index + 1}.
          </span>
          <div className="flex-1 text-sm font-medium">
            <Markdown>{q.question}</Markdown>
          </div>
        </div>
        <div className="grid gap-2">
          {q.options.map((opt) => {
            const isSelected = selected === opt.letter;
            const isCorrect = q.correctOption === opt.letter;
            const showCorrect = submitted && isCorrect;
            const showWrong = submitted && isSelected && !isCorrect;
            return (
              <button
                key={opt.letter}
                onClick={() => onSelect(opt.letter)}
                disabled={submitted}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors",
                  !submitted && "hover:border-primary/50 hover:bg-accent/50",
                  isSelected && !submitted && "border-primary bg-primary/5",
                  showCorrect &&
                    "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30",
                  showWrong &&
                    "border-red-500 bg-red-50 dark:bg-red-950/30",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    isSelected && !submitted &&
                      "border-primary bg-primary text-primary-foreground",
                    showCorrect && "border-emerald-500 bg-emerald-500 text-white",
                    showWrong && "border-red-500 bg-red-500 text-white",
                  )}
                >
                  {opt.letter}
                </span>
                <span className="flex-1">{opt.text}</span>
                {showCorrect && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                )}
                {showWrong && (
                  <XCircle className="h-5 w-5 shrink-0 text-red-600" />
                )}
              </button>
            );
          })}
        </div>
        {submitted && (
          <div className="rounded-lg bg-muted/50 p-3 text-sm">
            <span className="font-medium">Explanation: </span>
            <Markdown>{q.explanation}</Markdown>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
