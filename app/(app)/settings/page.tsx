"use client";

import { Settings } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { SettingsPanel } from "@/components/settings-panel";

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        icon={Settings}
        title="Settings"
        description="Configure your AI provider, API key and models. Everything is stored locally in your browser."
      />
      <Card>
        <CardContent className="p-6">
          <SettingsPanel />
        </CardContent>
      </Card>
    </div>
  );
}
