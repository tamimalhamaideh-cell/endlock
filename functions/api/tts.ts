/**
 * Cloudflare Pages Function: POST /api/tts
 * Synthesizes ultra-realistic Microsoft Edge Neural TTS MP3 audio ($0 server cost)
 * for all 20 Endlock Studio languages with 24-hour Cloudflare edge caching.
 *
 * Also exports `handleEdgeTtsRequest` for reuse by Express (`server.ts`)
 * and Vite dev server middleware (`vite.config.ts`).
 */

const EDGE_TRUSTED_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_TTS_HOST = 'speech.platform.bing.com';
const EDGE_TTS_PATH = '/consumer/speech/synthesize/readaloud/edge/v1';
const EDGE_SEC_GEC_VERSION = '1-130.0.2849.68';
const EDGE_ORIGIN = 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold';
const EDGE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0';

const MAX_BODY_BYTES = 16 * 1024;
const MAX_TEXT_LENGTH = 1200;
const TTS_TIMEOUT_MS = 10_000;
const CACHE_CONTROL_HEADER = 'public, max-age=86400';

export type EdgeTtsLang =
  | 'en' | 'ar' | 'tr' | 'fr' | 'es' | 'de' | 'ur' | 'ru' | 'zh' | 'ja' | 'hi'
  | 'ko' | 'fi' | 'pl' | 'id' | 'bn' | 'nl' | 'ka' | 'cs' | 'hr' | 'pt' | 'it';
export type EdgeTtsGender = 'male' | 'female';

export interface EdgeNeuralVoicePair {
  male: string;
  female: string;
  bcp47: string;
}

export const EDGE_NEURAL_VOICES: Record<EdgeTtsLang, EdgeNeuralVoicePair> = {
  en: { male: 'en-US-AndrewMultilingualNeural', female: 'en-US-AriaNeural', bcp47: 'en-US' },
  ar: { male: 'ar-SA-HamedNeural', female: 'ar-SA-ZariyahNeural', bcp47: 'ar-SA' },
  tr: { male: 'tr-TR-AhmetNeural', female: 'tr-TR-EmelNeural', bcp47: 'tr-TR' },
  fr: { male: 'fr-FR-HenriNeural', female: 'fr-FR-DeniseNeural', bcp47: 'fr-FR' },
  es: { male: 'es-ES-AlvaroNeural', female: 'es-ES-ElviraNeural', bcp47: 'es-ES' },
  de: { male: 'de-DE-ConradNeural', female: 'de-DE-KatjaNeural', bcp47: 'de-DE' },
  ur: { male: 'ur-PK-AsadNeural', female: 'ur-PK-UzmaNeural', bcp47: 'ur-PK' },
  ru: { male: 'ru-RU-DmitryNeural', female: 'ru-RU-SvetlanaNeural', bcp47: 'ru-RU' },
  zh: { male: 'zh-CN-YunxiNeural', female: 'zh-CN-XiaoxiaoNeural', bcp47: 'zh-CN' },
  ja: { male: 'ja-JP-KeitaNeural', female: 'ja-JP-NanamiNeural', bcp47: 'ja-JP' },
  hi: { male: 'hi-IN-MadhurNeural', female: 'hi-IN-SwaraNeural', bcp47: 'hi-IN' },
  ko: { male: 'ko-KR-InJoonNeural', female: 'ko-KR-SunHiNeural', bcp47: 'ko-KR' },
  fi: { male: 'fi-FI-HarriNeural', female: 'fi-FI-NooraNeural', bcp47: 'fi-FI' },
  pl: { male: 'pl-PL-MarekNeural', female: 'pl-PL-ZofiaNeural', bcp47: 'pl-PL' },
  id: { male: 'id-ID-ArdiNeural', female: 'id-ID-GadisNeural', bcp47: 'id-ID' },
  bn: { male: 'bn-BD-PradeepNeural', female: 'bn-BD-NabanitaNeural', bcp47: 'bn-BD' },
  nl: { male: 'nl-NL-MaartenNeural', female: 'nl-NL-ColetteNeural', bcp47: 'nl-NL' },
  ka: { male: 'ka-GE-GiorgiNeural', female: 'ka-GE-EkaNeural', bcp47: 'ka-GE' },
  cs: { male: 'cs-CZ-AntoninNeural', female: 'cs-CZ-VlastaNeural', bcp47: 'cs-CZ' },
  hr: { male: 'hr-HR-SreckoNeural', female: 'hr-HR-GabrijelaNeural', bcp47: 'hr-HR' },
  pt: { male: 'pt-BR-AntonioNeural', female: 'pt-BR-FranciscaNeural', bcp47: 'pt-BR' },
  it: { male: 'it-IT-DiegoNeural', female: 'it-IT-ElsaNeural', bcp47: 'it-IT' },
};

export interface CloudflareTtsEnv {
  [key: string]: unknown;
}

interface PagesFunctionContext {
  request: Request;
  env?: CloudflareTtsEnv;
}

interface TtsRequestBody {
  text?: unknown;
  gender?: unknown;
  lang?: unknown;
  rate?: unknown;
}

interface CloudflareWebSocket extends WebSocket {
  accept?: () => void;
}

function getSameOriginCorsHeaders(request: Request): Record<string, string> {
  const originHeader = request.headers.get('origin');
  if (!originHeader) return {};
  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(originHeader);
    if (originUrl.origin === reqUrl.origin) {
      return {
        'Access-Control-Allow-Origin': originUrl.origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        Vary: 'Origin',
      };
    }
  } catch {
    // ignore malformed Origin header
  }
  return {};
}

function jsonError(
  error: string,
  status: number,
  extraHeaders?: HeadersInit,
  fallback = false
): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(fallback ? { error, fallback: 'browser-tts' } : { error }), {
    status,
    headers,
  });
}

export function stripMarkdownForEdgeTts(raw: string): string {
  return String(raw || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/[•▪▸◆✨🧠⚡🎙️👨👩🔇🚀🎉🔧🧪]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function makeUuidHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function generateSecMsGec(): Promise<string> {
  // Windows filetime ticks (100ns intervals since 1601-01-01), rounded down to 5 minutes
  const WIN_EPOCH_SEC = 11644473600;
  let ticks = Date.now() / 1000 + WIN_EPOCH_SEC;
  ticks -= ticks % 300;
  ticks *= 1e7;
  const input = `${ticks.toFixed(0)}${EDGE_TRUSTED_TOKEN}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function resolveLang(raw: unknown): EdgeTtsLang {
  const lower = String(raw || 'en').toLowerCase().slice(0, 2);
  if (lower in EDGE_NEURAL_VOICES) return lower as EdgeTtsLang;
  return 'en';
}

function resolveGender(raw: unknown): EdgeTtsGender {
  return String(raw || '').toLowerCase() === 'male' ? 'male' : 'female';
}

function normalizeRate(raw: unknown): string {
  const num = Number(raw);
  if (!Number.isFinite(num)) return '+2%';
  const pct = Math.round((Math.min(1.35, Math.max(0.75, num)) - 1) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function extractBinaryAudioFrame(data: Uint8Array): Uint8Array | null {
  if (data.byteLength < 4) return null;
  const headerLen = (data[0] << 8) | data[1];
  const headerStart = 2;
  const payloadStart = headerStart + headerLen;
  if (payloadStart >= data.byteLength) return null;
  const headerText = new TextDecoder().decode(data.subarray(headerStart, payloadStart));
  if (!headerText.includes('Path:audio')) return null;
  return data.subarray(payloadStart);
}

function buildSpeechConfigFrame(): string {
  const ts = new Date().toUTCString();
  const payload = JSON.stringify({
    context: {
      synthesis: {
        audio: {
          metadataoptions: {
            sentenceBoundaryEnabled: 'false',
            wordBoundaryEnabled: 'false',
          },
          outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
        },
      },
    },
  });
  return `X-Timestamp:${ts}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n${payload}`;
}

function buildSsmlFrame(params: {
  requestId: string;
  voiceName: string;
  bcp47: string;
  rate: string;
  text: string;
}): string {
  const ts = new Date().toUTCString();
  const safeText = escapeXml(params.text);
  const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${params.bcp47}'><voice name='${params.voiceName}'><prosody pitch='+0Hz' rate='${params.rate}' volume='+0%'>${safeText}</prosody></voice></speak>`;
  return `X-RequestId:${params.requestId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${ts}\r\nPath:ssml\r\n\r\n${ssml}`;
}

async function openEdgeWebSocket(urlHttps: string, urlWss: string): Promise<CloudflareWebSocket> {
  // Cloudflare Workers runtime path: fetch upgrade returns response.webSocket
  try {
    const cfRes = (await fetch(urlHttps, {
      headers: {
        Upgrade: 'websocket',
        Pragma: 'no-cache',
        'Cache-Control': 'no-cache',
        Origin: EDGE_ORIGIN,
        'User-Agent': EDGE_USER_AGENT,
        'Accept-Language': 'en-US,en;q=0.9',
      },
    })) as Response & { webSocket?: CloudflareWebSocket };

    if (cfRes.webSocket) {
      cfRes.webSocket.accept?.();
      return cfRes.webSocket;
    }
  } catch {
    // Fall through to standard WebSocket constructor (Node 22+ dev server)
  }

  // Standard WebSocket fallback for Node 22+ environments
  if (typeof globalThis.WebSocket === 'function') {
    return new globalThis.WebSocket(urlWss) as CloudflareWebSocket;
  }

  throw new Error('WebSocket client unavailable in this runtime.');
}

async function synthesizeEdgeNeuralMp3(params: {
  text: string;
  voiceName: string;
  bcp47: string;
  rate: string;
}): Promise<Uint8Array> {
  const connectionId = makeUuidHex();
  const requestId = makeUuidHex();
  const secMsGec = await generateSecMsGec();
  const query = `TrustedClientToken=${EDGE_TRUSTED_TOKEN}&ConnectionId=${connectionId}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=${EDGE_SEC_GEC_VERSION}`;
  const urlHttps = `https://${EDGE_TTS_HOST}${EDGE_TTS_PATH}?${query}`;
  const urlWss = `wss://${EDGE_TTS_HOST}${EDGE_TTS_PATH}?${query}`;

  const ws = await openEdgeWebSocket(urlHttps, urlWss);
  const audioChunks: Uint8Array[] = [];

  return new Promise<Uint8Array>((resolve, reject) => {
    let settled = false;
    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
      if (err) {
        reject(err);
      } else if (audioChunks.length === 0) {
        reject(new Error('Edge Neural TTS returned empty audio stream.'));
      } else {
        resolve(concatUint8Arrays(audioChunks));
      }
    };

    const timeoutId = setTimeout(() => {
      finish(new Error('Edge Neural TTS synthesis timed out.'));
    }, TTS_TIMEOUT_MS);

    const sendFrames = () => {
      try {
        ws.send(buildSpeechConfigFrame());
        ws.send(
          buildSsmlFrame({
            requestId,
            voiceName: params.voiceName,
            bcp47: params.bcp47,
            rate: params.rate,
            text: params.text,
          })
        );
      } catch (err) {
        finish(err instanceof Error ? err : new Error('Failed to send SSML frame.'));
      }
    };

    const handleMessage = async (eventData: unknown) => {
      if (settled) return;
      if (typeof eventData === 'string') {
        if (eventData.includes('Path:turn.end')) {
          finish();
        }
        return;
      }

      try {
        let bytes: Uint8Array | null = null;
        if (eventData instanceof ArrayBuffer) {
          bytes = new Uint8Array(eventData);
        } else if (ArrayBuffer.isView(eventData)) {
          bytes = new Uint8Array(eventData.buffer, eventData.byteOffset, eventData.byteLength);
        } else if (typeof Blob !== 'undefined' && eventData instanceof Blob) {
          bytes = new Uint8Array(await eventData.arrayBuffer());
        }
        if (bytes) {
          const frame = extractBinaryAudioFrame(bytes);
          if (frame && frame.byteLength > 0) {
            audioChunks.push(frame);
          }
        }
      } catch {
        // ignore malformed binary frame
      }
    };

    ws.addEventListener('message', (ev: MessageEvent) => {
      void handleMessage(ev.data);
    });
    ws.addEventListener('error', () => {
      finish(new Error('Edge Neural TTS WebSocket connection error.'));
    });
    ws.addEventListener('close', () => {
      if (!settled) {
        finish(audioChunks.length > 0 ? undefined : new Error('Edge Neural TTS connection closed early.'));
      }
    });

    if (ws.readyState === 1 /* OPEN */) {
      sendFrames();
    } else {
      ws.addEventListener('open', () => sendFrames(), { once: true });
    }
  });
}

async function computeCacheRequest(reqUrl: string, voiceName: string, rate: string, text: string): Promise<Request> {
  const hashInput = `${voiceName}|${rate}|${text}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(hashInput));
  const keyHex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  const url = new URL(reqUrl);
  url.pathname = `/api/tts/__cache/${keyHex}.mp3`;
  url.search = '';
  return new Request(url.toString(), { method: 'GET' });
}

export async function handleEdgeTtsRequest(
  request: Request,
  _env?: CloudflareTtsEnv
): Promise<Response> {
  const method = request.method.toUpperCase();
  const corsHeaders = getSameOriginCorsHeaders(request);

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } });
  }

  if (method !== 'POST') {
    return jsonError('Method not allowed. Use POST.', 405, corsHeaders);
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonError('Unable to read request body.', 400, corsHeaders);
  }

  if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
    return jsonError('Invalid or oversized request payload.', 400, corsHeaders);
  }

  let parsed: TtsRequestBody;
  try {
    const json = JSON.parse(rawBody) as unknown;
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return jsonError('Request body must be a JSON object.', 400, corsHeaders);
    }
    parsed = json as TtsRequestBody;
  } catch {
    return jsonError('Invalid JSON request body.', 400, corsHeaders);
  }

  const cleanText = stripMarkdownForEdgeTts(typeof parsed.text === 'string' ? parsed.text : '');
  if (!cleanText) {
    return jsonError('Missing text to synthesize.', 400, corsHeaders);
  }

  const cappedText = cleanText.slice(0, MAX_TEXT_LENGTH);
  const lang = resolveLang(parsed.lang);
  const gender = resolveGender(parsed.gender);
  const voicePair = EDGE_NEURAL_VOICES[lang];
  const voiceName = voicePair[gender];
  const rate = normalizeRate(parsed.rate);

  // Use 24-hour Cloudflare edge Cache API when available
  const cfCaches = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  let cacheKeyReq: Request | null = null;
  if (cfCaches) {
    try {
      cacheKeyReq = await computeCacheRequest(request.url, voiceName, rate, cappedText);
      const cached = await cfCaches.match(cacheKeyReq);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        Object.entries(corsHeaders).forEach(([k, v]) => hitHeaders.set(k, v));
        hitHeaders.set('X-Endlock-TTS-Cache', 'HIT');
        return new Response(cached.body, { status: 200, headers: hitHeaders });
      }
    } catch {
      // ignore cache lookup errors
    }
  }

  try {
    const mp3Bytes = await synthesizeEdgeNeuralMp3({
      text: cappedText,
      voiceName,
      bcp47: voicePair.bcp47,
      rate,
    });

    const outHeaders = new Headers(corsHeaders);
    outHeaders.set('Content-Type', 'audio/mpeg');
    outHeaders.set('Cache-Control', CACHE_CONTROL_HEADER);
    outHeaders.set('X-Content-Type-Options', 'nosniff');
    outHeaders.set('X-Endlock-Voice', voiceName);
    outHeaders.set('X-Endlock-TTS-Cache', 'MISS');

    const mp3Copy = new Uint8Array(mp3Bytes.byteLength);
    mp3Copy.set(mp3Bytes);
    const response = new Response(mp3Copy.buffer, { status: 200, headers: outHeaders });

    if (cfCaches && cacheKeyReq) {
      try {
        await cfCaches.put(cacheKeyReq, response.clone());
      } catch {
        // ignore cache store errors
      }
    }

    return response;
  } catch (err) {
    const msg = err instanceof Error && err.message ? err.message : 'Edge Neural TTS unavailable.';
    // Return 503 with fallback flag so browser client seamlessly uses gender-filtered speechSynthesis
    return jsonError(msg, 503, corsHeaders, true);
  }
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  return handleEdgeTtsRequest(context.request, context.env);
}

export async function onRequestOptions(context: PagesFunctionContext): Promise<Response> {
  return handleEdgeTtsRequest(context.request, context.env);
}
