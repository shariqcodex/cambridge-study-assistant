"use client";

import { AlertTriangle, ImageIcon, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSettings } from "@/lib/use-settings";
import { useSettingsDialog } from "@/components/app-shell";
import { PROVIDER_DEFAULTS, type Confidence } from "@/lib/types";

export function ErrorAlert({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

/** Shown above tools when no key is configured, linking to Settings. */
export function NoKeyHint() {
  const { settings, hydrated } = useSettings();
  const { openSettings } = useSettingsDialog();
  if (!hydrated || settings.apiKey.trim()) return null;
  return (
    <div className="mb-4 flex flex-col gap-2 rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 shrink-0" />
        <span>
          No API key set. You can also rely on a server <code>.env.local</code>{" "}
          key, otherwise add one to use the tools.
        </span>
      </div>
      <Button size="sm" variant="outline" onClick={openSettings}>
        Open Settings
      </Button>
    </div>
  );
}

/**
 * Hint shown on image-based features. If the current provider can't read images
 * (Groq), it's a clear warning with a link to Settings; otherwise a soft tip
 * recommending Gemini (free) / OpenAI for vision.
 */
export function VisionTip() {
  const { settings, hydrated } = useSettings();
  const { openSettings } = useSettingsDialog();
  if (!hydrated) return null;

  const good = PROVIDER_DEFAULTS[settings.provider].goodForVision;

  if (!good) {
    return (
      <div className="mb-4 flex flex-col gap-2 rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            This task needs a vision model — Groq&apos;s free models are
            text-only. Switch to <strong>Google Gemini</strong> (free) or OpenAI
            for images.
          </span>
        </div>
        <Button size="sm" variant="outline" onClick={openSettings}>
          Switch provider
        </Button>
      </div>
    );
  }

  return (
    <div className="mb-4 flex items-center gap-2 rounded-lg border bg-muted/40 p-2.5 text-xs text-muted-foreground">
      <ImageIcon className="h-3.5 w-3.5 shrink-0" />
      <span>
        Reading images with <strong>{PROVIDER_DEFAULTS[settings.provider].label}</strong>.
        Google Gemini (free) and OpenAI both read images and PDFs well.
      </span>
    </div>
  );
}

export function ConfidenceBadge({ level }: { level: Confidence }) {
  const variant =
    level === "High" ? "success" : level === "Medium" ? "warning" : "danger";
  return <Badge variant={variant}>{level} confidence</Badge>;
}
