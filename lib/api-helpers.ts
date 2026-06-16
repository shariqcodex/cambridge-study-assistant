import "server-only";
import { NextResponse } from "next/server";
import { AiError } from "@/lib/ai";
import { PROVIDER_DEFAULTS, type Provider } from "@/lib/types";

export interface BaseRequestBody {
  provider: Provider;
  apiKey: string;
  model: string;
  visionModel: string;
}

export function parseBase(body: Record<string, unknown>): BaseRequestBody {
  const provider = (body.provider as Provider) || "openai";
  if (provider !== "openai" && provider !== "groq" && provider !== "gemini") {
    throw new AiError("Invalid provider.", 400);
  }
  return {
    provider,
    apiKey: typeof body.apiKey === "string" ? body.apiKey : "",
    model:
      typeof body.model === "string" && body.model.trim()
        ? body.model.trim()
        : PROVIDER_DEFAULTS[provider].textModel,
    visionModel:
      typeof body.visionModel === "string" && body.visionModel.trim()
        ? body.visionModel.trim()
        : PROVIDER_DEFAULTS[provider].visionModel,
  };
}

/** Turn any thrown error into a JSON response with an appropriate status. */
export function errorResponse(err: unknown): NextResponse {
  if (err instanceof AiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message =
    err instanceof Error ? err.message : "Unexpected server error.";
  return NextResponse.json({ error: message }, { status: 500 });
}
