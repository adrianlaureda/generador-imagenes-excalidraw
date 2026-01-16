# Generador de Imágenes Excalidraw

Aplicación Next.js que usa Google Gemini AI para generar imágenes con el estilo de dibujo a mano de Excalidraw. Sube imágenes de referencia, describe lo que quieres visualizar y genera múltiples variaciones. Después, refina iterativamente tus favoritas.

## Características

- **Imágenes de referencia** - Sube hasta 3 imágenes para guiar el estilo (incluye referencias por defecto)
- **Documentos de contexto** - Añade PDFs, HTML, Markdown o texto como contexto adicional
- **Generación por lotes** - Genera 1-3 variaciones de imagen
- **Refinamiento iterativo** - Selecciona cualquier imagen generada y refínala con instrucciones adicionales
- **Árbol de refinamiento** - Sigue refinando refinamientos para explorar variaciones
- **Navegación por teclado** - Usa flechas izquierda/derecha para navegar entre imágenes
- **Descarga y preview** - Descarga imágenes individuales o visualízalas en modal a pantalla completa
- **Modo oscuro** - Interfaz moderna con tema oscuro

## Cómo funciona

1. **Imágenes de referencia**: La app carga imágenes de referencia estilo Excalidraw por defecto, o puedes subir las tuyas
2. **Documentos de contexto** (opcional): Añade PDFs, HTML, MD o imágenes adicionales como contexto
3. **Prompt del sistema**: Un prompt personalizable indica a la IA que imite la estética Excalidraw
4. **Contenido**: Describe lo que quieres visualizar
5. **Generación**: La app envía tu prompt + referencias + contexto al modelo de generación de Gemini
6. **Refinamiento**: Haz clic en cualquier imagen generada y proporciona instrucciones para crear 3 nuevas variaciones

## Instalación

### Requisitos

- Node.js 18+
- API key de Google AI Studio con acceso a generación de imágenes Gemini

### Pasos

1. Clonar el repositorio:
   ```bash
   git clone https://github.com/adrianlaureda/generador-imagenes-excalidraw.git
   cd generador-imagenes-excalidraw
   ```

2. Instalar dependencias:
   ```bash
   npm install
   ```

3. Crear archivo `.env.local` con tu API key de Gemini:
   ```bash
   GEMINI_API_KEY=tu_api_key_aqui
   ```

   Obtén tu API key en [Google AI Studio](https://aistudio.google.com/apikey)

4. Iniciar servidor de desarrollo:
   ```bash
   npm run dev
   ```

5. Abrir [http://localhost:3000](http://localhost:3000) en el navegador

## Estructura del proyecto

```
src/
├── app/
│   ├── api/generate/route.ts   # Endpoint API para generación
│   ├── globals.css             # Estilos globales (modo oscuro)
│   ├── layout.tsx              # Layout raíz
│   └── page.tsx                # UI principal
└── components/
    ├── DocumentUploader.tsx    # Upload de documentos de contexto
    └── ImageUploader.tsx       # Upload de imágenes de referencia
```

## Stack técnico

- **Framework**: Next.js 16 con App Router
- **IA**: Google Gemini (`@google/genai`) - modelo `gemini-3-pro-image-preview`
- **Estilos**: Tailwind CSS 4
- **Lenguaje**: TypeScript

## Consejos de uso

- El prompt por defecto funciona bien para outputs estilo Excalidraw, pero puedes personalizarlo
- Para mejores resultados, usa descripciones claras del contenido a visualizar
- La función de refinamiento es útil para iterar sobre resultados prometedores
- Usa las flechas del teclado para comparar imágenes rápidamente
- Los documentos de contexto (PDFs, artículos) ayudan a que la IA entienda mejor el tema
