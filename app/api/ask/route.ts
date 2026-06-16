import { NextResponse } from "next/server";
import { chat, AiError } from "@/lib/ai";
import { errorResponse, parseBase } from "@/lib/api-helpers";
import type {
  ChatImagePart,
  ChatMessage,
  ChatTextPart,
  ChatTurn,
} from "@/lib/types";

export const runtime = "nodejs";

const SYSTEM = `You are an expert Cambridge IGCSE / O Level / AS & A Level tutor.
Give clear, accurate, exam-style worked answers suitable for a student.

Guidelines:
- Structure answers with short headings or numbered steps where helpful.
- Show your reasoning / working, then state the final answer clearly.
- Use proper subject terminology and, where relevant, note how marks would be awarded.
- Use LaTeX for all maths, physics and chemistry notation: inline with $...$ and display with $$...$$.
- Be concise but complete. Use markdown (lists, bold, tables) for readability.
- If the question is unclear, state your assumptions briefly, then answer.`;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const base = parseBase(body);
    const turns: ChatTurn[] = Array.isArray(body.turns) ? body.turns : [];

    if (turns.length === 0) {
      throw new AiError("No question provided.", 400);
    }

    const hasImages = turns.some((t) => t.images && t.images.length > 0);
    const model = hasImages ? base.visionModel : base.model;

    const messages: ChatMessage[] = [{ role: "system", content: SYSTEM }];
    for (const turn of turns) {
      if (turn.role === "user" && turn.images && turn.images.length > 0) {
        const parts: (ChatTextPart | ChatImagePart)[] = [
          { type: "text", text: turn.content || "Please answer the question shown in the image." },
          ...turn.images.map(
            (url): ChatImagePart => ({ type: "image_url", image_url: { url } }),
          ),
        ];
        messages.push({ role: "user", content: parts });
      } else {
        messages.push({ role: turn.role, content: turn.content });
      }
    }

    const reply = await chat({
      provider: base.provider,
      apiKey: base.apiKey,
      model,
      temperature: 0.4,
      maxTokens: 4096,
      messages,
    });

    return NextResponse.json({ reply, modelUsed: model });
  } catch (err) {
    return errorResponse(err);
  }
}
