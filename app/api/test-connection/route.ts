import { NextResponse } from "next/server";
import { chat } from "@/lib/ai";
import { errorResponse, parseBase } from "@/lib/api-helpers";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { provider, apiKey, model } = parseBase(body);

    const reply = await chat({
      provider,
      apiKey,
      model,
      temperature: 0,
      maxTokens: 16,
      messages: [
        {
          role: "user",
          content: "Reply with exactly the word: OK",
        },
      ],
    });

    return NextResponse.json({
      ok: true,
      message: `Connected to ${provider} (${model}). Model replied: "${reply.trim().slice(0, 40)}".`,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
