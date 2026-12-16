import type { PromptAttachment } from '@/types';

export const PROMPT_ATTACHMENT_ACCEPT =
  'image/*,audio/*,.glb,.gltf,.obj,.fbx,.stl,.mp3,.wav,.ogg,.json,.csv,.txt,.md,.html,.htm,.tsx,.ts,.js,.jsx,.css,.svg,*/*';

const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|gif|bmp|avif|ico)$/i;
const MODEL_EXTENSIONS = /\.(glb|gltf|obj|fbx|stl)$/i;
const AUDIO_EXTENSIONS = /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i;
const TEXT_EXTENSIONS = /\.(html?|tsx?|jsx?|json|csv|txt|md|css|svg|xml|ya?ml)$/i;
const MAX_TEXT_CHARS = 80000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_BINARY_BYTES = 15 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export async function readPromptFiles(
  fileList: FileList | File[]
): Promise<{ attachments: PromptAttachment[]; error?: string }> {
  const files = Array.from(fileList);
  const attachments: PromptAttachment[] = [];
  const rejected: string[] = [];

  for (const file of files) {
    const isImage =
      (file.type.startsWith('image/') && file.type !== 'image/svg+xml') ||
      IMAGE_EXTENSIONS.test(file.name);
    const isModel = MODEL_EXTENSIONS.test(file.name);
    const isAudio = file.type.startsWith('audio/') || AUDIO_EXTENSIONS.test(file.name);
    const isText =
      !isImage &&
      !isModel &&
      !isAudio &&
      (file.type.startsWith('text/') ||
        file.type === 'application/json' ||
        file.type === 'image/svg+xml' ||
        TEXT_EXTENSIONS.test(file.name));

    const maxBytes = isImage ? MAX_IMAGE_BYTES : MAX_BINARY_BYTES;
    if (file.size > maxBytes) {
      rejected.push(`${file.name} (>${Math.round(maxBytes / (1024 * 1024))}MB)`);
      continue;
    }

    const baseId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (isImage) {
      const dataUrl = await readFileAsDataUrl(file);
      if (dataUrl) {
        attachments.push({
          id: baseId,
          name: file.name,
          kind: 'image',
          mimeType: file.type || 'image/png',
          sizeBytes: file.size,
          dataUrl,
        });
      }
      continue;
    }

    if (isModel) {
      const dataUrl = await readFileAsDataUrl(file);
      let textContent: string | undefined;
      if (/\.(gltf|obj)$/i.test(file.name) && file.size <= 300 * 1024) {
        try {
          const rawText = await file.text();
          textContent =
            rawText.length > MAX_TEXT_CHARS
              ? `${rawText.slice(0, MAX_TEXT_CHARS)}\n...[truncated]`
              : rawText;
        } catch {
          // Binary or unreadable text fallback ignored cleanly
        }
      }
      attachments.push({
        id: baseId,
        name: file.name,
        kind: 'model',
        mimeType:
          file.type ||
          (/\.glb$/i.test(file.name)
            ? 'model/gltf-binary'
            : /\.gltf$/i.test(file.name)
            ? 'model/gltf+json'
            : 'application/octet-stream'),
        sizeBytes: file.size,
        dataUrl,
        ...(textContent ? { textContent } : {}),
      });
      continue;
    }

    if (isAudio) {
      const dataUrl = await readFileAsDataUrl(file);
      attachments.push({
        id: baseId,
        name: file.name,
        kind: 'audio',
        mimeType: file.type || 'audio/mpeg',
        sizeBytes: file.size,
        dataUrl,
      });
      continue;
    }

    if (isText) {
      const rawText = await file.text();
      const textContent =
        rawText.length > MAX_TEXT_CHARS
          ? `${rawText.slice(0, MAX_TEXT_CHARS)}\n...[truncated]`
          : rawText;
      const dataUrl = await readFileAsDataUrl(file);
      attachments.push({
        id: baseId,
        name: file.name,
        kind: 'text',
        mimeType: file.type || 'text/plain',
        sizeBytes: file.size,
        textContent,
        dataUrl,
      });
      continue;
    }

    // Generic binary fallback so any creator file is accepted cleanly
    const dataUrl = await readFileAsDataUrl(file);
    attachments.push({
      id: baseId,
      name: file.name,
      kind: 'binary',
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      dataUrl,
    });
  }

  return {
    attachments,
    error:
      rejected.length > 0
        ? `Skipped oversized file(s): ${rejected.join(', ')}`
        : undefined,
  };
}
