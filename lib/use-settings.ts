"use client";

import { useCallback, useEffect, useState } from "react";
import { type AppSettings } from "@/lib/types";
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from "@/lib/storage";

/**
 * React hook over the settings stored in localStorage. Stays in sync across
 * components/tabs via the "csa:settings-changed" event and the storage event.
 */
export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setSettings(loadSettings());
    setHydrated(true);

    const sync = () => setSettings(loadSettings());
    window.addEventListener("csa:settings-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("csa:settings-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  return { settings, update, hydrated };
}
