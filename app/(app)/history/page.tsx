"use client";

import * as React from "react";
import {
  BookOpenCheck,
  Copy,
  Download,
  GraduationCap,
  History as HistoryIcon,
  ListChecks,
  MessageSquareText,
  NotebookPen,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfidenceBadge } from "@/components/feedback";
import {
  clearHistory,
  deleteItem,
  loadHistory,
} from "@/lib/storage";
import { downloadTextFile, formatDate } from "@/lib/utils";
import type { SavedItem, SavedKind } from "@/lib/types";

const KIND_META: Record<
  SavedKind,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  mcq: { label: "MCQ", icon: ListChecks },
  notes: { label: "Notes", icon: NotebookPen },
  flashcards: { label: "Flashcards", icon: GraduationCap },
  quiz: { label: "Quiz", icon: BookOpenCheck },
  ask: { label: "Q&A", icon: MessageSquareText },
};

export default function HistoryPage() {
  const [items, setItems] = React.useState<SavedItem[]>([]);
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState<SavedItem | null>(null);

  const refresh = React.useCallback(() => setItems(loadHistory()), []);

  React.useEffect(() => {
    refresh();
    window.addEventListener("csa:history-changed", refresh);
    return () => window.removeEventListener("csa:history-changed", refresh);
  }, [refresh]);

  const filtered = items.filter((i) =>
    i.title.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div>
      <PageHeader
        icon={HistoryIcon}
        title="History"
        description="Your saved MCQ sessions, notes, flashcard decks, quizzes and Q&A threads."
        action={
          items.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm("Delete all saved items? This cannot be undone.")) {
                  clearHistory();
                  toast.success("History cleared");
                }
              }}
            >
              <Trash2 className="h-4 w-4" /> Clear all
            </Button>
          ) : undefined
        }
      />

      {items.length > 0 && (
        <div className="relative mb-4 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved items…"
            className="pl-9"
          />
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          <HistoryIcon className="mb-2 h-8 w-8 opacity-50" />
          Nothing saved yet. Use the “Save to history” button in any tool.
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">No items match “{query}”.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((item) => {
            const meta = KIND_META[item.kind];
            const Icon = meta.icon;
            return (
              <Card
                key={item.id}
                className="cursor-pointer transition-all hover:border-primary/40 hover:shadow-md"
                onClick={() => setSelected(item)}
              >
                <CardContent className="flex items-start gap-3 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{meta.label}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(item.createdAt)}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate font-medium">{item.title}</h3>
                    <p className="truncate text-xs text-muted-foreground">
                      {summarise(item)}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteItem(item.id);
                      toast.success("Deleted");
                    }}
                    aria-label="Delete"
                    className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.title}</DialogTitle>
              </DialogHeader>
              <div className="py-2">
                <SavedDetail item={selected} />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function summarise(item: SavedItem): string {
  switch (item.kind) {
    case "mcq":
      return `${item.answers.length} answer(s)`;
    case "notes":
      return item.markdown.replace(/[#*`>-]/g, "").slice(0, 80);
    case "flashcards":
      return `${item.cards.length} cards`;
    case "quiz":
      return item.score
        ? `Score ${item.score.correct}/${item.score.total}`
        : `${item.questions.length} questions`;
    case "ask":
      return item.turns.find((t) => t.role === "user")?.content.slice(0, 80) || "";
  }
}

function SavedDetail({ item }: { item: SavedItem }) {
  switch (item.kind) {
    case "notes":
      return (
        <div>
          <div className="mb-3 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(item.markdown);
                toast.success("Copied");
              }}
            >
              <Copy className="h-4 w-4" /> Copy
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadTextFile(`${item.title}.md`, item.markdown)}
            >
              <Download className="h-4 w-4" /> .md
            </Button>
          </div>
          <Markdown>{item.markdown}</Markdown>
        </div>
      );
    case "mcq":
      return (
        <div className="space-y-3">
          {item.answers.map((a, i) => (
            <div key={i} className="rounded-lg border p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="flex h-7 min-w-7 items-center justify-center rounded bg-primary px-2 text-sm font-bold text-primary-foreground">
                  {a.correctOption}
                </span>
                <ConfidenceBadge level={a.confidence} />
              </div>
              {a.questionText && (
                <p className="text-sm font-medium">{a.questionText}</p>
              )}
              <div className="mt-1 text-sm">
                <Markdown>{a.explanation}</Markdown>
              </div>
            </div>
          ))}
        </div>
      );
    case "flashcards":
      return (
        <div className="space-y-2">
          {item.cards.map((c) => (
            <div key={c.id} className="rounded-lg border p-3 text-sm">
              <div className="font-medium">
                <Markdown>{c.front}</Markdown>
              </div>
              <div className="mt-1 text-muted-foreground">
                <Markdown>{c.back}</Markdown>
              </div>
            </div>
          ))}
        </div>
      );
    case "quiz":
      return (
        <div className="space-y-3">
          {item.score && (
            <p className="text-sm font-medium">
              Score: {item.score.correct}/{item.score.total}
            </p>
          )}
          {item.questions.map((q, i) => (
            <div key={q.id} className="rounded-lg border p-3 text-sm">
              <div className="font-medium">
                {i + 1}. <Markdown>{q.question}</Markdown>
              </div>
              <p className="mt-1 text-emerald-600 dark:text-emerald-400">
                Correct: {q.correctOption}
              </p>
              <div className="mt-1 text-muted-foreground">
                <Markdown>{q.explanation}</Markdown>
              </div>
            </div>
          ))}
        </div>
      );
    case "ask":
      return (
        <div className="space-y-3">
          {item.turns.map((t, i) => (
            <div
              key={i}
              className={
                t.role === "user"
                  ? "rounded-lg bg-primary/5 p-3 text-sm"
                  : "rounded-lg border p-3 text-sm"
              }
            >
              <p className="mb-1 text-xs font-medium uppercase text-muted-foreground">
                {t.role}
              </p>
              {t.role === "user" ? (
                <p className="whitespace-pre-wrap">{t.content}</p>
              ) : (
                <Markdown>{t.content}</Markdown>
              )}
            </div>
          ))}
        </div>
      );
  }
}
