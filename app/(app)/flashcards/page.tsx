"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorAlert, NoKeyHint } from "@/components/feedback";
import { SaveDialog } from "@/components/save-dialog";
import { useSettings } from "@/lib/use-settings";
import { callApi } from "@/lib/client-api";
import { saveItem } from "@/lib/storage";
import { uid } from "@/lib/utils";
import type { Flashcard } from "@/lib/types";

export default function FlashcardsPage() {
  const { settings } = useSettings();
  const [text, setText] = React.useState("");
  const [count, setCount] = React.useState(12);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [cards, setCards] = React.useState<Flashcard[] | null>(null);

  async function generate() {
    if (!text.trim()) {
      toast.error("Paste some notes or text first");
      return;
    }
    setLoading(true);
    setError("");
    setCards(null);
    try {
      const data = await callApi<{ cards: Flashcard[] }>(
        "flashcards",
        settings,
        { text, count },
      );
      setCards(data.cards);
      toast.success(`Generated ${data.cards.length} cards`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function save(title: string) {
    if (!cards) return;
    saveItem({
      id: uid(),
      kind: "flashcards",
      title,
      createdAt: Date.now(),
      cards,
    });
  }

  return (
    <div>
      <PageHeader
        icon={GraduationCap}
        title="Flashcards"
        description="Turn notes or any text into question→answer flashcards, then review them with a flip-card stepper."
      />
      <NoKeyHint />

      {!cards && (
        <div className="grid max-w-2xl gap-4">
          <div className="space-y-2">
            <Label htmlFor="fc-text">Source notes / text</Label>
            <Textarea
              id="fc-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste the notes or text you want to memorise…"
              className="min-h-[200px]"
            />
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="fc-count">Number of cards</Label>
              <Input
                id="fc-count"
                type="number"
                min={1}
                max={30}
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
                  <Sparkles className="h-4 w-4" /> Generate flashcards
                </>
              )}
            </Button>
          </div>
          {error && <ErrorAlert message={error} />}
          {loading && (
            <Skeleton className="h-64 w-full max-w-md rounded-2xl" />
          )}
        </div>
      )}

      {cards && cards.length > 0 && (
        <FlashcardReview
          cards={cards}
          onReset={() => {
            setCards(null);
            setError("");
          }}
          onSave={save}
        />
      )}
    </div>
  );
}

function FlashcardReview({
  cards,
  onReset,
  onSave,
}: {
  cards: Flashcard[];
  onReset: () => void;
  onSave: (title: string) => void;
}) {
  const [index, setIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);

  const card = cards[index];

  const go = (delta: number) => {
    setFlipped(false);
    setIndex((i) => Math.min(Math.max(i + delta, 0), cards.length - 1));
  };

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards.length]);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">
          Card {index + 1} of {cards.length}
        </span>
        <div className="flex gap-2">
          <SaveDialog
            defaultTitle={`Flashcards — ${new Date().toLocaleDateString()}`}
            onSave={onSave}
          />
          <Button variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="h-4 w-4" /> New deck
          </Button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${((index + 1) / cards.length) * 100}%` }}
        />
      </div>

      {/* Flip card */}
      <div
        className="[perspective:1200px]"
        onClick={() => setFlipped((f) => !f)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter") setFlipped((f) => !f);
        }}
      >
        <div
          className="relative h-72 w-full cursor-pointer transition-transform duration-500 [transform-style:preserve-3d]"
          style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
        >
          {/* Front */}
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border bg-card p-6 text-center shadow-sm [backface-visibility:hidden]">
            <span className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Question
            </span>
            <div className="text-lg font-medium">
              <Markdown>{card.front}</Markdown>
            </div>
            <span className="absolute bottom-3 text-xs text-muted-foreground">
              Click or press Space to flip
            </span>
          </div>
          {/* Back */}
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border bg-primary/5 p-6 text-center shadow-sm [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <span className="mb-3 text-xs font-medium uppercase tracking-wide text-primary">
              Answer
            </span>
            <div className="overflow-y-auto">
              <Markdown>{card.back}</Markdown>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={() => go(-1)}
          disabled={index === 0}
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        <Button variant="ghost" onClick={() => setFlipped((f) => !f)}>
          Flip
        </Button>
        <Button
          variant="outline"
          onClick={() => go(1)}
          disabled={index === cards.length - 1}
        >
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
