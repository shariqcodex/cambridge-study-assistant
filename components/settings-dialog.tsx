"use client";

import { KeyRound } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SettingsPanel } from "@/components/settings-panel";

export function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" /> Settings
          </DialogTitle>
          <DialogDescription>
            Choose your AI provider and add an API key. Your key is stored only
            in this browser and is sent solely to the provider you pick.
          </DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <SettingsPanel />
        </div>
      </DialogContent>
    </Dialog>
  );
}
