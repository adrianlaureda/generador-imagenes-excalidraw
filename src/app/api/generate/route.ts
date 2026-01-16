import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const MODEL_NAME = "gemini-3-pro-image-preview";

interface ContextDocument {
  data: string;
  mimeType: string;
  name?: string;
}

interface GenerateRequest {
  prompt: string;
  referenceImages: { data: string; mimeType: string }[];
  contextDocuments?: ContextDocument[];
  count?: number;
}

async function generateSingleImage(
  prompt: string,
  referenceImages: { data: string; mimeType: string }[],
  contextDocuments: ContextDocument[],
  index: number
): Promise<{ index: number; image?: string; error?: string }> {
  try {
    // Construir las partes del mensaje
    const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];

    // 1. Añadir documentos de contexto primero (para que el modelo los procese como información)
    if (contextDocuments.length > 0) {
      parts.push({
        text: "Documentos de contexto para entender el contenido a ilustrar:"
      });

      for (const doc of contextDocuments) {
        parts.push({
          inlineData: {
            data: doc.data,
            mimeType: doc.mimeType,
          },
        });
      }
    }

    // 2. Añadir imágenes de referencia de estilo
    if (referenceImages.length > 0) {
      parts.push({
        text: "Imágenes de referencia de estilo visual a imitar:"
      });

      for (const img of referenceImages) {
        parts.push({
          inlineData: {
            data: img.data,
            mimeType: img.mimeType,
          },
        });
      }
    }

    // 3. Añadir el prompt principal con indicación de variación
    parts.push({
      text: `${prompt}\n\n(Variación ${index + 1} - genera una interpretación única)`
    });

    const response = await genai.models.generateContent({
      model: MODEL_NAME,
      contents: [
        {
          role: "user",
          parts,
        },
      ],
      config: {
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: {
          aspectRatio: "16:9",
          imageSize: "4K",
        },
      },
    });

    const candidate = response.candidates?.[0];
    if (!candidate?.content?.parts) {
      console.error(`[Image ${index}] No response parts from model`);
      return { index, error: "No response from model" };
    }

    for (const part of candidate.content.parts) {
      if (part.inlineData?.data) {
        console.log(`[Image ${index}] Generated successfully`);
        return {
          index,
          image: `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}`,
        };
      }
    }

    // Log what we got instead
    const partTypes = candidate.content.parts.map(p => p.text ? "text" : p.inlineData ? "inlineData" : "unknown");
    console.error(`[Image ${index}] No image in response. Parts received: ${partTypes.join(", ")}`);
    return { index, error: "No image in response" };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error(`[Image ${index}] Generation failed:`, errorMessage);
    if (error instanceof Error && error.stack) {
      console.error(`[Image ${index}] Stack:`, error.stack);
    }
    return {
      index,
      error: errorMessage,
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: GenerateRequest = await request.json();
    const { prompt, referenceImages, contextDocuments = [], count = 3 } = body;

    if (!prompt || !referenceImages || referenceImages.length === 0) {
      return NextResponse.json(
        { error: "Prompt and at least one reference image are required" },
        { status: 400 }
      );
    }

    // Log para debugging
    console.log(`Generating ${count} images with ${referenceImages.length} reference images and ${contextDocuments.length} context documents`);

    // Generar imágenes secuencialmente para evitar timeouts
    const results: { index: number; image?: string; error?: string }[] = [];
    const imageCount = Math.min(count, 3); // Máximo 3 imágenes

    for (let i = 0; i < imageCount; i++) {
      const result = await generateSingleImage(prompt, referenceImages, contextDocuments, i);
      results.push(result);
    }

    // Sort by index and extract images
    const sortedResults = results.sort((a, b) => a.index - b.index);
    const images = sortedResults.map((r) => r.image || null);
    const errors = sortedResults
      .filter((r) => r.error)
      .map((r) => ({ index: r.index, error: r.error }));

    return NextResponse.json({ images, errors });
  } catch (error) {
    console.error("API Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
