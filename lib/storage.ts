"use client";

import {
  type AppSettings,
  type ChatTurn,
  type SavedItem,
  PROVIDER_DEFAULTS,
} from "@/lib/types";

const SETTINGS_KEY = "csa:settings";
const HISTORY_KEY = "csa:history";
const ASSISTANT_KEY = "csa:assistant";

export const DEFAULT_SETTINGS: AppSettings = {
  provider: "openai",
  apiKey: "",
  model: "",
  visionModel: "",
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// --- Settings ---
export function loadSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  const parsed = safeParse<Partial<AppSettings>>(
    localStorage.getItem(SETTINGS_KEY),
    {},
  );
  return { ...DEFAULT_SETTINGS, ...parsed };
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event("csa:settings-changed"));
}

/** The effective model names, applying provider defaults when not overridden. */
export function effectiveModels(settings: AppSettings) {
  const defaults = PROVIDER_DEFAULTS[settings.provider];
  return {
    textModel: settings.model.trim() || defaults.textModel,
    visionModel: settings.visionModel.trim() || defaults.visionModel,
  };
}

// --- History (saved sessions) ---
export function loadHistory(): SavedItem[] {
  if (typeof window === "undefined") return [];
  const items = safeParse<SavedItem[]>(localStorage.getItem(HISTORY_KEY), []);
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export function saveItem(item: SavedItem): void {
  if (typeof window === "undefined") return;
  const items = loadHistory().filter((i) => i.id !== item.id);
  items.unshift(item);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("csa:history-changed"));
}

export function deleteItem(id: string): void {
  if (typeof window === "undefined") return;
  const items = loadHistory().filter((i) => i.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("csa:history-changed"));
}

export function clearHistory(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(HISTORY_KEY);
  window.dispatchEvent(new Event("csa:history-changed"));
}

// --- Assistant: persist the active conversation across reloads ---
export function loadAssistantThread(): ChatTurn[] {
  if (typeof window === "undefined") return [];
  return safeParse<ChatTurn[]>(localStorage.getItem(ASSISTANT_KEY), []);
}

export function saveAssistantThread(turns: ChatTurn[]): void {
  if (typeof window === "undefined") return;
  if (turns.length === 0) localStorage.removeItem(ASSISTANT_KEY);
  else localStorage.setItem(ASSISTANT_KEY, JSON.stringify(turns));
}
