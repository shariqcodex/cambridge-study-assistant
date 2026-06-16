"use client";

import { type AppSettings } from "@/lib/types";
import { effectiveModels } from "@/lib/storage";

export interface ApiError extends Error {
  status?: number;
}

/** Read a File into a base64 data URL (for the OpenAI vision message format). */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

/**
 * POST JSON to an /api route, automatically attaching the provider, API key
 * and chosen models from settings. The key never lives in a client bundle —
 * it is read from localStorage at call time and sent only to our own route,
 * which forwards it to the AI provider.
 */
export async function callApi<T>(
  path: string,
  settings: AppSettings,
  body: Record<string, unknown>,
): Promise<T> {
  const models = effectiveModels(settings);
  const res = await fetch(`/api/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: settings.provider,
      apiKey: settings.apiKey,
      model: models.textModel,
      visionModel: models.visionModel,
      ...body,
    }),
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* ignore */
    }
    const err = new Error(message) as ApiError;
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

/**
 * POST to a streaming route and invoke `onDelta` with each text chunk as it
 * arrives. Returns the full accumulated text. If the server responds with a
 * non-OK status (e.g. bad key), its JSON error is thrown before streaming.
 */
export async function streamApi(
  path: string,
  settings: AppSettings,
  body: Record<string, unknown>,
  onDelta: (full: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const models = effectiveModels(settings);
  const res = await fetch(`/api/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      provider: settings.provider,
      apiKey: settings.apiKey,
      model: models.textModel,
      visionModel: models.visionModel,
      ...body,
    }),
  });

  if (!res.ok || !res.body) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* ignore */
    }
    const err = new Error(message) as ApiError;
    err.status = res.status;
    throw err;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    full += decoder.decode(value, { stream: true });
    onDelta(full);
  }
  return full;
}

/**
 * POST multipart/form-data (for PDF uploads), attaching provider/key/models.
 */
export async function callApiForm<T>(
  path: string,
  settings: AppSettings,
  fields: Record<string, string | Blob | undefined>,
): Promise<T> {
  const models = effectiveModels(settings);
  const form = new FormData();
  form.set("provider", settings.provider);
  form.set("apiKey", settings.apiKey);
  form.set("model", models.textModel);
  form.set("visionModel", models.visionModel);
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) form.set(key, value);
  }

  const res = await fetch(`/api/${path}`, { method: "POST", body: form });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* ignore */
    }
    const err = new Error(message) as ApiError;
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}
