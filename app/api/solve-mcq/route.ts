import { NextResponse } from "next/server";
import { chat, extractJson, AiError } from "@/lib/ai";
import { errorResponse, parseBase } from "@/lib/api-helpers";
import { extractPdfText } from "@/lib/pdf";
import type {
  ChatContent,
  ChatImagePart,
  ChatTextPart,
  McqAnswer,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM = `You are an expert Cambridge IGCSE / O Level / AS & A Level examiner and tutor.
You solve multiple-choice questions across Biology, Chemistry, Physics, Maths, Economics, Business and more.

For EVERY multiple-choice question you find (in the provided images and/or text), determine the single correct option.

Respond with STRICT JSON only — no prose, no code fences — of the form:
{
  "answers": [
    {
      "questionNumber": 1,
      "questionText": "<the question stem, briefly>",
      "correctOption": "<the option letter, e.g. A/B/C/D>",
      "justification": "<one concise sentence on why it is correct>",
      "explanation": "<a clear step-by-step explanation; use $...$ / $$...$$ LaTeX for any maths or chemistry>",
      "confidence": "High" | "Medium" | "Low"
    }
  ]
}

Rules:
- Use "Low" confidence if the image is unclear or the question is ambiguous, "Medium" if reasonably sure, "High" if certain.
- If there are multiple questions, include one object per question, in order.
- Render formulas, equations and units with LaTeX inside the explanation.
- Output ONLY the JSON object.`;

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";

    let base: ReturnType<typeof parseBase>;
    let text = "";
    const imageDataUrls: string[] = [];
    let pdfText = "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      base = parseBase({
        provider: form.get("provider"),
        apiKey: form.get("apiKey"),
        model: form.get("model"),
        visionModel: form.get("visionModel"),
      });
      text = (form.get("text") as string) || "";

      const files = form.getAll("files").filter((f): f is File => f instanceof File);
      for (const file of files) {
        const buffer = Buffer.from(await file.arrayBuffer());
        if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
          const { text: t } = await extractPdfText(buffer);
          if (t.trim()) pdfText += `\n\n${t}`;
        } else if (file.type.startsWith("image/")) {
          const b64 = buffer.toString("base64");
          imageDataUrls.push(`data:${file.type || "image/png"};base64,${b64}`);
        }
      }
    } else {
      const body = await req.json();
      base = parseBase(body);
      text = typeof body.text === "string" ? body.text : "";
      if (Array.isArray(body.images)) {
        for (const url of body.images) if (typeof url === "string") imageDataUrls.push(url);
      }
    }

    const combinedText = [text.trim(), pdfText.trim()].filter(Boolean).join("\n\n");

    if (!combinedText && imageDataUrls.length === 0) {
      throw new AiError("Provide a question (text, image, or PDF).", 400);
    }

    const hasImages = imageDataUrls.length > 0;
    const model = hasImages ? base.visionModel : base.model;

    const promptText =
      (combinedText
        ? `Solve the following multiple-choice question(s):\n\n${combinedText}\n\n`
        : "Solve the multiple-choice question(s) shown in the attached image(s).\n\n") +
      "Return the JSON object described in the system message.";

    let content: ChatContent;
    if (hasImages) {
      const parts: (ChatTextPart | ChatImagePart)[] = [
        { type: "text", text: promptText },
        ...imageDataUrls.map(
          (url): ChatImagePart => ({ type: "image_url", image_url: { url } }),
        ),
      ];
      content = parts;
    } else {
      content = promptText;
    }

    const raw = await chat({
      provider: base.provider,
      apiKey: base.apiKey,
      model,
      temperature: 0.1,
      maxTokens: 4096,
      jsonMode: !hasImages,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content },
      ],
    });

    const parsed = extractJson<{ answers: McqAnswer[] }>(raw);
    const answers = Array.isArray(parsed.answers) ? parsed.answers : [];
    if (answers.length === 0) {
      throw new AiError("No questions could be identified in the input.", 422);
    }

    return NextResponse.json({ answers, modelUsed: model });
  } catch (err) {
    return errorResponse(err);
  }
}
