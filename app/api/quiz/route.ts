import { NextResponse } from "next/server";
import { chat, extractJson, AiError } from "@/lib/ai";
import { errorResponse, parseBase } from "@/lib/api-helpers";
import { chunkText, extractPdfText } from "@/lib/pdf";
import type { QuizQuestion, Provider } from "@/lib/types";
import { uid } from "@/lib/utils";

export const runtime = "nodejs";
export const maxDuration = 60;

function systemPrompt(count: number, subject: string) {
  return `You are a Cambridge examiner writing NEW multiple-choice practice questions${
    subject ? ` for ${subject}` : ""
  } based strictly on the provided material.

Create exactly ${count} multiple-choice questions. Each must have 4 options (A-D), exactly one correct.

Respond with STRICT JSON only (no prose, no code fences):
{
  "questions": [
    {
      "question": "<question text; use $...$ LaTeX for maths>",
      "options": [
        { "letter": "A", "text": "..." },
        { "letter": "B", "text": "..." },
        { "letter": "C", "text": "..." },
        { "letter": "D", "text": "..." }
      ],
      "correctOption": "A",
      "explanation": "<why the correct option is right; LaTeX where useful>"
    }
  ]
}
Vary difficulty. Make distractors plausible. Output ONLY the JSON object.`;
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let provider: Provider = "openai",
      apiKey = "",
      model = "";
    let sourceText = "";
    let count = 5;
    let subject = "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const base = parseBase({
        provider: form.get("provider"),
        apiKey: form.get("apiKey"),
        model: form.get("model"),
        visionModel: form.get("visionModel"),
      });
      provider = base.provider;
      apiKey = base.apiKey;
      model = base.model;
      count = Math.min(Math.max(Number(form.get("count")) || 5, 1), 15);
      subject = (form.get("subject") as string) || "";

      const file = form.get("file");
      const pasted = (form.get("text") as string) || "";
      if (file && file instanceof File) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const { text } = await extractPdfText(buffer);
        sourceText = text;
        if (!sourceText.trim()) {
          throw new AiError(
            "No text could be extracted from this PDF (it may be scanned/image-only).",
            422,
          );
        }
      } else if (pasted.trim()) {
        sourceText = pasted;
      } else {
        throw new AiError("Upload a PDF or paste some text.", 400);
      }
    } else {
      const body = await req.json();
      const base = parseBase(body);
      provider = base.provider;
      apiKey = base.apiKey;
      model = base.model;
      count = Math.min(Math.max(Number(body.count) || 5, 1), 15);
      subject = (body.subject as string) || "";
      sourceText = typeof body.text === "string" ? body.text : "";
      if (!sourceText.trim()) throw new AiError("No text provided.", 400);
    }

    // Keep the source within a sensible size for one generation pass.
    const source = chunkText(sourceText, 12000)[0];

    const raw = await chat({
      provider,
      apiKey,
      model,
      temperature: 0.5,
      maxTokens: 4096,
      jsonMode: true,
      messages: [
        { role: "system", content: systemPrompt(count, subject) },
        {
          role: "user",
          content: `Material to base the questions on:\n\n${source}`,
        },
      ],
    });

    const parsed = extractJson<{ questions: Omit<QuizQuestion, "id">[] }>(raw);
    const questions: QuizQuestion[] = (parsed.questions || []).map((q) => ({
      ...q,
      id: uid(),
    }));
    if (questions.length === 0) {
      throw new AiError("Could not generate questions from this material.", 422);
    }

    return NextResponse.json({ questions });
  } catch (err) {
    return errorResponse(err);
  }
}
