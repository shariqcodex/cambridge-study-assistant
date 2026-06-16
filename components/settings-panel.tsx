"use client";

import * as React from "react";
import { CheckCircle2, Eye, EyeOff, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useSettings } from "@/lib/use-settings";
import { PROVIDER_DEFAULTS, type Provider } from "@/lib/types";

export function SettingsPanel() {
  const { settings, update, hydrated } = useSettings();
  const [showKey, setShowKey] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [result, setResult] = React.useState<
    null | { ok: boolean; message: string }
  >(null);

  const provider = settings.provider;
  const defaults = PROVIDER_DEFAULTS[provider];

  React.useEffect(() => setResult(null), [provider, settings.apiKey]);

  async function testConnection() {
    setTesting(true);
    setResult(null);
    try {
      const res = await fetch("/api/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: settings.apiKey,
          model: settings.model || defaults.textModel,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setResult({ ok: true, message: data.message || "Connection successful." });
        toast.success("Connection successful");
      } else {
        setResult({ ok: false, message: data.error || "Connection failed." });
        toast.error("Connection failed");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Network error.";
      setResult({ ok: false, message });
      toast.error("Connection failed");
    } finally {
      setTesting(false);
    }
  }

  if (!hydrated) return null;

  return (
    <div className="space-y-5">
      {/* Provider */}
      <div className="space-y-2">
        <Label>Provider</Label>
        <Select
          value={provider}
          onValueChange={(v) => update({ provider: v as Provider })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="openai">OpenAI</SelectItem>
            <SelectItem value="gemini">Google Gemini (free)</SelectItem>
            <SelectItem value="groq">Groq</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* API key */}
      <div className="space-y-2">
        <Label htmlFor="apiKey">API key</Label>
        <div className="relative">
          <Input
            id="apiKey"
            type={showKey ? "text" : "password"}
            placeholder={
              provider === "openai"
                ? "sk-..."
                : provider === "gemini"
                  ? "AIza..."
                  : "gsk_..."
            }
            value={settings.apiKey}
            onChange={(e) => update({ apiKey: e.target.value })}
            className="pr-10"
            autoComplete="off"
          />
          <button
            type="button"
            onClick={() => setShowKey((s) => !s)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label={showKey ? "Hide key" : "Show key"}
          >
            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <div className="space-y-1 text-xs text-muted-foreground">
          {provider === "openai" ? (
            <p>
              Get a key at{" "}
              <a
                className="underline"
                href="https://platform.openai.com/api-keys"
                target="_blank"
                rel="noreferrer"
              >
                platform.openai.com
              </a>
              . Leave blank to use the OPENAI_API_KEY env var.
            </p>
          ) : provider === "gemini" ? (
            <>
              <p>
                Get a free key at{" "}
                <a
                  className="underline"
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                >
                  aistudio.google.com
                </a>{" "}
                — no credit card needed. Leave blank to use the GEMINI_API_KEY
                env var.
              </p>
              <p className="text-muted-foreground/80">
                Note: on Google&apos;s free tier, prompts may be used to improve
                their models — avoid sending sensitive data.
              </p>
            </>
          ) : (
            <p>
              Get a key at{" "}
              <a
                className="underline"
                href="https://console.groq.com/keys"
                target="_blank"
                rel="noreferrer"
              >
                console.groq.com
              </a>
              . Leave blank to use the GROQ_API_KEY env var. Groq&apos;s free
              models are text-only — use Gemini or OpenAI for images.
            </p>
          )}
        </div>
      </div>

      {/* Model overrides */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="model">Text model</Label>
          <Input
            id="model"
            placeholder={defaults.textModel}
            value={settings.model}
            onChange={(e) => update({ model: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="visionModel">
            Vision model{" "}
            <Badge variant="secondary" className="ml-1 align-middle">
              images
            </Badge>
          </Label>
          <Input
            id="visionModel"
            placeholder={defaults.visionModel}
            value={settings.visionModel}
            onChange={(e) => update({ visionModel: e.target.value })}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Defaults shown as placeholders. Image tasks need a vision-capable model —{" "}
        <span className="font-medium">{defaults.visionModel}</span> for{" "}
        {defaults.label}.
      </p>

      {/* Test connection */}
      <div className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">Test connection</span>
          <Button
            size="sm"
            variant="outline"
            onClick={testConnection}
            disabled={testing}
          >
            {testing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Testing…
              </>
            ) : (
              "Run test"
            )}
          </Button>
        </div>
        {result && (
          <div
            className={
              "flex items-start gap-2 text-sm " +
              (result.ok
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-destructive")
            }
          >
            {result.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{result.message}</span>
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Your settings (including the API key) are saved only in this
        browser&apos;s localStorage and are sent only to your chosen provider
        via this app&apos;s server routes — never to anyone else.
      </p>
    </div>
  );
}
