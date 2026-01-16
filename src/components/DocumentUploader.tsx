"use client";

import { useCallback, useState } from "react";

export interface ContextDocument {
  id: string;
  file: File;
  name: string;
  base64: string;
  mimeType: string;
  preview?: string; // Solo para imágenes
}

interface DocumentUploaderProps {
  documents: ContextDocument[];
  onDocumentsChange: (documents: ContextDocument[]) => void;
  maxDocuments?: number;
}

// Tipos MIME aceptados
const ACCEPTED_TYPES = {
  "application/pdf": { label: "PDF", icon: "pdf" },
  "text/html": { label: "HTML", icon: "html" },
  "text/plain": { label: "TXT", icon: "txt" },
  "text/markdown": { label: "MD", icon: "md" },
  "image/png": { label: "PNG", icon: "image" },
  "image/jpeg": { label: "JPG", icon: "image" },
  "image/webp": { label: "WEBP", icon: "image" },
  "image/gif": { label: "GIF", icon: "image" },
};

const ACCEPT_STRING = Object.keys(ACCEPTED_TYPES).join(",") + ",.md,.txt,.html,.htm";

function getFileIcon(mimeType: string) {
  if (mimeType === "application/pdf") {
    return (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 13h6m-6 4h4" />
      </svg>
    );
  }
  if (mimeType === "text/html" || mimeType.includes("html")) {
    return (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    );
  }
  if (mimeType.startsWith("text/") || mimeType === "text/markdown") {
    return (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    );
  }
  // Default: imagen
  return (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

function getFileTypeLabel(mimeType: string, fileName: string): string {
  // Detectar por extensión si el MIME type no es específico
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "md") return "MD";
  if (ext === "html" || ext === "htm") return "HTML";
  if (ext === "txt") return "TXT";
  if (ext === "pdf") return "PDF";

  if (mimeType in ACCEPTED_TYPES) {
    return ACCEPTED_TYPES[mimeType as keyof typeof ACCEPTED_TYPES].label;
  }
  if (mimeType.startsWith("image/")) return "IMG";
  if (mimeType.startsWith("text/")) return "TXT";
  return "DOC";
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentUploader({
  documents,
  onDocumentsChange,
  maxDocuments = 5,
}: DocumentUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);

  const processFile = async (file: File): Promise<ContextDocument | null> => {
    // Verificar tipo de archivo
    const isAccepted =
      file.type in ACCEPTED_TYPES ||
      file.type.startsWith("image/") ||
      file.type.startsWith("text/") ||
      file.name.endsWith(".md") ||
      file.name.endsWith(".txt") ||
      file.name.endsWith(".html") ||
      file.name.endsWith(".htm");

    if (!isAccepted) {
      console.warn(`Tipo de archivo no soportado: ${file.type} (${file.name})`);
      return null;
    }

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        const base64 = result.split(",")[1];

        // Determinar MIME type correcto
        let mimeType = file.type;
        if (!mimeType || mimeType === "application/octet-stream") {
          const ext = file.name.split(".").pop()?.toLowerCase();
          if (ext === "md") mimeType = "text/markdown";
          else if (ext === "txt") mimeType = "text/plain";
          else if (ext === "html" || ext === "htm") mimeType = "text/html";
          else if (ext === "pdf") mimeType = "application/pdf";
        }

        resolve({
          id: crypto.randomUUID(),
          file,
          name: file.name,
          base64,
          mimeType,
          preview: file.type.startsWith("image/") ? result : undefined,
        });
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  };

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      const remainingSlots = maxDocuments - documents.length;
      const filesToProcess = fileArray.slice(0, remainingSlots);

      const processed = await Promise.all(filesToProcess.map(processFile));
      const validDocs = processed.filter(
        (doc): doc is ContextDocument => doc !== null
      );

      if (validDocs.length > 0) {
        onDocumentsChange([...documents, ...validDocs]);
      }
    },
    [documents, maxDocuments, onDocumentsChange]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
        handleFiles(e.target.files);
      }
    },
    [handleFiles]
  );

  const removeDocument = useCallback(
    (id: string) => {
      onDocumentsChange(documents.filter((doc) => doc.id !== id));
    },
    [documents, onDocumentsChange]
  );

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-violet-100 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-stone-700">Documentos de Contexto</p>
            <p className="text-xs text-stone-400">{documents.length} de {maxDocuments} (opcional)</p>
          </div>
        </div>
      </div>

      {documents.length < maxDocuments && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`
            relative border-2 border-dashed rounded-xl p-5 text-center cursor-pointer
            transition-all duration-200
            ${
              isDragging
                ? "border-violet-400 bg-violet-50"
                : "border-stone-200 hover:border-stone-300 hover:bg-stone-50"
            }
          `}
        >
          <input
            type="file"
            accept={ACCEPT_STRING}
            multiple
            onChange={handleInputChange}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <div className="flex flex-col items-center gap-2 pointer-events-none">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              isDragging ? "bg-violet-100" : "bg-stone-100"
            }`}>
              <svg
                className={`w-5 h-5 transition-colors ${isDragging ? "text-violet-500" : "text-stone-400"}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-stone-600">
                Añadir documentos de contexto
              </p>
              <p className="text-xs text-stone-400 mt-0.5">
                PDF, HTML, TXT, MD, imágenes
              </p>
            </div>
          </div>
        </div>
      )}

      {documents.length > 0 && (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center gap-3 p-3 bg-stone-50 rounded-xl group hover:bg-stone-100 transition-colors"
            >
              {doc.preview ? (
                <img
                  src={doc.preview}
                  alt={doc.name}
                  className="w-10 h-10 object-cover rounded-lg"
                />
              ) : (
                <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-stone-500 shadow-sm">
                  {getFileIcon(doc.mimeType)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-stone-700 truncate">
                  {doc.name}
                </p>
                <p className="text-xs text-stone-400">
                  {getFileTypeLabel(doc.mimeType, doc.name)} · {formatFileSize(doc.file.size)}
                </p>
              </div>
              <button
                onClick={() => removeDocument(doc.id)}
                className="w-7 h-7 bg-white hover:bg-red-50 text-stone-400 hover:text-red-500 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-sm"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
