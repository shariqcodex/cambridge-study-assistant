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
  // Gemini exposes an OpenAI-compatible Chat Completions API.
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai/",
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

/** Throw a helpful error if images are sent to a text-only Groq model. */
function assertVisionCapable(
  provider: Provider,
  model: string,
  messages: ChatMessage[],
) {
  if (!messagesContainImages(messages) || provider !== "groq") return;
  const looksTextOnly =
    /llama-3\.[13]-|gpt-oss|gemma|guard|whisper/i.test(model) &&
    !/vision|scout|maverick|llama-4/i.test(model);
  if (looksTextOnly) {
    throw new AiError(
      `This task needs a vision model — the selected Groq model "${model}" is text-only. Switch to Google Gemini (free) or OpenAI for images, or pick a Groq vision model (e.g. "${PROVIDER_DEFAULTS.groq.visionModel}") in Settings.`,
      400,
    );
  }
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
  const envByProvider: Record<Provider, string | undefined> = {
    openai: process.env.OPENAI_API_KEY,
    groq: process.env.GROQ_API_KEY,
    gemini: process.env.GEMINI_API_KEY,
  };
  const fromEnv = envByProvider[provider];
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

  assertVisionCapable(provider, model, messages);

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
 * Streaming variant of {@link chat}. Returns an async iterable of text deltas.
 * Auth/validation errors are thrown by the initial request (before streaming),
 * so the caller can map them to an HTTP error before opening the stream.
 */
export async function streamChat(
  opts: AiCallOptions,
): Promise<AsyncIterable<string>> {
  const { provider, messages } = opts;
  const apiKey = resolveApiKey(provider, opts.apiKey);
  const model = opts.model?.trim() || PROVIDER_DEFAULTS[provider].textModel;

  assertVisionCapable(provider, model, messages);

  const client = makeClient(provider, apiKey);

  try {
    const stream = await client.chat.completions.create({
      model,
      messages: messages as ChatCompletionMessageParam[],
      temperature: opts.temperature ?? 0.5,
      max_tokens: opts.maxTokens ?? 4096,
      stream: true,
    });

    async function* iterate() {
      for await (const part of stream) {
        const delta = part.choices[0]?.delta?.content;
        if (delta) yield delta;
      }
    }
    return iterate();
  } catch (err: unknown) {
    if (err instanceof AiError) throw err;
    const anyErr = err as {
      status?: number;
      message?: string;
      error?: { message?: string };
    };
    throw new AiError(
      anyErr.error?.message || anyErr.message || "Error calling the AI provider.",
      anyErr.status ?? 500,
    );
  }
}

export interface ImageGenOptions {
  provider: Provider;
  apiKey: string;
  model?: string;
  prompt: string;
}

/**
 * Free, keyless image generation via Pollinations.AI (Flux). Requires no API
 * key or billing. Fetched server-side and returned as a base64 data URL so it
 * persists in the saved conversation.
 */
export async function generateImageFree(prompt: string): Promise<string> {
  const clean = prompt.trim();
  if (!clean) throw new AiError("Describe the image you want to create.", 400);

  const seed = Math.floor(Math.random() * 1_000_000);
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(clean)}` +
    `?width=1024&height=1024&model=flux&seed=${seed}&nofeed=true`;

  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new AiError("Could not reach the free image service. Try again.", 502);
  }
  if (!res.ok) {
    throw new AiError(
      `Free image generation failed (${res.status}). Try again or rephrase.`,
      res.status,
    );
  }
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.startsWith("image/")) {
    throw new AiError("The free image service returned an unexpected response.", 502);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return `data:${contentType};base64,${buffer.toString("base64")}`;
}

/**
 * Generate an image from a text prompt. Returns a base64 data URL.
 *
 * - OpenAI: uses the Images API (`gpt-image-1`), which returns base64.
 * - Gemini: uses the native `generateContent` endpoint with an image-output
 *   model ("Nano Banana"), reading the inline base64 image from the response.
 * - Groq: not supported (text-only models) — a clear error is thrown.
 */
export async function generateImage(opts: ImageGenOptions): Promise<string> {
  const { provider } = opts;
  const apiKey = resolveApiKey(provider, opts.apiKey);
  const prompt = opts.prompt.trim();
  if (!prompt) throw new AiError("Describe the image you want to create.", 400);

  if (provider === "groq") {
    throw new AiError(
      "Image generation isn't available on Groq. Switch to Google Gemini (free) or OpenAI in Settings.",
      400,
    );
  }

  const model = opts.model?.trim() || PROVIDER_DEFAULTS[provider].imageModel;

  if (provider === "openai") {
    const client = makeClient("openai", apiKey);
    try {
      const result = await client.images.generate({ model, prompt, n: 1 });
      const b64 = result.data?.[0]?.b64_json;
      if (!b64) throw new AiError("The model returned no image.", 502);
      return `data:image/png;base64,${b64}`;
    } catch (err: unknown) {
      if (err instanceof AiError) throw err;
      const anyErr = err as { status?: number; message?: string; error?: { message?: string } };
      throw new AiError(
        anyErr.error?.message || anyErr.message || "Image generation failed.",
        anyErr.status ?? 500,
      );
    }
  }

  // Gemini: native generateContent with an image-output model.
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
    }),
  });

  if (!res.ok) {
    let message = `Image generation failed (${res.status}).`;
    try {
      const data = await res.json();
      message = data?.error?.message || message;
    } catch {
      /* ignore */
    }
    throw new AiError(message, res.status);
  }

  const data = (await res.json()) as {
    candidates?: {
      content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] };
    }[];
  };
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((p) => p.inlineData?.data);
  const b64 = imagePart?.inlineData?.data;
  if (!b64) {
    throw new AiError(
      "Gemini did not return an image for that prompt. Try rephrasing.",
      502,
    );
  }
  const mime = imagePart?.inlineData?.mimeType || "image/png";
  return `data:${mime};base64,${b64}`;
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
