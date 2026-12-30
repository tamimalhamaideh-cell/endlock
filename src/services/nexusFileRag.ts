/**
 * nexusFileRag.ts — Zero-Storage Multimodal & Large File Engine (100% In-Browser)
 *
 * 1. Client-Side File Parser (PDF, DOCX via JSZip, TXT, CSV, JSON, MD, and code files — 0 GB server storage)
 * 2. Bilingual Unicode-aware BM25 RAG Chunker:
 *    - Files <= 45,000 chars (~11k tokens) attach directly
 *    - Files > 45,000 chars slice into 1,800-char overlapping chunks (250-char overlap)
 *      and inject only the top 5 BM25-ranked chunks per question (with first/middle/last fallback)
 * 3. Canvas Image Compressor:
 *    - Resizes uploaded vision images to max 1024px at 80% JPEG (< 150 KB target)
 */

import JSZip from 'jszip';

export const DIRECT_ATTACH_CHAR_LIMIT = 45_000;
export const RAG_CHUNK_SIZE = 1_800;
export const RAG_CHUNK_OVERLAP = 250;
export const RAG_TOP_K = 5;
export const MAX_IMAGE_DIM = 1024;
export const TARGET_IMAGE_MAX_BYTES = 150 * 1024;

export interface NexusRagChunk {
  index: number;
  text: string;
  tokens: string[];
}

export interface NexusAttachedFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  charCount: number;
  strategy: 'direct' | 'bm25-rag';
  rawText?: string;
  chunks?: NexusRagChunk[];
  summaryPreview: string;
  createdAt: number;
}

export interface NexusAttachedImage {
  id: string;
  name: string;
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

export interface RagRetrievalResult {
  fileName: string;
  strategy: 'direct' | 'bm25-rag';
  matchedChunks: Array<{ index: number; score: number; text: string }>;
  contextBlock: string;
}

/** Normalize Arabic diacritics/alef/yaa and tokenize Unicode letters/numbers */
export function tokenizeBilingual(input: string): string[] {
  const normalized = (input || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Arabic harakat
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');

  const matches = normalized.match(/[\p{L}\p{N}]{2,}/gu);
  return matches ? matches : [];
}

/** Slice text into 1,800-char overlapping chunks with 250-char overlap */
export function chunkTextForRag(
  text: string,
  chunkSize = RAG_CHUNK_SIZE,
  overlap = RAG_CHUNK_OVERLAP
): NexusRagChunk[] {
  const clean = (text || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  const step = Math.max(200, chunkSize - overlap);
  const chunks: NexusRagChunk[] = [];
  let offset = 0;
  let idx = 0;
  while (offset < clean.length && idx < 400) {
    const slice = clean.slice(offset, offset + chunkSize).trim();
    if (slice) {
      chunks.push({
        index: idx,
        text: slice,
        tokens: tokenizeBilingual(slice),
      });
      idx += 1;
    }
    if (offset + chunkSize >= clean.length) break;
    offset += step;
  }
  return chunks;
}

/** Unicode-aware BM25 ranking with first/middle/last summary fallback */
export function retrieveTopBm25Chunks(
  file: NexusAttachedFile,
  query: string,
  topK = RAG_TOP_K
): RagRetrievalResult {
  if (file.strategy === 'direct' || !file.chunks || file.chunks.length === 0) {
    const text = (file.rawText || file.summaryPreview || '').slice(0, DIRECT_ATTACH_CHAR_LIMIT);
    return {
      fileName: file.name,
      strategy: 'direct',
      matchedChunks: text ? [{ index: 0, score: 1, text }] : [],
      contextBlock: text ? `--- File: ${file.name} (direct, ${file.charCount.toLocaleString()} chars) ---\n${text}` : '',
    };
  }

  const chunks = file.chunks;
  const queryTokens = Array.from(new Set(tokenizeBilingual(query)));
  const N = chunks.length;
  const avgDocLen =
    chunks.reduce((acc, c) => acc + c.tokens.length, 0) / Math.max(1, N);

  const k1 = 1.5;
  const b = 0.75;

  // Document frequency map for query tokens
  const dfMap = new Map<string, number>();
  for (const qt of queryTokens) {
    let df = 0;
    for (const c of chunks) {
      if (c.tokens.includes(qt)) df += 1;
    }
    dfMap.set(qt, df);
  }

  const scored = chunks.map((chunk) => {
    let score = 0;
    const dl = chunk.tokens.length || 1;
    const tfMap = new Map<string, number>();
    for (const t of chunk.tokens) {
      tfMap.set(t, (tfMap.get(t) || 0) + 1);
    }
    for (const qt of queryTokens) {
      const tf = tfMap.get(qt) || 0;
      if (tf === 0) continue;
      const df = dfMap.get(qt) || 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const num = tf * (k1 + 1);
      const den = tf + k1 * (1 - b + (b * dl) / Math.max(1, avgDocLen));
      score += idf * (num / den);
    }
    return { index: chunk.index, score, text: chunk.text };
  });

  scored.sort((a, bItem) => bItem.score - a.score);
  const topHits = scored.filter((s) => s.score > 0).slice(0, topK);

  let finalChunks = topHits;
  if (finalChunks.length === 0) {
    // First / Middle / Last summary fallback when question has low lexical overlap
    const pickIndices = Array.from(
      new Set([0, Math.floor(N / 4), Math.floor(N / 2), Math.floor((3 * N) / 4), N - 1])
    ).slice(0, Math.min(topK, N));
    finalChunks = pickIndices.map((i) => ({
      index: chunks[i].index,
      score: 0,
      text: chunks[i].text,
    }));
  }

  const contextBlock = [
    `--- File: ${file.name} (BM25 RAG · ${finalChunks.length} of ${N} chunks, ${file.charCount.toLocaleString()} chars total) ---`,
    ...finalChunks.map(
      (c) => `[Chunk #${c.index + 1}${c.score > 0 ? ` · score ${c.score.toFixed(2)}` : ' · summary'}]\n${c.text}`
    ),
  ].join('\n\n');

  return {
    fileName: file.name,
    strategy: 'bm25-rag',
    matchedChunks: finalChunks,
    contextBlock,
  };
}

/** Lightweight in-browser DOCX text extractor using JSZip */
async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    throw new Error('Could not find word/document.xml inside DOCX archive.');
  }
  const xml = await docEntry.async('text');
  return xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Lightweight zero-dependency PDF text extractor (latin + uncompressed BT/ET streams) */
function extractPdfTextLightweight(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('latin1');
  const raw = decoder.decode(bytes);
  const pieces: string[] = [];

  // Extract string literals inside PDF text blocks BT ... ET
  const blockRe = /BT([\s\S]*?)ET/g;
  let block: RegExpExecArray | null;
  while ((block = blockRe.exec(raw)) !== null) {
    const body = block[1];
    const strRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|\[([^\]]*)\]\s*TJ/g;
    let sm: RegExpExecArray | null;
    while ((sm = strRe.exec(body)) !== null) {
      if (sm[1]) {
        pieces.push(sm[1]);
      } else if (sm[2]) {
        const inner = sm[2].match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g);
        if (inner) {
          pieces.push(inner.map((s) => s.slice(1, -1)).join(''));
        }
      }
    }
  }

  const cleaned = pieces
    .join(' ')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/[^\x09\x0A\x20-\x7E\u0600-\u06FF]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  if (cleaned.length >= 24) return cleaned;

  // Fallback: readable ASCII runs if PDF uses compressed streams
  const asciiRuns = raw.match(/[\x20-\x7E]{12,}/g) || [];
  return asciiRuns
    .filter((line) => !/^(?:\/Type|\/Font|\/Filter|endobj|stream|endstream|xref)/.test(line.trim()))
    .slice(0, 120)
    .join('\n')
    .slice(0, 20000);
}

export async function parseBrowserDocumentFile(file: File): Promise<NexusAttachedFile> {
  const lower = file.name.toLowerCase();
  let extracted = '';

  if (lower.endsWith('.docx')) {
    extracted = await extractDocxText(await file.arrayBuffer());
  } else if (lower.endsWith('.pdf')) {
    extracted = extractPdfTextLightweight(await file.arrayBuffer());
    if (!extracted.trim()) {
      extracted = `[PDF "${file.name}" (${Math.round(file.size / 1024)} KB) loaded — scanned/compressed stream; paste key text if needed.]`;
    }
  } else {
    extracted = await file.text();
  }

  const trimmed = extracted.trim();
  const isLarge = trimmed.length > DIRECT_ATTACH_CHAR_LIMIT;
  const strategy: 'direct' | 'bm25-rag' = isLarge ? 'bm25-rag' : 'direct';

  return {
    id: `file_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    mimeType: file.type || 'text/plain',
    sizeBytes: file.size,
    charCount: trimmed.length,
    strategy,
    rawText: isLarge ? undefined : trimmed,
    chunks: isLarge ? chunkTextForRag(trimmed) : undefined,
    summaryPreview: trimmed.slice(0, 280),
    createdAt: Date.now(),
  };
}

/** Resize & compress vision images via offscreen <canvas> to max 1024px @ 80% JPEG (< 150 KB target) */
export async function compressVisionImageFile(file: File): Promise<NexusAttachedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.8;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    let byteEstimate = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);

    // Gently reduce quality if still above 150 KB target
    while (byteEstimate > TARGET_IMAGE_MAX_BYTES && quality > 0.45) {
      quality = Number((quality - 0.1).toFixed(2));
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      byteEstimate = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
    }

    return {
      id: `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      dataUrl,
      originalBytes: file.size,
      compressedBytes: byteEstimate,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function buildFileRagContextForPrompt(files: NexusAttachedFile[], query: string): {
  contextText: string;
  statsLabel: string;
  matchedChunkCount: number;
} {
  if (!files.length) {
    return { contextText: '', statsLabel: '', matchedChunkCount: 0 };
  }
  const results = files.map((f) => retrieveTopBm25Chunks(f, query, RAG_TOP_K));
  const contextText = results.map((r) => r.contextBlock).filter(Boolean).join('\n\n');
  const matchedChunkCount = results.reduce((sum, r) => sum + r.matchedChunks.length, 0);
  const ragCount = results.filter((r) => r.strategy === 'bm25-rag').length;
  const statsLabel =
    ragCount > 0
      ? `BM25 RAG (${matchedChunkCount} chunks from ${files.length} file${files.length > 1 ? 's' : ''})`
      : `${files.length} file${files.length > 1 ? 's' : ''} attached directly`;
  return { contextText, statsLabel, matchedChunkCount };
}
