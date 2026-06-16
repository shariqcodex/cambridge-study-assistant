import { NextResponse } from "next/server";
import { chat, extractJson, AiError } from "@/lib/ai";
import { errorResponse, parseBase } from "@/lib/api-helpers";
import { chunkText } from "@/lib/pdf";
import type { Flashcard } from "@/lib/types";
import { uid } from "@/lib/utils";

export const runtime = "nodejs";

function systemPrompt(count: number) {
  return `You are a Cambridge tutor creating revision flashcards from the provided material.

Create up to ${count} concise question→answer flashcards covering the most important facts, definitions and concepts.

Respond with STRICT JSON only (no prose, no code fences):
{
  "cards": [
    { "front": "<question or term>", "back": "<concise answer; use $...$ LaTeX for maths>" }
  ]
}
Keep fronts short and specific. Keep backs accurate and concise. Output ONLY the JSON object.`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const base = parseBase(body);
    const text: string = typeof body.text === "string" ? body.text : "";
    const count = Math.min(Math.max(Number(body.count) || 12, 1), 30);

    if (!text.trim()) {
      throw new AiError("Provide notes or text to turn into flashcards.", 400);
    }

    const source = chunkText(text, 12000)[0];

    const raw = await chat({
      provider: base.provider,
      apiKey: base.apiKey,
      model: base.model,
      temperature: 0.4,
      maxTokens: 4096,
      jsonMode: true,
      messages: [
        { role: "system", content: systemPrompt(count) },
        { role: "user", content: `Material:\n\n${source}` },
      ],
    });

    const parsed = extractJson<{ cards: Omit<Flashcard, "id">[] }>(raw);
    const cards: Flashcard[] = (parsed.cards || []).map((c) => ({
      ...c,
      id: uid(),
    }));
    if (cards.length === 0) {
      throw new AiError("Could not generate flashcards from this text.", 422);
    }

    return NextResponse.json({ cards });
  } catch (err) {
    return errorResponse(err);
  }
}
