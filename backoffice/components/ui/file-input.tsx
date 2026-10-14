"use client";

import { useRef, useState } from "react";
import { FileText, Upload } from "lucide-react";
import { cn } from "@/core/utils/cn";

interface FileInputProps {
  accept?: string;
  onFileSelected: (file: File) => void;
  placeholder?: string;
  className?: string;
}

// This app's first file-upload UI — a plain drag-over/drop + click-to-browse label wrapping a
// hidden <input type="file">. No dropzone library needed for a single-file input.
export function FileInput({ accept, onFileSelected, placeholder = "Wybierz plik lub przeciągnij tutaj", className }: FileInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = (file: File | undefined | null) => {
    if (!file) return;
    setFileName(file.name);
    onFileSelected(file);
  };

  return (
    <label
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors",
        dragOver ? "border-primary bg-primary/5" : "border-slate-200 hover:border-slate-300",
        className
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFile(e.dataTransfer.files?.[0]);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {fileName ? (
        <>
          <FileText className="h-6 w-6 text-primary" />
          <span className="text-sm font-medium text-slate-700">{fileName}</span>
          <span className="text-xs text-slate-400">Kliknij, aby zamienić plik</span>
        </>
      ) : (
        <>
          <Upload className="h-6 w-6 text-slate-400" />
          <span className="text-sm text-slate-500">{placeholder}</span>
        </>
      )}
    </label>
  );
}
