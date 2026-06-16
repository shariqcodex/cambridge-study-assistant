import "server-only";
import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/index";
import {
  PROVIDER_DEFAULTS,
  type ChatMessage,
  type Provider,
} from "@/lib/types";

const BASE_URLS: Record<Provider, string> = {
  openai: "https://api.openai.com/v1",
  groq: "https://api.groq.com/openai/v1",
};

export interface AiCallOptions {
  provider: Provider;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export class AiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
    this.name = "AiError";
  }
}

/** True if any user message contains an image part. */
export function messagesContainImages(messages: ChatMessage[]): boolean {
  return messages.some(
    (m) =>
      Array.isArray(m.content) &&
      m.content.some((p) => p.type === "image_url"),
  );
}

function makeClient(provider: Provider, apiKey: string): OpenAI {
  return new OpenAI({ apiKey, baseURL: BASE_URLS[provider] });
}

/**
 * Resolve the API key: explicit key wins, otherwise fall back to env var so the
 * app can run without pasting a key in Settings.
 */
export function resolveApiKey(provider: Provider, supplied?: string): string {
  const trimmed = supplied?.trim();
  if (trimmed) return trimmed;
  const fromEnv =
    provider === "openai" ? process.env.OPENAI_API_KEY : process.env.GROQ_API_KEY;
  if (fromEnv?.trim()) return fromEnv.trim();
  throw new AiError(
    `No API key provided for ${PROVIDER_DEFAULTS[provider].label}. Add one in Settings or set the env var.`,
    400,
  );
}

/**
 * Core chat call. Works for both OpenAI and Groq since both expose an
 * OpenAI-compatible Chat Completions API — only the baseURL differs.
 */
export async function chat(opts: AiCallOptions): Promise<string> {
  const { provider, messages } = opts;
  const apiKey = resolveApiKey(provider, opts.apiKey);
  const model = opts.model?.trim() || PROVIDER_DEFAULTS[provider].textModel;

  // Guard: image content needs a vision-capable model.
  if (messagesContainImages(messages) && provider === "groq") {
    const looksTextOnly =
      /llama-3\.[13]-|gpt-oss|gemma|guard|whisper/i.test(model) &&
      !/vision|scout|maverick|llama-4/i.test(model);
    if (looksTextOnly) {
      throw new AiError(
        `The selected Groq model "${model}" cannot process images. Switch to a Groq vision model (e.g. "${PROVIDER_DEFAULTS.groq.visionModel}") in Settings, or use OpenAI for image tasks.`,
        400,
      );
    }
  }

  const client = makeClient(provider, apiKey);

  try {
    const completion = await client.chat.completions.create({
      model,
      messages: messages as ChatCompletionMessageParam[],
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens ?? 4096,
      ...(opts.jsonMode
        ? { response_format: { type: "json_object" as const } }
        : {}),
    });
    const text = completion.choices[0]?.message?.content ?? "";
    if (!text) throw new AiError("The model returned an empty response.", 502);
    return text;
  } catch (err: unknown) {
    if (err instanceof AiError) throw err;
    // Surface OpenAI SDK errors with a useful status + message.
    const anyErr = err as { status?: number; message?: string; error?: { message?: string } };
    const status = anyErr.status ?? 500;
    const message =
      anyErr.error?.message || anyErr.message || "Unknown error calling the AI provider.";
    throw new AiError(message, status);
  }
}

/**
 * Parse a JSON object out of a model response, tolerating code fences and
 * surrounding prose.
 */
export function extractJson<T = unknown>(raw: string): T {
  let text = raw.trim();
  // Strip ```json ... ``` fences if present.
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  try {
    return JSON.parse(text) as T;
  } catch {
    // Last resort: grab the first {...} or [...] block.
    const objMatch = text.match(/[{[][\s\S]*[}\]]/);
    if (objMatch) {
      return JSON.parse(objMatch[0]) as T;
    }
    throw new AiError("Could not parse a structured response from the AI.", 502);
  }
}
