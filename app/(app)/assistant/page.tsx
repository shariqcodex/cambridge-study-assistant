"use client";

import * as React from "react";
import {
  Bot,
  ImageIcon,
  ImagePlus,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ErrorAlert, NoKeyHint } from "@/components/feedback";
import { SaveDialog } from "@/components/save-dialog";
import { useSettings } from "@/lib/use-settings";
import { callApi, fileToDataUrl, streamApi } from "@/lib/client-api";
import { PROVIDER_DEFAULTS } from "@/lib/types";
import {
  loadAssistantThread,
  saveAssistantThread,
  saveItem,
} from "@/lib/storage";
import { uid, cn } from "@/lib/utils";
import type { ChatTurn } from "@/lib/types";

export default function AssistantPage() {
  const { settings } = useSettings();
  const [turns, setTurns] = React.useState<ChatTurn[]>([]);
  const [input, setInput] = React.useState("");
  const [pending, setPending] = React.useState<File[]>([]);
  const [streaming, setStreaming] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [mode, setMode] = React.useState<"chat" | "image">("chat");
  // "free" = Pollinations (no key); "provider" = OpenAI/Gemini (paid).
  const [imageEngine, setImageEngine] = React.useState<"free" | "provider">(
    "free",
  );
  const endRef = React.useRef<HTMLDivElement>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  // The paid provider engine is only offered for providers that can generate.
  const providerCanGenerate =
    PROVIDER_DEFAULTS[settings.provider].imageModel !== "";

  // Restore the saved conversation on first load.
  React.useEffect(() => {
    setTurns(loadAssistantThread());
  }, []);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, streaming]);

  function persist(next: ChatTurn[]) {
    setTurns(next);
    saveAssistantThread(next);
  }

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
    persist(nextTurns);
    setInput("");
    setPending([]);
    setLoading(true);
    setStreaming("");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const full = await streamApi(
        "chat",
        settings,
        { turns: nextTurns },
        (sofar) => setStreaming(sofar),
        controller.signal,
      );
      persist([...nextTurns, { role: "assistant", content: full }]);
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        // Keep whatever streamed so far as the assistant turn.
        const partial = streaming?.trim();
        if (partial) {
          persist([...nextTurns, { role: "assistant", content: partial }]);
        }
      } else {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      }
    } finally {
      setLoading(false);
      setStreaming(null);
      abortRef.current = null;
    }
  }

  async function generateImg() {
    const prompt = input.trim();
    if (!prompt) return;
    setError("");
    const userTurn: ChatTurn = { role: "user", content: prompt };
    const nextTurns = [...turns, userTurn];
    persist(nextTurns);
    setInput("");
    setLoading(true);
    const engine =
      imageEngine === "provider" && providerCanGenerate ? "provider" : "free";
    try {
      const data = await callApi<{ image: string }>(
        "generate-image",
        settings,
        { prompt, engine },
      );
      const via =
        engine === "free"
          ? "Flux (free)"
          : PROVIDER_DEFAULTS[settings.provider].label;
      persist([
        ...nextTurns,
        {
          role: "assistant",
          content: `Here's the image I generated for: _${prompt}_ · via ${via}`,
          images: [data.image],
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image generation failed.");
    } finally {
      setLoading(false);
    }
  }

  function submit() {
    if (loading) return;
    if (mode === "image") generateImg();
    else send();
  }

  function stop() {
    abortRef.current?.abort();
  }

  function newChat() {
    if (loading) stop();
    persist([]);
    setError("");
    setInput("");
    setPending([]);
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

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      <PageHeader
        icon={Bot}
        title="AI Assistant"
        description="A general-purpose AI chat assistant. Ask anything — your conversation is saved on this device until you start a new chat."
        action={
          turns.length > 0 ? (
            <div className="flex gap-2">
              <SaveDialog
                defaultTitle={firstUserText(turns) || "Chat"}
                onSave={save}
              />
              <Button variant="ghost" size="sm" onClick={newChat}>
                <Trash2 className="h-4 w-4" /> New chat
              </Button>
            </div>
          ) : undefined
        }
      />
      <NoKeyHint />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border bg-card">
        {turns.length === 0 && streaming === null ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-sm text-muted-foreground">
            <Bot className="mb-2 h-10 w-10 opacity-50" />
            <p className="font-medium text-foreground">How can I help?</p>
            <p className="mt-1 max-w-sm">
              Ask me anything — explanations, writing, code, planning, or study
              help. Attach an image if you like.
            </p>
          </div>
        ) : (
          <div className="space-y-4 p-4">
            {turns.map((turn, i) => (
              <ChatBubble key={i} turn={turn} />
            ))}
            {streaming !== null && (
              <ChatBubble
                turn={{ role: "assistant", content: streaming }}
                streaming
              />
            )}
            {loading && mode === "image" && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating image…
                </div>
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
        {/* Mode toggle */}
        <div className="mb-2 flex items-center gap-1">
          <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-medium">
            <button
              onClick={() => setMode("chat")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors",
                mode === "chat"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <MessageSquare className="h-3.5 w-3.5" /> Chat
            </button>
            <button
              onClick={() => setMode("image")}
              title="Generate an image from a prompt"
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors",
                mode === "image"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ImageIcon className="h-3.5 w-3.5" /> Image
            </button>
          </div>
          {mode === "image" && (
            <div className="ml-1 inline-flex rounded-lg bg-muted p-0.5 text-[11px] font-medium">
              <button
                onClick={() => setImageEngine("free")}
                className={cn(
                  "rounded-md px-2 py-0.5 transition-colors",
                  imageEngine === "free"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Free (Flux)
              </button>
              {providerCanGenerate && (
                <button
                  onClick={() => setImageEngine("provider")}
                  className={cn(
                    "rounded-md px-2 py-0.5 transition-colors",
                    imageEngine === "provider"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {PROVIDER_DEFAULTS[settings.provider].label} (paid)
                </button>
              )}
            </div>
          )}
        </div>
        {pending.length > 0 && mode === "chat" && (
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
          {mode === "chat" && (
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
          )}
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              mode === "image"
                ? "Describe the image to create…"
                : "Message the assistant…"
            }
            className="max-h-40 min-h-[40px] flex-1 resize-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
          {loading && mode === "chat" ? (
            <Button
              onClick={stop}
              variant="secondary"
              size="icon"
              className="h-10 w-10 shrink-0"
              aria-label="Stop"
            >
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              onClick={submit}
              disabled={
                loading ||
                (mode === "image"
                  ? !input.trim()
                  : !input.trim() && pending.length === 0)
              }
              size="icon"
              className="h-10 w-10 shrink-0"
              aria-label={mode === "image" ? "Generate image" : "Send"}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === "image" ? (
                <Sparkles className="h-4 w-4" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          )}
        </div>
        <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">
          {mode === "image"
            ? "Enter to generate · creates an image from your description"
            : "Enter to send · Shift+Enter for a new line · responses stream live"}
        </p>
      </div>
    </div>
  );
}

function ChatBubble({
  turn,
  streaming,
}: {
  turn: ChatTurn;
  streaming?: boolean;
}) {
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
        ) : turn.content ? (
          <Markdown>{turn.content}</Markdown>
        ) : (
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
          </span>
        )}
        {streaming && turn.content && (
          <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-current align-middle" />
        )}
      </div>
    </div>
  );
}

function firstUserText(turns: ChatTurn[]): string {
  const t = turns.find((x) => x.role === "user" && x.content.trim());
  return t ? t.content.slice(0, 60) : "";
}
