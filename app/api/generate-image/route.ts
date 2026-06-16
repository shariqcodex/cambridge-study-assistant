import { NextResponse } from "next/server";
import { generateImage, generateImageFree, AiError } from "@/lib/ai";
import { errorResponse, parseBase } from "@/lib/api-helpers";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const prompt = typeof body.prompt === "string" ? body.prompt : "";
    // "free" => Pollinations (no key/billing); "provider" => OpenAI/Gemini.
    const engine = body.engine === "provider" ? "provider" : "free";

    if (!prompt.trim()) {
      throw new AiError("Describe the image you want to create.", 400);
    }

    if (engine === "free") {
      const image = await generateImageFree(prompt);
      return NextResponse.json({ image, engine: "free" });
    }

    const base = parseBase(body);
    const imageModel =
      typeof body.imageModel === "string" ? body.imageModel : undefined;
    const image = await generateImage({
      provider: base.provider,
      apiKey: base.apiKey,
      model: imageModel,
      prompt,
    });
    return NextResponse.json({ image, engine: "provider" });
  } catch (err) {
    return errorResponse(err);
  }
}
