"use client";

import { FileArchive, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadZoneProps {
  file: File | null;
  isDragging: boolean;
  isProcessing: boolean;
  disabled?: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onDrop: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: () => void;
  onZoneClick: () => void;
}

export function FileUploadZone({
  file,
  isDragging,
  isProcessing,
  disabled,
  fileInputRef,
  onDrop,
  onDragOver,
  onDragLeave,
  onInputChange,
  onRemoveFile,
  onZoneClick,
}: FileUploadZoneProps) {
  return (
    <div
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onClick={onZoneClick}
      className={cn(
        "relative flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-10 transition-colors cursor-pointer",
        isDragging
          ? "border-primary bg-primary/5"
          : "border-muted-foreground/25 hover:border-muted-foreground/50",
        (isProcessing || disabled) && "pointer-events-none opacity-60",
      )}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".zip"
        onChange={onInputChange}
        className="hidden"
        disabled={isProcessing || disabled}
      />

      {file ? (
        <>
          <FileArchive className="h-10 w-10 text-primary" />
          <div className="text-center">
            <p className="text-sm font-medium">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {(file.size / (1024 * 1024)).toFixed(2)} MB
            </p>
          </div>
          {!isProcessing && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemoveFile();
              }}
              className="absolute top-3 right-3 rounded-full p-1 hover:bg-muted transition-colors"
              aria-label="Remove file"
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
        </>
      ) : (
        <>
          <Upload className="h-10 w-10 text-muted-foreground" />
          <div className="text-center">
            <p className="text-sm font-medium">
              Drag and drop your .zip file here
            </p>
            <p className="text-xs text-muted-foreground">or click to browse</p>
          </div>
        </>
      )}
    </div>
  );
}
