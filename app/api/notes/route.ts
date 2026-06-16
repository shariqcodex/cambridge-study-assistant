import { NextResponse } from "next/server";
import { chat, AiError } from "@/lib/ai";
import { errorResponse, parseBase } from "@/lib/api-helpers";
import { chunkText, extractPdfText } from "@/lib/pdf";
import type { Provider } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

type Detail = "brief" | "standard" | "detailed";

const DETAIL_INSTRUCTIONS: Record<Detail, string> = {
  brief:
    "Produce a tight summary: 1 short intro line, the 5-8 most important key points as bullets, and 3-5 key definitions. Keep it skimmable.",
  standard:
    "Produce well-organised revision notes: headings for each main topic, concise bullet points under each, a 'Key definitions' section, and a short summary at the end.",
  detailed:
    "Produce thorough revision notes: clear headings and sub-headings, detailed bullet points, worked relationships/formulas, a comprehensive 'Key definitions' section, common exam pitfalls, and a summary.",
};

function systemPrompt(subject: string, detail: Detail) {
  return `You are an expert Cambridge examiner creating revision notes for a student.${
    subject ? ` The subject is ${subject}.` : ""
  }
${DETAIL_INSTRUCTIONS[detail]}

Output clean GitHub-flavoured Markdown only (no code fences around the whole thing). Use:
- "#"/"##"/"###" headings
- bullet lists for key points
- **bold** for key terms
- LaTeX for any maths/chemistry: inline $...$ and display $$...$$
Do not invent facts that are not supported by the source text.`;
}

async function summariseChunk(
  base: ReturnType<typeof parseBase>,
  chunk: string,
  subject: string,
) {
  return chat({
    provider: base.provider,
    apiKey: base.apiKey,
    model: base.model,
    temperature: 0.3,
    maxTokens: 2048,
    messages: [
      {
        role: "system",
        content:
          "Condense the following source text into dense, factual bullet-point notes preserving all key facts, definitions and formulas. Use LaTeX for maths. Markdown only.",
      },
      { role: "user", content: `${subject ? `Subject: ${subject}\n\n` : ""}${chunk}` },
    ],
  });
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let provider: Provider = "openai",
      apiKey = "",
      model = "",
      visionModel = "";
    let sourceText = "";
    let detail: Detail = "standard";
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
      visionModel = base.visionModel;
      detail = (form.get("detail") as Detail) || "standard";
      subject = (form.get("subject") as string) || "";

      const file = form.get("file");
      const pasted = (form.get("text") as string) || "";
      if (file && file instanceof File) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const { text } = await extractPdfText(buffer);
        sourceText = text;
        if (!sourceText.trim()) {
          throw new AiError(
            "No text could be extracted from this PDF. It may be a scanned/image-only document — try a text-based PDF or use the MCQ/Ask tools with an image instead.",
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
      visionModel = base.visionModel;
      detail = (body.detail as Detail) || "standard";
      subject = (body.subject as string) || "";
      sourceText = typeof body.text === "string" ? body.text : "";
      if (!sourceText.trim()) throw new AiError("No text provided.", 400);
    }

    const base = { provider, apiKey, model, visionModel } as ReturnType<
      typeof parseBase
    >;

    const chunks = chunkText(sourceText, 12000);
    let condensed = sourceText;

    // Map step: condense each chunk if the document is long.
    if (chunks.length > 1) {
      const limited = chunks.slice(0, 8); // safety cap
      const partials: string[] = [];
      for (const chunk of limited) {
        partials.push(await summariseChunk(base, chunk, subject));
      }
      condensed = partials.join("\n\n");
    }

    // Reduce step: produce the final notes at the requested detail level.
    const markdown = await chat({
      provider,
      apiKey,
      model,
      temperature: 0.35,
      maxTokens: 4096,
      messages: [
        { role: "system", content: systemPrompt(subject, detail) },
        {
          role: "user",
          content: `Create revision notes from the following material:\n\n${condensed}`,
        },
      ],
    });

    return NextResponse.json({ markdown, chunks: chunks.length });
  } catch (err) {
    return errorResponse(err);
  }
}
