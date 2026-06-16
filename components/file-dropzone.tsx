"use client";

import * as React from "react";
import { FileText, ImageIcon, UploadCloud, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DropzoneProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  accept?: string; // e.g. "image/*,application/pdf"
  multiple?: boolean;
  maxFiles?: number;
  label?: string;
  hint?: string;
}

function isImage(file: File) {
  return file.type.startsWith("image/");
}

export function FileDropzone({
  files,
  onFilesChange,
  accept = "image/*,application/pdf",
  multiple = true,
  maxFiles = 10,
  label = "Drop files here or click to browse",
  hint = "PNG, JPG or PDF",
}: DropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const addFiles = React.useCallback(
    (incoming: FileList | File[]) => {
      const list = Array.from(incoming);
      const merged = multiple ? [...files, ...list] : list.slice(0, 1);
      onFilesChange(merged.slice(0, maxFiles));
    },
    [files, multiple, maxFiles, onFilesChange],
  );

  const removeAt = (idx: number) => {
    onFilesChange(files.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-muted/30 px-6 py-10 text-center transition-colors hover:border-primary/60 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          dragging && "border-primary bg-accent/60",
        )}
      >
        <UploadCloud className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {files.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {files.map((file, idx) => (
            <li
              key={`${file.name}-${idx}`}
              className="group relative flex flex-col overflow-hidden rounded-lg border bg-card"
            >
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`Remove ${file.name}`}
                className="absolute right-1.5 top-1.5 z-10 rounded-full bg-background/90 p-1 text-muted-foreground shadow-sm transition hover:text-destructive"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <FilePreview file={file} />
              <span className="truncate px-2 py-1.5 text-xs text-muted-foreground">
                {file.name}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FilePreview({ file }: { file: File }) {
  const [url, setUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isImage(file)) return;
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (isImage(file) && url) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={url}
        alt={file.name}
        className="h-24 w-full object-cover"
      />
    );
  }

  return (
    <div className="flex h-24 w-full items-center justify-center bg-muted">
      {isImage(file) ? (
        <ImageIcon className="h-8 w-8 text-muted-foreground" />
      ) : (
        <FileText className="h-8 w-8 text-muted-foreground" />
      )}
    </div>
  );
}
