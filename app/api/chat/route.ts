import { streamChat, AiError } from "@/lib/ai";
import { errorResponse, parseBase } from "@/lib/api-helpers";
import type {
  ChatImagePart,
  ChatMessage,
  ChatTextPart,
  ChatTurn,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM = `You are a helpful, knowledgeable and friendly AI assistant, similar to Claude.
Answer clearly, accurately and conversationally. You can help with anything — explaining ideas,
writing, brainstorming, coding, planning, and of course studying.

- Use Markdown for structure (headings, lists, tables, code blocks) when it helps.
- Use LaTeX for any maths or science: inline $...$ and display $$...$$.
- If you are unsure, say so rather than inventing facts.
- Keep responses focused and appropriately concise.`;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const base = parseBase(body);
    const turns: ChatTurn[] = Array.isArray(body.turns) ? body.turns : [];

    if (turns.length === 0) {
      throw new AiError("No message provided.", 400);
    }

    const hasImages = turns.some((t) => t.images && t.images.length > 0);
    const model = hasImages ? base.visionModel : base.model;

    const messages: ChatMessage[] = [{ role: "system", content: SYSTEM }];
    for (const turn of turns) {
      if (turn.role === "user" && turn.images && turn.images.length > 0) {
        const parts: (ChatTextPart | ChatImagePart)[] = [
          {
            type: "text",
            text: turn.content || "Please look at the attached image(s).",
          },
          ...turn.images.map(
            (url): ChatImagePart => ({ type: "image_url", image_url: { url } }),
          ),
        ];
        messages.push({ role: "user", content: parts });
      } else {
        messages.push({ role: turn.role, content: turn.content });
      }
    }

    const iterable = await streamChat({
      provider: base.provider,
      apiKey: base.apiKey,
      model,
      temperature: 0.6,
      maxTokens: 4096,
      messages,
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of iterable) {
            controller.enqueue(encoder.encode(chunk));
          }
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "stream interrupted";
          controller.enqueue(encoder.encode(`\n\n_[Error: ${message}]_`));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
