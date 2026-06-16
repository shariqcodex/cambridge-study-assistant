"use client";

import * as React from "react";
import { ImagePlus, Loader2, MessageSquareText, Send, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorAlert, NoKeyHint } from "@/components/feedback";
import { SaveDialog } from "@/components/save-dialog";
import { useSettings } from "@/lib/use-settings";
import { callApi, fileToDataUrl } from "@/lib/client-api";
import { saveItem } from "@/lib/storage";
import { uid, cn } from "@/lib/utils";
import type { ChatTurn } from "@/lib/types";

export default function AskPage() {
  const { settings } = useSettings();
  const [turns, setTurns] = React.useState<ChatTurn[]>([]);
  const [input, setInput] = React.useState("");
  const [pending, setPending] = React.useState<File[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, loading]);

  async function send() {
    if (!input.trim() && pending.length === 0) return;
    setError("");

    const images = await Promise.all(pending.map(fileToDataUrl));
    const userTurn: ChatTurn = {
      role: "user",
      content: input.trim(),
      images: images.length ? images : undefined,
    };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    setInput("");
    setPending([]);
    setLoading(true);

    try {
      const data = await callApi<{ reply: string }>("ask", settings, {
        turns: nextTurns,
      });
      setTurns([...nextTurns, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      // Roll back the optimistic user turn's "waiting" state but keep the question.
    } finally {
      setLoading(false);
    }
  }

  function save(title: string) {
    if (turns.length === 0) return;
    saveItem({
      id: uid(),
      kind: "ask",
      title,
      createdAt: Date.now(),
      turns,
    });
  }

  function reset() {
    setTurns([]);
    setError("");
    setInput("");
    setPending([]);
  }

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      <PageHeader
        icon={MessageSquareText}
        title="Ask a Question"
        description="Get exam-style worked answers. Attach a diagram or photo of a question, and ask follow-ups in the same thread."
        action={
          turns.length > 0 ? (
            <div className="flex gap-2">
              <SaveDialog
                defaultTitle={firstUserText(turns) || "Question"}
                onSave={save}
              />
              <Button variant="ghost" size="sm" onClick={reset}>
                New thread
              </Button>
            </div>
          ) : undefined
        }
      />
      <NoKeyHint />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border bg-card">
        {turns.length === 0 && !loading ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-sm text-muted-foreground">
            <MessageSquareText className="mb-2 h-8 w-8 opacity-50" />
            Ask anything — e.g. “Explain osmosis with an example” or attach a
            photo of a structured question.
          </div>
        ) : (
          <div className="space-y-4 p-4">
            {turns.map((turn, i) => (
              <ChatBubble key={i} turn={turn} />
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {error && (
        <div className="mt-3">
          <ErrorAlert message={error} />
        </div>
      )}

      {/* Composer */}
      <div className="mt-3 rounded-xl border bg-card p-3">
        {pending.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {pending.map((file, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span className="max-w-[140px] truncate">{file.name}</span>
                <button
                  onClick={() =>
                    setPending(pending.filter((_, idx) => idx !== i))
                  }
                  aria-label="Remove image"
                  className="text-muted-foreground hover:text-destructive"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <label className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md border hover:bg-accent">
            <ImagePlus className="h-5 w-5 text-muted-foreground" />
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length)
                  setPending([...pending, ...Array.from(e.target.files)]);
                e.target.value = "";
              }}
            />
          </label>
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your question…"
            className="max-h-40 min-h-[40px] flex-1 resize-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (!loading) send();
              }
            }}
          />
          <Button
            onClick={send}
            disabled={loading || (!input.trim() && pending.length === 0)}
            size="icon"
            className="h-10 w-10 shrink-0"
            aria-label="Send"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">
          Enter to send · Shift+Enter for a new line
        </p>
      </div>
    </div>
  );
}

function ChatBubble({ turn }: { turn: ChatTurn }) {
  const isUser = turn.role === "user";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-3",
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-foreground",
        )}
      >
        {turn.images && turn.images.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {turn.images.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={src}
                alt="attachment"
                className="max-h-40 rounded-lg border border-white/20"
              />
            ))}
          </div>
        )}
        {isUser ? (
          turn.content && <p className="whitespace-pre-wrap">{turn.content}</p>
        ) : (
          <Markdown>{turn.content}</Markdown>
        )}
      </div>
    </div>
  );
}

function firstUserText(turns: ChatTurn[]): string {
  const t = turns.find((x) => x.role === "user" && x.content.trim());
  return t ? t.content.slice(0, 60) : "";
}
