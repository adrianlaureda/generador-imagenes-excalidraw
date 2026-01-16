"use client";

import { useState, useEffect } from "react";
import ImageUploader from "@/components/ImageUploader";
import { ContextDocument } from "@/components/DocumentUploader";

interface UploadedImage {
  id: string;
  file: File;
  preview: string;
  base64: string;
  mimeType: string;
}

interface GeneratedImage {
  id: string;
  url: string;
  base64: string;
  refinements: GeneratedImage[];
}

const DEFAULT_SYSTEM_PROMPT = `Genera una imagen creativa con el estilo de Excalidraw y las imágenes de referencia. Usa fondo blanco. Todo el texto en la imagen debe estar en español. Captura la estética visual, paleta de colores, técnicas artísticas y el ambiente general de las referencias. Sé creativo y produce algo único manteniendo la consistencia estilística con los ejemplos proporcionados.`;

const DEFAULT_IMAGES = [
  "/reference1.png",
  "/reference2.png",
  "/reference3.png",
];

async function loadDefaultImage(url: string): Promise<UploadedImage | null> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const file = new File([blob], url.split("/").pop() || "image.png", {
      type: blob.type,
    });

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        const base64 = result.split(",")[1];
        resolve({
          id: crypto.randomUUID(),
          file,
          preview: result,
          base64,
          mimeType: blob.type || "image/png",
        });
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function extractBase64(dataUrl: string): string {
  return dataUrl.split(",")[1] || dataUrl;
}

function findImageById(images: GeneratedImage[], id: string): GeneratedImage | null {
  for (const img of images) {
    if (img.id === id) return img;
    const found = findImageById(img.refinements, id);
    if (found) return found;
  }
  return null;
}

function addRefinementsToImage(
  images: GeneratedImage[],
  targetId: string,
  newRefinements: GeneratedImage[]
): GeneratedImage[] {
  return images.map((img) => {
    if (img.id === targetId) {
      return { ...img, refinements: [...img.refinements, ...newRefinements] };
    }
    return {
      ...img,
      refinements: addRefinementsToImage(img.refinements, targetId, newRefinements),
    };
  });
}

// Find siblings of a selected image (images in the same row/group)
function findSiblings(images: GeneratedImage[], targetId: string): GeneratedImage[] | null {
  // Check top-level images
  if (images.some(img => img.id === targetId)) {
    return images;
  }
  // Check refinements recursively
  for (const img of images) {
    if (img.refinements.some(r => r.id === targetId)) {
      return img.refinements;
    }
    const found = findSiblings(img.refinements, targetId);
    if (found) return found;
  }
  return null;
}

function RefinementTree({
  parentLabel,
  refinements,
  depth,
  selectedImageId,
  onSelect,
  onPreview,
  onDownload,
  refinementPrompt,
  onRefinementPromptChange,
  onRefine,
  refiningImageId,
}: {
  parentLabel: string;
  refinements: GeneratedImage[];
  depth: number;
  selectedImageId: string | null;
  onSelect: (id: string | null) => void;
  onPreview: (url: string) => void;
  onDownload: (url: string, name: string) => void;
  refinementPrompt: string;
  onRefinementPromptChange: (value: string) => void;
  onRefine: (img: GeneratedImage) => void;
  refiningImageId: string | null;
}) {
  const selectedInThisRow = refinements.find(r => r.id === selectedImageId);

  return (
    <div className={`space-y-4 ${depth > 0 ? "ml-6 pl-6 border-l border-neutral-800" : ""}`}>
      <p className="text-[10px] text-neutral-500 font-medium tracking-widest uppercase">
        Desde {parentLabel} {depth > 0 && <span className="text-pink-400">(nivel {depth})</span>}
      </p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {refinements.map((refined, rIndex) => (
          <div
            key={refined.id}
            className={`group relative cursor-pointer transition-all duration-300 ${
              selectedImageId === refined.id
                ? "scale-[1.02]"
                : "hover:scale-[1.01]"
            }`}
            onClick={() => onSelect(selectedImageId === refined.id ? null : refined.id)}
          >
            <div className={`relative overflow-hidden rounded-xl transition-all duration-300 ${
              selectedImageId === refined.id
                ? "ring-2 ring-pink-500 ring-offset-2 ring-offset-[#0a0a0a]"
                : "ring-1 ring-white/10 hover:ring-white/20"
            }`}>
              <img
                src={refined.url}
                alt={`Refinada ${rIndex + 1}`}
                className="w-full aspect-video object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="absolute top-3 left-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onPreview(refined.url);
                  }}
                  className="bg-black/60 backdrop-blur-sm hover:bg-black/80 text-white rounded-lg w-8 h-8 flex items-center justify-center transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                  </svg>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownload(refined.url, `refinada-nivel${depth}-${rIndex + 1}`);
                  }}
                  className="bg-black/60 backdrop-blur-sm hover:bg-black/80 text-white rounded-lg w-8 h-8 flex items-center justify-center transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </button>
              </div>
              {selectedImageId === refined.id && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-pink-500 text-white text-[10px] font-medium px-3 py-1 rounded-full shadow-lg shadow-pink-500/30">
                  Seleccionada
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {selectedInThisRow && (
        <div className="p-5 bg-[#141414] rounded-2xl border border-neutral-800/50 space-y-4">
          <div className="flex items-center gap-4">
            <img
              src={selectedInThisRow.url}
              alt="Seleccionada"
              className="w-20 h-14 object-cover rounded-lg ring-1 ring-white/10"
            />
            <div className="flex-1">
              <p className="text-sm font-medium text-neutral-200">Refinar imagen</p>
              <p className="text-xs text-neutral-500 mt-0.5">Describe los cambios</p>
            </div>
          </div>
          <textarea
            value={refinementPrompt}
            onChange={(e) => onRefinementPromptChange(e.target.value)}
            rows={2}
            className="w-full px-4 py-3 rounded-xl border border-neutral-800 bg-[#0a0a0a] text-neutral-200 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-pink-500/50 focus:ring-1 focus:ring-pink-500/20 resize-none transition-all"
            placeholder="Ej: 'Colores más vibrantes'..."
          />
          <button
            onClick={() => onRefine(selectedInThisRow)}
            disabled={!refinementPrompt.trim() || refiningImageId !== null}
            className={`w-full py-3 px-4 rounded-xl font-medium text-sm transition-all duration-200 ${
              refinementPrompt.trim() && refiningImageId === null
                ? "bg-pink-500 hover:bg-pink-600 text-white shadow-lg shadow-pink-500/25"
                : "bg-neutral-800 text-neutral-600 cursor-not-allowed"
            }`}
          >
            {refiningImageId === selectedInThisRow.id ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Generando...
              </span>
            ) : (
              "Generar 3 variaciones"
            )}
          </button>
        </div>
      )}

      {refinements.filter(r => r.refinements.length > 0).map((refined, idx) => (
        <RefinementTree
          key={refined.id}
          parentLabel={`Variación ${idx + 1}`}
          refinements={refined.refinements}
          depth={depth + 1}
          selectedImageId={selectedImageId}
          onSelect={onSelect}
          onPreview={onPreview}
          onDownload={onDownload}
          refinementPrompt={refinementPrompt}
          onRefinementPromptChange={onRefinementPromptChange}
          onRefine={onRefine}
          refiningImageId={refiningImageId}
        />
      ))}
    </div>
  );
}

export default function Home() {
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [isLoadingDefaults, setIsLoadingDefaults] = useState(true);
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM_PROMPT);
  const [userContent, setUserContent] = useState("");
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalImage, setModalImage] = useState<string | null>(null);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [refinementPrompt, setRefinementPrompt] = useState("");
  const [refiningImageId, setRefiningImageId] = useState<string | null>(null);
  const [imageCount, setImageCount] = useState(3);
  const [showSystemPrompt, setShowSystemPrompt] = useState(false);
  const [contextDocuments, setContextDocuments] = useState<ContextDocument[]>([]);

  useEffect(() => {
    async function loadDefaults() {
      const loaded = await Promise.all(DEFAULT_IMAGES.map(loadDefaultImage));
      const valid = loaded.filter((img): img is UploadedImage => img !== null);
      setImages(valid);
      setIsLoadingDefaults(false);
    }
    loadDefaults();
  }, []);

  // Keyboard navigation for left/right arrows
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedImageId || modalImage) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;

      const siblings = findSiblings(generatedImages, selectedImageId);
      if (!siblings) return;

      const currentIndex = siblings.findIndex(img => img.id === selectedImageId);
      if (currentIndex === -1) return;

      let newIndex: number;
      if (e.key === "ArrowLeft") {
        newIndex = currentIndex > 0 ? currentIndex - 1 : siblings.length - 1;
      } else {
        newIndex = currentIndex < siblings.length - 1 ? currentIndex + 1 : 0;
      }

      setSelectedImageId(siblings[newIndex].id);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedImageId, generatedImages, modalImage]);

  const handleGenerate = async () => {
    if (images.length === 0) {
      setError("Sube al menos una imagen de referencia");
      return;
    }

    setIsLoading(true);
    setError(null);
    setGeneratedImages([]);
    setSelectedImageId(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `${systemPrompt}\n\nContent to visualize:\n${userContent}`,
          referenceImages: images.map((img) => ({
            data: img.base64,
            mimeType: img.mimeType,
          })),
          contextDocuments: contextDocuments.map((doc) => ({
            data: doc.base64,
            mimeType: doc.mimeType,
            name: doc.name,
          })),
          count: imageCount,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Error al generar imágenes");
      }

      const data = await response.json();
      const newImages: GeneratedImage[] = data.images
        .filter((img: string | null) => img !== null)
        .map((url: string) => ({
          id: crypto.randomUUID(),
          url,
          base64: extractBase64(url),
          refinements: [],
        }));
      setGeneratedImages(newImages);

      // Mostrar advertencia si algunas imágenes fallaron
      if (data.errors && data.errors.length > 0) {
        const failedCount = data.errors.length;
        const successCount = newImages.length;
        if (successCount > 0) {
          setError(`Se generaron ${successCount} de ${imageCount} imágenes. ${failedCount} fallaron.`);
        } else {
          setError(`No se pudo generar ninguna imagen. Error: ${data.errors[0]?.error || "desconocido"}`);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al generar imágenes");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefine = async (parentImage: GeneratedImage) => {
    if (!refinementPrompt.trim()) return;

    setRefiningImageId(parentImage.id);
    setError(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `${systemPrompt}\n\nContent to visualize:\n${userContent}\n\nRefinement instructions:\n${refinementPrompt}`,
          referenceImages: [
            ...images.map((img) => ({
              data: img.base64,
              mimeType: img.mimeType,
            })),
            {
              data: parentImage.base64,
              mimeType: "image/png",
            },
          ],
          contextDocuments: contextDocuments.map((doc) => ({
            data: doc.base64,
            mimeType: doc.mimeType,
            name: doc.name,
          })),
          count: 3,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Error al refinar imágenes");
      }

      const data = await response.json();
      const refinedImages: GeneratedImage[] = data.images
        .filter((img: string | null) => img !== null)
        .map((url: string) => ({
          id: crypto.randomUUID(),
          url,
          base64: extractBase64(url),
          refinements: [],
        }));

      setGeneratedImages((prev) =>
        addRefinementsToImage(prev, parentImage.id, refinedImages)
      );
      setRefinementPrompt("");
      setSelectedImageId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al refinar imágenes");
    } finally {
      setRefiningImageId(null);
    }
  };

  const downloadImage = (dataUrl: string, name: string) => {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${name}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const canGenerate = images.length > 0 && !isLoading;

  return (
    <main className="min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <header className="border-b border-[#1f1f1f]">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-gradient-to-br from-pink-500 to-rose-500 rounded-xl flex items-center justify-center shadow-lg shadow-pink-500/20">
                <svg className="w-4.5 h-4.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.994 15.994 0 011.622-3.395m3.42 3.42a15.995 15.995 0 004.764-4.648l3.876-5.814a1.151 1.151 0 00-1.597-1.597L14.146 6.32a15.996 15.996 0 00-4.649 4.763m3.42 3.42a6.776 6.776 0 00-3.42-3.42" />
                </svg>
              </div>
              <span className="text-sm font-medium text-neutral-200 tracking-tight">
                Excalidraw Style
              </span>
            </div>
            <span className="text-[10px] text-neutral-600 tracking-widest uppercase">Gemini</span>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-8">
        <div className="grid lg:grid-cols-[260px,1fr] gap-10">
          {/* Sidebar */}
          <aside className="space-y-6">
            {/* Reference Images */}
            <div>
              <p className="text-[10px] font-medium text-neutral-500 uppercase tracking-widest mb-3">Referencias</p>
              <div className="grid grid-cols-3 gap-2">
                {images.map((img) => (
                  <div key={img.id} className="relative group aspect-square">
                    <img src={img.preview} alt="" className="w-full h-full object-cover rounded-lg ring-1 ring-white/10" />
                    <button
                      onClick={() => setImages(images.filter((i) => i.id !== img.id))}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-pink-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all text-xs shadow-lg"
                    >
                      ×
                    </button>
                  </div>
                ))}
                {images.length < 3 && (
                  <label className="aspect-square border border-dashed border-neutral-700 rounded-lg flex items-center justify-center cursor-pointer hover:border-pink-500/50 hover:bg-pink-500/5 transition-all">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        if (e.target.files) {
                          const files = Array.from(e.target.files).slice(0, 3 - images.length);
                          Promise.all(files.map((file) => new Promise<UploadedImage | null>((resolve) => {
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              const result = ev.target?.result as string;
                              resolve({
                                id: crypto.randomUUID(),
                                file,
                                preview: result,
                                base64: result.split(",")[1],
                                mimeType: file.type,
                              });
                            };
                            reader.onerror = () => resolve(null);
                            reader.readAsDataURL(file);
                          }))).then((results) => {
                            const valid = results.filter((r): r is UploadedImage => r !== null);
                            if (valid.length) setImages([...images, ...valid]);
                          });
                        }
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                    <svg className="w-5 h-5 text-neutral-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                    </svg>
                  </label>
                )}
              </div>
            </div>

            {/* System Prompt - Collapsible */}
            <div>
              <button
                onClick={() => setShowSystemPrompt(!showSystemPrompt)}
                className="flex items-center gap-2 text-[10px] font-medium text-neutral-500 uppercase tracking-widest mb-3 hover:text-neutral-300 transition-colors"
              >
                <span>Prompt</span>
                <svg className={`w-3 h-3 transition-transform ${showSystemPrompt ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {showSystemPrompt && (
                <textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2.5 rounded-lg border border-neutral-800 bg-[#141414] text-neutral-300 text-xs placeholder:text-neutral-600 focus:outline-none focus:border-pink-500/50 focus:ring-1 focus:ring-pink-500/20 resize-none transition-all"
                />
              )}
            </div>
          </aside>

          {/* Main Content */}
          <div className="space-y-6">
            {/* Input Area */}
            <div className="bg-[#141414] rounded-2xl border border-neutral-800/50 p-5 space-y-4">
              <div className="flex gap-4">
                {/* Document Upload */}
                <div className="flex-shrink-0">
                  <label className="relative cursor-pointer group">
                    <input
                      type="file"
                      accept="application/pdf,text/html,text/plain,text/markdown,.md,.txt,.html,.htm,image/*"
                      multiple
                      onChange={(e) => {
                        if (e.target.files) {
                          const files = Array.from(e.target.files);
                          const remaining = 5 - contextDocuments.length;
                          const toProcess = files.slice(0, remaining);
                          Promise.all(toProcess.map(async (file) => {
                            return new Promise<ContextDocument | null>((resolve) => {
                              const reader = new FileReader();
                              reader.onload = (ev) => {
                                const result = ev.target?.result as string;
                                const base64 = result.split(",")[1];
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
                          })).then((results) => {
                            const valid = results.filter((d): d is ContextDocument => d !== null);
                            if (valid.length > 0) {
                              setContextDocuments([...contextDocuments, ...valid]);
                            }
                          });
                        }
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                    <div className={`w-12 h-12 rounded-xl border-2 border-dashed flex items-center justify-center transition-all ${
                      contextDocuments.length > 0
                        ? "border-pink-500/50 bg-pink-500/10 text-pink-400"
                        : "border-neutral-700 text-neutral-600 group-hover:border-pink-500/30 group-hover:text-pink-400"
                    }`}>
                      {contextDocuments.length > 0 ? (
                        <span className="text-sm font-semibold">{contextDocuments.length}</span>
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      )}
                    </div>
                  </label>
                  <p className="text-[9px] text-neutral-600 text-center mt-1.5 uppercase tracking-wider">Contexto</p>
                </div>

                {/* Text Input */}
                <div className="flex-1">
                  <textarea
                    value={userContent}
                    onChange={(e) => setUserContent(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-neutral-800 bg-[#0a0a0a] text-neutral-200 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-pink-500/50 focus:ring-1 focus:ring-pink-500/20 resize-none transition-all"
                    placeholder="Describe el contenido que quieres ilustrar..."
                  />
                </div>
              </div>

              {/* Context Documents Pills */}
              {contextDocuments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {contextDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center gap-2 px-3 py-1.5 bg-pink-500/10 text-pink-300 rounded-lg text-xs font-medium border border-pink-500/20"
                    >
                      <span className="truncate max-w-[120px]">{doc.name}</span>
                      <button
                        onClick={() => setContextDocuments(contextDocuments.filter((d) => d.id !== doc.id))}
                        className="text-pink-400/60 hover:text-pink-300 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Error */}
              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                  <svg className="w-4 h-4 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-xs text-red-300">{error}</p>
                </div>
              )}

              {/* Controls */}
              <div className="flex items-center gap-3">
                <div className="flex items-center bg-[#0a0a0a] rounded-lg p-1 border border-neutral-800">
                  {[1, 2, 3].map((num) => (
                    <button
                      key={num}
                      onClick={() => setImageCount(num)}
                      disabled={isLoading}
                      className={`w-8 h-8 rounded-md text-xs font-medium transition-all ${
                        imageCount === num
                          ? "bg-pink-500 text-white shadow-lg shadow-pink-500/25"
                          : "text-neutral-500 hover:text-neutral-300"
                      } ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      {num}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleGenerate}
                  disabled={!canGenerate}
                  className={`flex-1 py-3 px-5 rounded-xl font-medium text-sm transition-all duration-200 ${
                    canGenerate
                      ? "bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white shadow-lg shadow-pink-500/25 hover:shadow-pink-500/40"
                      : "bg-neutral-800 text-neutral-600 cursor-not-allowed"
                  }`}
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Generando...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      Generar
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Loading Skeletons */}
            {isLoading && generatedImages.length === 0 && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {Array.from({ length: imageCount }).map((_, i) => (
                  <div
                    key={i}
                    className="aspect-video bg-[#141414] rounded-xl animate-pulse flex items-center justify-center border border-neutral-800/50"
                    style={{ animationDelay: `${i * 100}ms` }}
                  >
                    <div className="w-8 h-8 border-2 border-neutral-700 border-t-pink-500 rounded-full animate-spin" />
                  </div>
                ))}
              </div>
            )}

            {/* Generated Images */}
            {generatedImages.length > 0 && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-medium text-neutral-200">
                      Resultados
                    </h2>
                    <p className="text-xs text-neutral-500">Selecciona una imagen para refinarla</p>
                  </div>
                  <span className="text-xs font-medium text-pink-400 bg-pink-500/10 px-3 py-1.5 rounded-full border border-pink-500/20">
                    {generatedImages.length} {generatedImages.length === 1 ? 'imagen' : 'imágenes'}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {generatedImages.map((img, index) => (
                    <div
                      key={img.id}
                      className={`group relative cursor-pointer transition-all duration-300 ${
                        selectedImageId === img.id
                          ? "scale-[1.02]"
                          : "hover:scale-[1.01]"
                      }`}
                      onClick={() => setSelectedImageId(selectedImageId === img.id ? null : img.id)}
                    >
                      <div className={`relative overflow-hidden rounded-xl transition-all duration-300 ${
                        selectedImageId === img.id
                          ? "ring-2 ring-pink-500 ring-offset-2 ring-offset-[#0a0a0a]"
                          : "ring-1 ring-white/10 hover:ring-white/20"
                      }`}>
                        <img
                          src={img.url}
                          alt={`Generada ${index + 1}`}
                          className="w-full aspect-video object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="absolute top-3 left-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setModalImage(img.url);
                            }}
                            className="bg-black/60 backdrop-blur-sm hover:bg-black/80 text-white rounded-lg w-8 h-8 flex items-center justify-center transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                            </svg>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              downloadImage(img.url, `generada-${index + 1}`);
                            }}
                            className="bg-black/60 backdrop-blur-sm hover:bg-black/80 text-white rounded-lg w-8 h-8 flex items-center justify-center transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                          </button>
                        </div>
                        {selectedImageId === img.id && (
                          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-pink-500 text-white text-[10px] font-medium px-3 py-1 rounded-full shadow-lg shadow-pink-500/30">
                            Seleccionada
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Refinement Panel */}
                {selectedImageId && generatedImages.some(img => img.id === selectedImageId) && (
                  <div className="p-5 bg-[#141414] rounded-2xl border border-neutral-800/50 space-y-4">
                    <div className="flex items-center gap-4">
                      <img
                        src={findImageById(generatedImages, selectedImageId!)?.url}
                        alt="Seleccionada"
                        className="w-20 h-14 object-cover rounded-lg ring-1 ring-white/10"
                      />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-neutral-200">Refinar imagen</p>
                        <p className="text-xs text-neutral-500 mt-0.5">Describe los cambios</p>
                      </div>
                    </div>
                    <textarea
                      value={refinementPrompt}
                      onChange={(e) => setRefinementPrompt(e.target.value)}
                      rows={2}
                      className="w-full px-4 py-3 rounded-xl border border-neutral-800 bg-[#0a0a0a] text-neutral-200 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-pink-500/50 focus:ring-1 focus:ring-pink-500/20 resize-none transition-all"
                      placeholder="Ej: 'Colores más vibrantes', 'Más detalle'..."
                    />
                    <button
                      onClick={() => {
                        const img = findImageById(generatedImages, selectedImageId!);
                        if (img) handleRefine(img);
                      }}
                      disabled={!refinementPrompt.trim() || refiningImageId !== null}
                      className={`w-full py-3 px-4 rounded-xl font-medium text-sm transition-all duration-200 ${
                        refinementPrompt.trim() && refiningImageId === null
                          ? "bg-pink-500 hover:bg-pink-600 text-white shadow-lg shadow-pink-500/25"
                          : "bg-neutral-800 text-neutral-600 cursor-not-allowed"
                      }`}
                    >
                      {refiningImageId ? (
                        <span className="flex items-center justify-center gap-2">
                          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          Generando...
                        </span>
                      ) : (
                        "Generar 3 variaciones"
                      )}
                    </button>
                  </div>
                )}

                {/* Refinement Tree */}
                {generatedImages.some(img => img.refinements.length > 0) && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-base font-medium text-neutral-200">Variaciones</h3>
                      <p className="text-xs text-neutral-500">Selecciona cualquier imagen para seguir refinando</p>
                    </div>
                    {generatedImages.filter(img => img.refinements.length > 0).map((img) => (
                      <RefinementTree
                        key={img.id}
                        parentLabel={`Imagen ${generatedImages.indexOf(img) + 1}`}
                        refinements={img.refinements}
                        depth={0}
                        selectedImageId={selectedImageId}
                        onSelect={setSelectedImageId}
                        onPreview={setModalImage}
                        onDownload={downloadImage}
                        refinementPrompt={refinementPrompt}
                        onRefinementPromptChange={setRefinementPrompt}
                        onRefine={handleRefine}
                        refiningImageId={refiningImageId}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Empty State */}
            {!isLoading && generatedImages.length === 0 && (
              <div className="text-center py-16">
                <div className="w-14 h-14 bg-[#141414] rounded-2xl flex items-center justify-center mx-auto mb-4 border border-neutral-800/50">
                  <svg className="w-7 h-7 text-neutral-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <h3 className="text-sm font-medium text-neutral-400 mb-1">Sin imágenes</h3>
                <p className="text-xs text-neutral-600 max-w-xs mx-auto">
                  Escribe el contenido y haz clic en Generar
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal */}
      {modalImage && (
        <div
          className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-4 backdrop-blur-xl"
          onClick={() => setModalImage(null)}
        >
          <div className="relative max-w-[90vw] max-h-[90vh]">
            <img
              src={modalImage}
              alt="Imagen generada"
              className="max-w-full max-h-[90vh] object-contain rounded-xl"
              onClick={(e) => e.stopPropagation()}
            />
            <button
              onClick={() => setModalImage(null)}
              className="absolute -top-3 -right-3 bg-neutral-800 hover:bg-neutral-700 text-white rounded-full w-9 h-9 flex items-center justify-center transition-colors border border-neutral-700"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <button
              onClick={() => downloadImage(modalImage, "excalidraw-style")}
              className="absolute bottom-4 right-4 bg-pink-500 hover:bg-pink-600 text-white rounded-xl px-4 py-2 flex items-center gap-2 shadow-lg shadow-pink-500/30 font-medium text-sm transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Descargar
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
