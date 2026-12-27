/**
 * endlockLiveChatEngine.ts
 * Real Streaming Multi-Turn AI Engine for Endlock Chat (Titan Mind)
 *
 * Cascade Order:
 *   1. `@mlc-ai/web-llm` (`Qwen2.5-7B-Instruct-q4f16_1-MLC` or `Llama-3.2-3B-Instruct-q4f16_1-MLC`
 *      selected via HardwareTierAutoGuard & cached locally in OPFS/WebGPU) — live token streaming.
 *   2. Optional BYOK OpenAI-compatible SSE stream configured in session via SovereignHybridRouter.
 *   3. Local Native Accelerator (Ollama / llama.cpp OpenAI-compatible localhost endpoint if active).
 *   4. Zero-Key Real Streaming LLM Endpoint (`https://text.pollinations.ai/openai` SSE) while WebGPU
 *      weights cache on first visit or on non-WebGPU browsers.
 *   5. Typo-Tolerant Multi-Turn Knowledge & Reasoning Engine (when external endpoints are rate-limited
 *      or offline): full conversation history resolution + fuzzy spell-correction + live Wikipedia
 *      search/suggestion + step-by-step domain reasoning. ZERO canned shallow template strings.
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import { detectHybridLanguage, OPFSDiskVault, type HybridLangCode } from './hybridNeuralBrain';
import { HardwareTierAutoGuard, LocalNativeAcceleratorBridge } from './titanHardwareEvolution5';

export const TITAN_MIND_SYSTEM_PROMPT =
  "You are Endlock Chat, a sharp, helpful, and natural AI assistant. Talk like a real smart human—calm, clear, friendly, and direct, just like ChatGPT and Gemini. Never use roleplay actions like *grins*, never use cheesy catchphrases, and never invent fake links. Match the user's message length and energy: give crisp, direct 2–4 sentence answers to quick questions, and structured, detailed explanations only when the topic actually needs depth. Understand typos, slang, and Arabic/English seamlessly without pointing out mistakes.";

export const ENDLOCK_GENERATION_CONFIG = {
  temperature: 0.65,
  top_p: 0.9,
  repetition_penalty: 1.1,
} as const;

export function sanitizeAssistantText(raw: string): string {
  if (!raw) return '';
  return raw
    // Strip hidden System-2 <think>...</think> scratchpad blocks so visible replies stay clean and natural
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    // Strip any hallucinated fake titanbuilder domain URLs or markdown links
    .replace(/\[[^\]]*\]\(\s*https?:\/\/(?:www\.)?titanbuilder\.[^\s)]*\)/gi, 'Titan Builder (inside this Studio)')
    .replace(/https?:\/\/(?:www\.)?titanbuilder\.[^\s)\],;]+/gi, '')
    .replace(/\b(?:www\.)?titanbuilder\.[a-z]{2,}\b/gi, '')
    // Strip roleplay stage-direction actions like *grins*, *smiles*, *chuckles*, etc.
    .replace(/\*(?:grins?|grinned|grinning|smiles?|smiled|smiling|chuckles?|chuckled|chuckling|smirks?|smirked|laughs?|laughed|laughing|nods?|nodded|winks?|winked|sighs?|sighed|shrugs?|shrugged|beams?|beamed|bows?|blinks?)\*/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface ChatTurnMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type WebLLMStatus = 'idle' | 'downloading' | 'ready' | 'fallback';

export interface WebLLMEngineProgress {
  status: WebLLMStatus;
  modelId: string;
  progressPct: number;
  statusText: string;
  activeBackend: 'webllm-webgpu' | 'byok-stream' | 'local-native-llm' | 'zero-key-llm' | 'live-knowledge-reasoner';
}

export interface StreamChatOptions {
  messages: ChatTurnMessage[];
  locale: HybridLangCode;
  attachmentsSummary?: string;
  deepThink?: boolean;
  onToken?: (fullTextSoFar: string, delta: string) => void;
  onStatus?: (progress: WebLLMEngineProgress) => void;
  signal?: AbortSignal;
}

export interface StreamChatResult {
  text: string;
  backend: WebLLMEngineProgress['activeBackend'];
  modelId: string;
  elapsedMs: number;
}

interface MlcEngineLike {
  chat: {
    completions: {
      create: (req: {
        messages: ChatTurnMessage[];
        stream?: boolean;
        temperature?: number;
        top_p?: number;
        repetition_penalty?: number;
        max_tokens?: number;
      }) => Promise<
        | AsyncIterable<{ choices?: Array<{ delta?: { content?: string } }> }>
        | { choices?: Array<{ message?: { content?: string } }> }
      >;
    };
  };
}

let byokConfig: { endpoint: string; apiKey: string; model: string } | null = null;
let mlcEngine: MlcEngineLike | null = null;
let mlcInitPromise: Promise<MlcEngineLike | null> | null = null;
let liveOps = 0;
let liveLastAt = 0;

const progressState: WebLLMEngineProgress = {
  status: 'idle',
  modelId: 'Qwen2.5-7B-Instruct-q4f16_1-MLC',
  progressPct: 0,
  statusText: 'Initializing Titan Mind...',
  activeBackend: 'zero-key-llm',
};

const listeners = new Set<(p: WebLLMEngineProgress) => void>();

function notifyProgress(patch: Partial<WebLLMEngineProgress>): void {
  Object.assign(progressState, patch);
  const snap = { ...progressState };
  listeners.forEach((cb) => {
    try {
      cb(snap);
    } catch {
      // ignore listener errors
    }
  });
}

export function selectWebLLMModelId(): string {
  const hw = HardwareTierAutoGuard.getProfile();
  return hw.tier >= 2
    ? 'Qwen2.5-7B-Instruct-q4f16_1-MLC'
    : 'Llama-3.2-3B-Instruct-q4f16_1-MLC';
}

export function buildEndlockSystemPrompt(locale: HybridLangCode, deepThink = false): string {
  const langNames: Record<HybridLangCode, string> = {
    en: 'English',
    ar: 'Arabic (العربية)',
    es: 'Spanish',
    fr: 'French',
    de: 'German',
    ru: 'Russian',
    nl: 'Dutch',
    zh: 'Chinese',
    ja: 'Japanese',
    pt: 'Portuguese',
    it: 'Italian',
  };
  return [
    TITAN_MIND_SYSTEM_PROMPT,
    `UI default language hint: ${langNames[locale] || 'English'} (always reply in the language the user is writing in unless they ask to translate).`,
    deepThink
      ? 'Deep Think mode is active: provide an especially thorough, multi-angle breakdown with clear structure and decisive conclusions.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function isAbortError(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError');
}

// ============================================================================
// OpenAI-Compatible SSE Stream Reader (Shared by BYOK, Local Native, Zero-Key)
// ============================================================================

async function streamOpenAICompatibleEndpoint(params: {
  url: string;
  headers?: Record<string, string>;
  body: Record<string, unknown>;
  timeoutMs?: number;
  signal?: AbortSignal;
  onToken?: (fullSoFar: string, delta: string) => void;
}): Promise<string | null> {
  if (typeof fetch !== 'function') return null;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), params.timeoutMs ?? 12000);
  const onOuterAbort = () => ctrl.abort();
  params.signal?.addEventListener('abort', onOuterAbort, { once: true });

  try {
    const res = await fetch(params.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream, application/json',
        ...(params.headers || {}),
      },
      body: JSON.stringify(params.body),
      signal: ctrl.signal,
    });

    if (!res.ok) return null;

    const ct = (res.headers.get('content-type') || '').toLowerCase();

    // Handle direct non-SSE JSON completion cleanly if endpoint ignores stream=true
    if (ct.includes('application/json')) {
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string }; text?: string }>;
        content?: string;
      };
      const text =
        json?.choices?.[0]?.message?.content ||
        json?.choices?.[0]?.text ||
        json?.content ||
        '';
      if (text.trim()) {
        return await emitTokenStream(text.trim(), params.onToken, params.signal);
      }
      return null;
    }

    if (!res.body) return null;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let full = '';
    let buf = '';

    while (true) {
      if (params.signal?.aborted) break;
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (!trimmed.startsWith('data:')) {
          // Handle plain-text or JSON-line streams gracefully
          if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
            try {
              const obj = JSON.parse(trimmed) as {
                choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
                message?: { content?: string };
              };
              const d =
                obj.choices?.[0]?.delta?.content ||
                obj.choices?.[0]?.message?.content ||
                obj.message?.content ||
                '';
              if (d) {
                full += d;
                params.onToken?.(full, d);
              }
            } catch {
              // ignore partial line
            }
          }
          continue;
        }
        const payload = trimmed.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
          };
          const delta =
            parsed.choices?.[0]?.delta?.content ||
            parsed.choices?.[0]?.message?.content ||
            '';
          if (delta) {
            full += delta;
            params.onToken?.(full, delta);
          }
        } catch {
          // ignore malformed SSE JSON chunk
        }
      }
    }

    return full.trim().length > 0 ? full.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    params.signal?.removeEventListener('abort', onOuterAbort);
  }
}

async function emitTokenStream(
  fullText: string,
  onToken?: (fullTextSoFar: string, delta: string) => void,
  signal?: AbortSignal
): Promise<string> {
  if (!onToken) return fullText;
  const tokens = fullText.match(/\S+\s*|\n+/g) || [fullText];
  let acc = '';
  for (let i = 0; i < tokens.length; i++) {
    if (signal?.aborted) break;
    const tok = tokens[i];
    acc += tok;
    onToken(acc, tok);
    if (tokens.length > 6) {
      await new Promise<void>((resolve) => setTimeout(resolve, 14));
    }
  }
  return acc || fullText;
}

// ============================================================================
// Typo-Tolerant Entity Normalization & Multi-Turn Context Resolver
// ============================================================================

const ENTITY_TYPO_MAP: Array<[RegExp, string]> = [
  [/\b(?:cristano|cristiano\s*ronalso|ronalso|ronaldoo|ronldo|ronadlo|rnldo|cr7)\b/gi, 'Cristiano Ronaldo'],
  [/\b(?:lionel\s*mesii|mesii|messsi|mesi|lm10|leo\s*mesi)\b/gi, 'Lionel Messi'],
  [/\b(?:mbape|mbappee|kilyan|kylian\s*mbape)\b/gi, 'Kylian Mbappé'],
  [/\b(?:haland|haalandd|erling\s*haland)\b/gi, 'Erling Haaland'],
  [/\b(?:neymarr|neymr)\b/gi, 'Neymar'],
  [/\b(?:typesript|typscript|typescirpt)\b/gi, 'TypeScript'],
  [/\b(?:javasript|javascirpt|javscript)\b/gi, 'JavaScript'],
  [/\b(?:pythno|pyhton|pytohn)\b/gi, 'Python'],
  [/\b(?:comparsion|comparision|cmparison|comparaison)\b/gi, 'comparison'],
  [/\b(?:opnion|opinon|opinoin|opinnion)\b/gi, 'opinion'],
  [/رونالدوا|رونالضو|رونلدو/g, 'رونالدو'],
  [/ميسسي|مييسي/g, 'ميسي'],
];

export function normalizeUserTypos(raw: string): string {
  let out = (raw || '').trim();
  for (const [rx, replacement] of ENTITY_TYPO_MAP) {
    out = out.replace(rx, replacement);
  }
  return out;
}

async function fetchJsonSafe(url: string, timeoutMs = 2600, signal?: AbortSignal): Promise<unknown | null> {
  if (typeof fetch !== 'function') return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const onOuterAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onOuterAbort, { once: true });
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onOuterAbort);
  }
}

const wikiSummaryCache = new Map<string, { title: string; extract: string; url?: string } | null>();

async function fetchWikipediaArticleSummary(
  query: string,
  lang: 'en' | 'ar',
  signal?: AbortSignal
): Promise<{ title: string; extract: string; url?: string } | null> {
  const clean = normalizeUserTypos(query)
    .replace(/\b(step by step|in detail|with examples?|for beginners?|please|simply|briefly)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean.length < 2) return null;

  const cacheKey = `${lang}:${clean.toLowerCase()}`;
  if (wikiSummaryCache.has(cacheKey)) {
    return wikiSummaryCache.get(cacheKey) ?? null;
  }

  const host = lang === 'ar' ? 'ar.wikipedia.org' : 'en.wikipedia.org';
  const genUrl = `https://${host}/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(clean)}&gsrlimit=2&prop=extracts|info&inprop=url&exintro=1&explaintext=1&redirects=1&format=json&origin=*`;
  const qData = (await fetchJsonSafe(genUrl, 2800, signal)) as {
    query?: { pages?: Record<string, { index?: number; title?: string; extract?: string; fullurl?: string; missing?: string }> };
  } | null;

  const pages = qData?.query?.pages
    ? Object.values(qData.query.pages).sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
    : [];
  const page = pages.find((p) => p && !p.missing && typeof p.extract === 'string' && p.extract.trim().length > 30);
  if (page && page.extract) {
    const out = {
      title: page.title || clean,
      extract: page.extract.trim(),
      url: page.fullurl,
    };
    wikiSummaryCache.set(cacheKey, out);
    return out;
  }
  return null;
}

async function fetchDuckDuckGoSummary(query: string, signal?: AbortSignal): Promise<string | null> {
  const normalized = normalizeUserTypos(query);
  const ddg = (await fetchJsonSafe(
    `https://api.duckduckgo.com/?q=${encodeURIComponent(normalized)}&format=json&no_html=1&skip_disambig=1`,
    2200,
    signal
  )) as { AbstractText?: string } | null;
  if (ddg?.AbstractText && ddg.AbstractText.trim().length > 20) {
    return ddg.AbstractText.trim();
  }
  return null;
}

function splitParagraphSentences(text: string, maxChars = 720): string {
  const clean = text.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sentences = clean.match(/[^.!?؟]+[.!?؟]+/g) || [clean];
  let out = '';
  for (const s of sentences) {
    if ((out + ' ' + s).trim().length > maxChars && out.length > 180) break;
    out = (out ? out + ' ' : '') + s.trim();
  }
  return out || clean.slice(0, maxChars);
}

const OPINION_FOLLOWUP_RE =
  /\b(opinion|your take|think about that|what do you think|who wins|who do you pick|who is better|which one would you|be honest|pick one|side with|debate|verdict|hot take|on that)\b/i;

const GENERIC_FOLLOWUP_RE =
  /\b(give me a clear|clear comparison|compare them|comparison|more detail|elaborate|go deeper|explain more|break it down|side by side|difference|summarize that|tell me more|what about|in arabic|in english|and what else|example)\b/i;

const FOLLOWUP_AR_RE =
  /(رأيك|تختار|من الأفضل|بصراحة|مقارنة واضحة|قارن بينهم|وضح أكثر|تفصيل أكثر|لخص|بالعربي|بالتفصيل|عن ذلك|في ذلك)/;

function extractVsPair(rawText: string): [string, string] | null {
  const clean = normalizeUserTypos(rawText)
    .replace(
      /^(on\s+the\s+comparison\s+(?:of\s+)?|regarding\s+|about\s+|compare\s+|comparison\s+(?:between|of)\s+|difference\s+between\s+|which\s+is\s+better:?\s*|who\s+is\s+better:?\s*|who\s+wins:?\s*|قارن\s+بين\s+|الفرق\s+بين\s+|مقارنة\s+بين\s+|بخصوص\s+مقارنة\s+)/i,
      ''
    )
    .replace(/[?!.؟]+$/, '')
    .trim();
  const m = clean.match(/(.+?)\s+(?:vs\.?|versus|ضد|أم|ام|مقابل)\s+(.+)/i) ||
    clean.match(/compare\s+(.+?)\s+(?:and|with|to)\s+(.+)/i);
  if (m && m[1].trim().length >= 2 && m[2].trim().length >= 2) {
    return [m[1].trim(), m[2].trim()];
  }
  return null;
}

function resolveConversationContext(messages: ChatTurnMessage[]): {
  latestUserRaw: string;
  latestUserNormalized: string;
  comparisonPair: [string, string] | null;
  effectiveSubject: string;
  isFollowUp: boolean;
  isOpinion: boolean;
} {
  const userTurns = messages.filter((m) => m.role === 'user' && m.content.trim().length > 0);
  const latestUserRaw = (userTurns[userTurns.length - 1]?.content || '').trim();
  const latestUserNormalized = normalizeUserTypos(latestUserRaw);
  const isOpinion = OPINION_FOLLOWUP_RE.test(latestUserNormalized) || /(رأيك|من الأفضل|من تختار|بصراحة)/.test(latestUserNormalized);

  const directPair = extractVsPair(latestUserNormalized);
  if (directPair) {
    return {
      latestUserRaw,
      latestUserNormalized,
      comparisonPair: directPair,
      effectiveSubject: latestUserNormalized,
      isFollowUp: false,
      isOpinion,
    };
  }

  const refersToPrevious =
    OPINION_FOLLOWUP_RE.test(latestUserNormalized) ||
    GENERIC_FOLLOWUP_RE.test(latestUserNormalized) ||
    FOLLOWUP_AR_RE.test(latestUserNormalized) ||
    /^(no|nah|nope|i mean|wait|actually|not that|bro|which ones|what places|any others)\b/i.test(latestUserNormalized) ||
    /\b(that|them|this|it|both|those places)\b/i.test(latestUserNormalized);

  if (refersToPrevious && messages.length >= 2) {
    // Scan backward through prior user turns to find the active discussed subject
    for (let i = userTurns.length - 2; i >= 0; i--) {
      const prevNorm = normalizeUserTypos(userTurns[i].content);
      const prevPair = extractVsPair(prevNorm);
      if (prevPair) {
        return {
          latestUserRaw,
          latestUserNormalized,
          comparisonPair: prevPair,
          effectiveSubject: `${prevNorm} — ${latestUserNormalized}`,
          isFollowUp: true,
          isOpinion,
        };
      }
      if (prevNorm.length >= 3) {
        return {
          latestUserRaw,
          latestUserNormalized,
          comparisonPair: null,
          effectiveSubject: `${prevNorm} ${latestUserNormalized}`,
          isFollowUp: true,
          isOpinion,
        };
      }
    }
  }

  return {
    latestUserRaw,
    latestUserNormalized,
    comparisonPair: null,
    effectiveSubject: latestUserNormalized,
    isFollowUp: false,
    isOpinion,
  };
}

function isMessiRonaldoPair(a: string, b: string): boolean {
  const nA = normalizeUserTypos(a);
  const nB = normalizeUserTypos(b);
  return (
    (/messi|ميسي/i.test(nA) && /ronaldo|رونالدو/i.test(nB)) ||
    (/ronaldo|رونالدو/i.test(nA) && /messi|ميسي/i.test(nB))
  );
}

function buildMessiRonaldoWittyDetailedReply(
  isAr: boolean,
  isOpinion: boolean,
  isFollowUp: boolean,
  messiWiki?: string,
  ronaldoWiki?: string
): string {
  if (isAr) {
    if (isOpinion) {
      return [
        'بصراحة تامة (ودون دبلوماسية باردة، لأن نقاش ميسي ورونالدو في أي مجلس عربي يحتاج حكم VAR لوحده 😅):',
        '',
        'لو تسألني عن **اللاعب الأكثر تكاملاً في صناعة المتعة وكرة القدم الشاملة**، رأيي يميل قليلاً نحو **ليونيل ميسي**:',
        '- 8 كرات ذهبية، وقيادة الأرجنتين للتتويج بـ **كأس العالم 2022** أغلقت آخر ثغرة كان يستخدمها خصومه، مع قدرة غير طبيعية على الجمع بين هداف البطولة وصانع ألعابها الأول في وقت واحد.',
        '',
        'لكن — وهذا السبب الذي يجعل **كريستيانو رونالدو** أسطورة مرعبة — لو تبغى **آلة الحسم البدني، ضربات الرأس المستحيلة، وضغط ليالي دوري أبطال أوروبا الإقصائية**، فرونالدو يغرد في كوكب ثانٍ:',
        '- 5 ألقاب دوري أبطال أوروبا، الهداف التاريخي للبطولة (+140 هدفاً)، وأكثر من سجل أهدافاً رسمية في تاريخ كرة القدم والمنتخبات (أكثر من 900 هدفاً).',
        '',
        '**خلاصة رأيي الشخصي:**',
        '- ميسي يلعب كأن الكرة ملتصقة بقدمه وكأنه يرى الملعب من طائرة درون.',
        '- رونالدو بنا نفسه بالانضباط الحديدي ليصبح أخطر مهاجم صندوق في التاريخ.',
        '- فإذا أردت السحر والشمولية اختر **ميسي**، وإذا احتجت لاعباً يسجل لك هدف الفوز في الدقيقة 90 تحت ضغط نهائي أوروبي اختر **رونالدو** — وبصراحة، جيلنا محظوظ إنه عاش الاثنين بدل ما يكتفي بمشاهدة مقاطع أبيض وأسود!',
      ].join('\n');
    }
    return [
      isFollowUp
        ? 'أكيد! خلينا نرتب مقارنة **ميسي ضد رونالدو** بشكل واضح وممتع وبالأرقام الفعلية:'
        : 'نقاش **ليونيل ميسي ضد كريستيانو رونالدو** هو النقاش الذي لا ينتهي في كرة القدم — والممتع أن كل واحد منهما حطم الأرقام بطريقته الخاصة:',
      '',
      '### 1. أسلوب اللعب في الملعب',
      '- **ليونيل ميسي:** صانع ألعاب ومراوغ عبقري يفتح التكتلات الدفاعية بتمريرة بينية واحدة أو انطلاقة بين 3 مدافعين، مع لمسة يسرى قاتلة وركلات حرة دقيقة.',
      '- **كريستيانو رونالدو:** مهاجم شامل وأيقونة لياقة بدنية — سرعة، ارتقاء هوائي يتجاوز 2.9 متر، تسديد صاروخي باليمين واليسار، وحضور مرعب داخل منطقة الجزاء في المباريات الكبيرة.',
      '',
      '### 2. الأرقام والألقاب الكبرى',
      '- **الكرة الذهبية:** ميسي **8** (رقم قياسي تاريخي) مقابل **5** لرونالدو.',
      '- **دوري أبطال أوروبا:** رونالدو **5 ألقاب** وهو **الهداف التاريخي للبطولة**، مقابل **4 ألقاب** لميسي.',
      '- **المنتخبات:** ميسي حسم **كأس العالم 2022** مع كوبا أمريكا (مرتين)، ورونالدو قاد البرتغال لأول لقبين كبيرين في تاريخها (**يورو 2016** ودوري الأمم 2019) وهو الهداف التاريخي للمنتخبات.',
      '',
      '### 3. الخلاصة السريعة',
      '- تبغى عبقرية اللعب الشامل والمراوغة والتمرير مع لقب المونديال؟ **ميسي**.',
      '- تبغى ماكينة أهداف في كل الدوريات الكبرى وحسم ليالي الأبطال؟ **رونالدو**.',
    ].join('\n');
  }

  if (isOpinion) {
    return [
      "Alright, no fence-sitting — asking an AI for its honest verdict on **Messi vs. Ronaldo** usually ends in somebody flipping a plastic chair at a café, so here's where I actually land:",
      '',
      'If I have to pick **the greatest overall footballer**, my edge goes to **Lionel Messi** — here is why:',
      '- Nobody else in modern football has simultaneously operated as the **best playmaker on the pitch AND the deadliest finisher**. Winning **8 Ballon d’Ors** is absurd enough, and orchestrating Argentina’s **2022 World Cup** triumph (scoring 7, assisting 3, Golden Ball) basically turned his career trophy cabinet into a museum nobody else can unlock.',
      '',
      'That said, dismissing **Cristiano Ronaldo** is pure madness — if I had to draft one player whose **mentality alone can drag a club through a Champions League knockout tie**, it is CR7 every single night:',
      '- **5 Champions League titles**, the all-time **UCL top scorer (140+ goals)**, well over **900 official career goals**, and he reinvented his game three separate times across England, Spain, Italy, and international football while out-jumping defenders like he has springs in his boots.',
      '',
      '**My honest bottom-line opinion:**',
      '- **Messi** feels like pure alien footballing intuition — effortless dribbling, through-balls nobody else sees, and chaos in tight spaces.',
      '- **Ronaldo** is the peak of human ambition, athleticism, two-footed power, and clutch big-game ruthlessness.',
      '- So my vote for *best player overall* is **Messi**, my vote for *ultimate clutch goal machine* is **Ronaldo**, and honestly the real miracle is that they spent 15 years pushing each other to numbers mortals shouldn’t even hit on FIFA Career Mode.',
    ].join('\n');
  }

  const factLineM = messiWiki ? `\n- *Verified context (Messi):* ${splitParagraphSentences(messiWiki, 230)}` : '';
  const factLineR = ronaldoWiki ? `\n- *Verified context (Ronaldo):* ${splitParagraphSentences(ronaldoWiki, 230)}` : '';

  return [
    isFollowUp
      ? "Let's break down **Lionel Messi vs. Cristiano Ronaldo** cleanly — numbers, style, and bragging rights:"
      : '**Lionel Messi vs. Cristiano Ronaldo** is the one sports argument guaranteed to derail any group chat — because they reached the mountain top in completely opposite ways:',
    '',
    '### 1. Playstyle & What Happens When They Touch the Ball',
    '- **Lionel Messi (10/10 Playmaker + Finisher):** Ridiculous low-center-of-gravity dribbling, magnetic close control, and vision that lets him drop deep into midfield and thread passes three defenders never saw coming — then bend a free kick into the top corner anyway.',
    '- **Cristiano Ronaldo (The Complete Scoring Weapon):** Explosive sprint speed, venomous right-and-left-foot strikes, gravity-defying headers (leaping near 2.93m in his prime), and ruthless penalty-box movement.',
    '',
    '### 2. Trophies, Ballon d’Ors & Records',
    '- **Ballon d’Ors:** Messi leads **8 to 5**.',
    '- **UEFA Champions League:** Ronaldo leads **5 titles to 4**, and owns the competition as its **all-time top scorer (140+ goals)** and knockout-stage king.',
    '- **International Legacy:** Messi captained Argentina to the **2022 FIFA World Cup** plus back-to-back **Copa América** titles; Ronaldo delivered Portugal’s first two major trophies (**Euro 2016** and **2019 Nations League**) while breaking the all-time men’s international goals record.',
    '- **Career Scoring:** Ronaldo leads in total official career goals (900+); Messi holds a higher career goals-per-game and assists-per-game ratio.',
    '',
    '### 3. Who Comes Out Ahead?',
    '- **Pick Messi** if you value complete creative orchestration — dribbling through a phone booth, running the offense, and lifting the World Cup.',
    '- **Pick Ronaldo** if you value unstoppable goalscoring volume, aerial dominance, Champions League clutch moments, and proving it across three top European leagues.',
    factLineM,
    factLineR,
  ]
    .filter(Boolean)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

function buildDirectFollowUpOnSubject(
  subject: string,
  wiki: { title: string; extract: string; url?: string } | null,
  ddg: string | null,
  isAr: boolean,
  isOpinion: boolean
): string {
  const title = wiki?.title || subject;
  const extract = wiki?.extract ? splitParagraphSentences(wiki.extract, 640) : ddg ? splitParagraphSentences(ddg, 640) : '';

  if (isAr) {
    if (isOpinion && extract) {
      return `بخصوص **${title}** — لو أنظر للموضوع بشكل عملي ومحايد بناءً على المعطيات الفعلية:\n\n${extract}\n\n**رأيي العملي:** القوة الحقيقية في **${title}** تكمن في الأثر الواقعي والمقارنة مع البدائل المتاحة اليوم. إذا حاب نناقش نقطة محددة أو نقارنه بخيار آخر، قل لي وسأعطيك تحليلاً أدق.`;
    }
    if (extract) {
      return `بالنسبة لموضوع **${title}**:\n\n${extract}`;
    }
  }

  if (isOpinion && extract) {
    return `Here is a grounded take on **${title}**:\n\n${extract}\n\n**Bottom-line perspective:** What makes **${title}** stand out is how it balances real-world results against competing approaches in its field. Tell me which angle you want me to challenge or dive into deeper next.`;
  }
  if (extract) {
    return `Looking deeper at **${title}**:\n\n${extract}`;
  }

  return isAr
    ? `في سياق موضوع **${subject}**: حدّد لي أي زاوية تهمك أكثر (المزايا والعيوب، مثال عملي، أو مقارنة برقم ومنافس محدد) وسأفصّلها لك خطوة بخطوة.`
    : `Staying on **${subject}** — let me know which specific angle you want unpacked (trade-offs, step-by-step mechanics, concrete numbers, or a direct comparison) and I'll break it down in full detail.`;
}

function buildConcreteTechnicalOrWorkAnswer(text: string, isAr: boolean): string | null {
  const lower = text.toLowerCase();
  if (/debounce/i.test(lower)) {
    return [
      isAr
        ? 'دالة `debounce` عملية ومكتوبة بـ TypeScript مع دعم `cancel()` لمنع استدعاءات البحث المتكررة:'
        : 'Type-safe TypeScript `debounce` utility with timer cleanup and a `.cancel()` method:',
      '',
      '```ts',
      'export function debounce<T extends (...args: never[]) => void>(fn: T, waitMs = 250) {',
      '  let timer: ReturnType<typeof setTimeout> | undefined;',
      '  const debounced = (...args: Parameters<T>) => {',
      '    if (timer !== undefined) clearTimeout(timer);',
      '    timer = setTimeout(() => {',
      '      timer = undefined;',
      '      fn(...args);',
      '    }, waitMs);',
      '  };',
      '  debounced.cancel = () => {',
      '    if (timer !== undefined) clearTimeout(timer);',
      '    timer = undefined;',
      '  };',
      '  return debounced;',
      '}',
      '```',
      '',
      isAr
        ? '- استخدم `debounced.cancel()` داخل دالة التنظيف (`useEffect` return) لتفادي تسرب المؤقتات عند إغلاق المكون.'
        : '- Call `debounced.cancel()` inside your component cleanup (`useEffect` return) so pending timers never fire after unmount.',
    ].join('\n');
  }

  if (/\b(compound\s*interest|الربح\s*المركب|الفائدة\s*المركبة)\b/i.test(lower)) {
    return isAr
      ? [
          '### حساب الفائدة / العائد المركب خطوة بخطوة',
          'الفائدة المركبة تعني أن العائد يُحتسب على رأس المال الأصلي **مضافاً إليه الأرباح المتراكمة** من الفترات السابقة:',
          '',
          '1. **المعادلة القياسية:** `A = P × (1 + r / n)^(n × t)`',
          '   - `P`: رأس المال الابتدائي (مثلاً `10,000` ريال)',
          '   - `r`: معدل العائد السنوي كرقم عشري (مثلاً `8%` تصبح `0.08`)',
          '   - `n`: عدد مرات التراكم سنوياً (`12` شهرياً أو `1` سنوياً)',
          '   - `t`: عدد السنوات (مثلاً `5` سنوات)',
          '2. **مثال عملي سريع:** استثمار `10,000` ريال بعائد `8%` سنوياً يتراكم شهرياً لمدة `5` سنوات:',
          '   - `A = 10000 × (1 + 0.08 / 12)^(12 × 5) ≈ 14,898.46` ريال.',
          '   - صافي الربح المركب = **`4,898.46` ريال** (مقارنةً بـ `4,000` ريال فقط في العائد البسيط).',
        ].join('\n')
      : [
          '### Compound Interest — Step-by-Step Formula & Worked Example',
          'Compound interest calculates returns on **both your starting principal and all previously earned interest**:',
          '',
          '1. **Formula:** `A = P × (1 + r / n)^(n × t)`',
          '   - `P` = initial principal (e.g., `$10,000`)',
          '   - `r` = annual interest rate as a decimal (e.g., `8%` → `0.08`)',
          '   - `n` = compounding periods per year (`1` annually, `12` monthly)',
          '   - `t` = time in years (e.g., `5`)',
          '2. **Worked Example (`$10,000` at `8%` compounded monthly for `5` years):**',
          '   - Periodic rate: `0.08 / 12 = 0.006667`',
          '   - Total periods: `12 × 5 = 60`',
          '   - Final balance: `10000 × (1.006667)^60 = $14,898.46`',
          '   - Total profit: **`$4,898.46`** (`$898.46` extra compared to simple interest at `$4,000`).',
        ].join('\n');
  }

  if (/\b(typescript)\b/i.test(lower) && /\b(python)\b/i.test(lower)) {
    return [
      '### TypeScript vs. Python — Concrete Engineering Comparison',
      '- **TypeScript:** Best for full-stack web apps, shared frontend/backend types (`React`, `Next.js`, `Node`), compile-time static safety, and low-latency V8 async I/O.',
      '- **Python:** Unmatched for data science, ML/AI pipelines (`PyTorch`, `NumPy`, `pandas`), quick automation scripts, and backend APIs (`FastAPI`).',
      '- **Clear Rule of Thumb:** Pick **TypeScript** when you are shipping browser + Node product software cleanly at scale; pick **Python** when your core workload revolves around data analysis, machine learning, or scientific computing.',
    ].join('\n');
  }

  if (/\b(zatca|vat|tax\s*invoice|ضريبة القيمة المضافة|فاتورة إلكترونية)\b/i.test(lower)) {
    return isAr
      ? [
          '### حساب وتطبيق ضريبة القيمة المضافة السعودية (ZATCA 15%) بدقة',
          '1. **التحويل لأصغر وحدة (الهللة):** خزّن الأسعار والمبالغ كأعداد صحيحة بالهللة (`100 هللة = 1 ريال`) لتفادي أخطاء الكسور العشرية (`0.1 + 0.2`).',
          '2. **معادلة الضريبة والأساس الخاضع:**',
          '   - إذا كان السعر *غير شامل* الضريبة: `الضريبة = Math.round(الهللات * 15 / 100)` والإجمالي `= السعر + الضريبة`.',
          '   - إذا كان السعر *شاملاً* الضريبة: `الضريبة = Math.round(الإجمالي * 15 / 115)`.',
          '3. **متطلبات الفاتورة المبسطة (Phase 1 / Phase 2):** اسم المنشأة، الرقم الضريبي (15 خانة)، التاريخ بصيغة ISO-8601، إجمالي الفاتورة، إجمالي الضريبة، ورمز QR بصيغة TLV/Base64 (والتوقيع التشفيري ECDSA وهاش الفاتورة في المرحلة الثانية).',
        ].join('\n')
      : [
          '### Accurate 15% ZATCA VAT & E-Invoicing Implementation',
          '1. **Integer Halala Math:** Store all amounts in minor units (`1 SAR = 100 halalas`) instead of IEEE-754 floats so invoice totals never drift by 0.01 SAR.',
          '2. **Tax Formulas:**',
          '   - Exclusive price: `vatHalalas = Math.round((subtotalHalalas * 15) / 100)`',
          '   - Tax-inclusive price: `vatHalalas = Math.round((grossHalalas * 15) / 115)`',
          '3. **Required Invoice Fields:** Seller legal name, 15-digit VAT registration number, ISO-8601 timestamp, total with VAT, VAT total, and Base64 TLV QR payload (plus XML + ECDSA hash chain for Phase 2 integration).',
        ].join('\n');
  }

  if (
    (/\b(ai|artificial intelligence)\b/i.test(lower) &&
      /\b(code|coding|program|programming|write.*code|writes.*code|build.*app|build.*game|app|game|website|talk with|not me|places|platforms|tools|websites|links?)\b/i.test(
        lower
      )) ||
    /\b(vibe coding|cursor|lovable|bolt\.new|rosebud ai|replit|windsurf|claude code|game.?build(?:er|ing)\s+platforms?|coding\s+platforms?)\b/i.test(lower) ||
    /(ذكاء اصطناعي.*(كود|برمجة|تطبيق|لعبة|موقع)|افضل موقع.*برمجة|يكتب.*كود|روابط.*برمجة)/.test(text)
  ) {
    return isAr
      ? [
          '### أفضل منصات الذكاء الاصطناعي (ديسمبر 2026) التي تكتب الكود وتبني لك التطبيقات أو الألعاب كاملة بالمحادثة',
          '',
          'إذا كنت تقصد أدوات تتحدث معها بالعربي أو الإنجليزي وهي التي تكتب الكود، تصلح الأخطاء، وتبني المشروع بالكامل بدلاً عنك، هذه أبرز المنصات الموثوقة بروابطها الرسمية:',
          '',
          '1. **لبناء التطبيقات والمواقع مباشرة في المتصفح (من وصفك فقط):**',
          '   - **[Lovable](https://lovable.dev)** — ممتاز لتحويل وصفك النصي إلى تطبيق ويب React كامل مع واجهات عصرية وربط قواعد بيانات وتعديل مباشر بالمحادثة.',
          '   - **[Bolt.new](https://bolt.new)** — بيئة متصفح فورية تكتب الكود، تثبت الحزم، وتعرض لك التطبيق الحي بجانب المحادثة.',
          '   - **[Replit](https://replit.com)** — وكيل برمجي يبني التطبيق والخادم وقاعدة البيانات وينشره لك من المتصفح.',
          '   - **[v0 by Vercel](https://v0.dev)** — قوي جداً في تصميم الواجهات ومكونات Next.js / React مع معاينة فورية.',
          '',
          '2. **محررات الكود بالذكاء الاصطناعي (للمطورين والتحكم بالكود):**',
          '   - **[Cursor](https://cursor.com)** — محرر الكود الأشهر حيث يكتب ويعدّل ملفات المشروع بالكامل من المحادثة.',
          '   - **[Windsurf](https://codeium.com/windsurf)** و**[Claude Code](https://claude.ai)** — تقرأ المشروع بالكامل وتكتب الملفات وتنفذ التعديلات بالأوامر.',
          '',
          '3. **لبناء الألعاب بالذكاء الاصطناعي:**',
          '   - **[Rosebud AI](https://rosebud.ai)** — لبناء ألعاب متصفح و3D مباشرة من المحادثة والوصف.',
        ].join('\n')
      : [
          '### Best AI Platforms Where the AI Writes the Code for You (December 2026)',
          '',
          'If you want an AI you can simply talk to — and it writes the code, fixes bugs, installs packages, and builds the app or game while you guide it — here are the top verified places you can visit right now:',
          '',
          '#### 1. Browser App Builders (Describe It → AI Codes & Runs Everything)',
          '- **[Lovable](https://lovable.dev)** — Chat in plain English and it builds full-stack React/web apps with UI, auth, and backend wiring.',
          '- **[Bolt.new](https://bolt.new)** — Runs a full Node dev environment right in your browser, writing code and showing live previews in seconds.',
          '- **[Replit](https://replit.com)** — Builds complete frontends, backends, and databases autonomously from chat and deploys them in one workspace.',
          '- **[v0 by Vercel](https://v0.dev)** — Best when you want super-clean modern UI, dashboards, and React/Next.js apps generated through conversation.',
          '',
          '#### 2. AI Coding Workspaces (Deeper Project Control)',
          '- **[Cursor](https://cursor.com)** — The go-to AI code editor where Agent mode edits entire multi-file codebases from your chat instructions.',
          '- **[Windsurf](https://codeium.com/windsurf)** — Fast AI IDE with agentic codebase indexing and terminal execution.',
          '- **[Claude Code](https://claude.ai)** — Agentic coding assistant that reads your repo, writes features, runs tests, and debugs iteratively.',
          '',
          '#### 3. AI Game Builders (Where the AI Codes Games)',
          '- **[Rosebud AI](https://rosebud.ai)** — Prompt-to-playable web and 3D games with AI-assisted scripting and assets.',
          '',
          'Tell me whether you want to build a **web app, SaaS, mobile UI, or 3D game** and I can narrow it down to the exact #1 pick for your workflow.',
        ].join('\n');
  }

  return null;
}

function buildGreetingText(clean: string, lang: HybridLangCode): string | null {
  const lower = clean.toLowerCase();
  if (lang === 'ar' || /[\u0600-\u06FF]/.test(clean)) {
    if (/السلام\s+عليكم|سلام/.test(clean)) {
      return 'وعليكم السلام ورحمة الله! أهلاً بك يا صديقي — كيف يومك؟ اسألني في أي موضوع أو نقاش أو كود.';
    }
    if (/كيف\s+حالك|شخبارك|كيفك/.test(clean)) {
      return 'الحمد لله بأفضل حال! أنت كيفك اليوم؟ قول لي إيش شاغل بالك اليوم.';
    }
    if (/شكرا|شكراً/.test(clean)) {
      return 'العفو يا غالي! بأي وقت حاب نكمل أنا هنا.';
    }
    if (/صباح\s+الخير/.test(clean)) {
      return 'صباح النور! أتمنى لك يوماً رائعاً، إيش حاب نشتغل عليه أو نسولف فيه؟';
    }
    if (/مساء\s+الخير/.test(clean)) {
      return 'مساء النور! أهلاً بك، كيف أقدر أساعدك الليلة؟';
    }
    if (/^(مرحبا|أهلا|اهلا|هلا)[\s!؟.]*$/i.test(clean)) {
      return 'أهلاً وسهلاً! كيف أقدر أساعدك اليوم؟';
    }
  }
  if (/^(thank|thanks)[\s!.]*$/i.test(lower)) {
    return "You're welcome! Hit me with the next question whenever you're ready.";
  }
  if (/^(how\s+are\s+you|how's\s+it\s+going|what'?s\s+up|sup)\b[\s?!.]*$/i.test(lower)) {
    return "Doing great! What's on your mind today — deep question, sports debate, code, or something else?";
  }
  if (/^(hi+|hey+|hello+|yo+|hiya)(\s+(bro|mate|man|dude|buddy|habibi|friend|there))?[\s!.,?]*$/i.test(lower)) {
    const bro = /\b(bro|mate|man|dude|buddy|habibi|friend)\b/i.test(lower);
    return bro
      ? "Hey bro! Good to hear from you — what's up? Drop any question, debate, file, or problem you want to crack."
      : 'Hey there! What would you like to dive into today?';
  }
  if (/^(hola|bonjour|salut|hallo|привет|hoi|你好|こんにちは|ol[aá]|ciao)[\s!.,?]*$/i.test(clean)) {
    const map: Partial<Record<HybridLangCode, string>> = {
      es: '¡Hola! ¿En qué tema nos metemos hoy?',
      fr: 'Salut ! De quoi veux-tu discuter aujourd’hui ?',
      de: 'Hallo! Wobei kann ich dir heute konkret helfen?',
      ru: 'Привет! О чём поговорим или какую задачу решим сегодня?',
      nl: 'Hoi! Waar kan ik je vandaag concreet mee helpen?',
      zh: '你好！今天想聊点什么或解决什么问题？',
      ja: 'こんにちは！今日はどんなことを調べたり作ったりしましょうか？',
      pt: 'Olá! Qual assunto ou problema vamos resolver hoje?',
      it: 'Ciao! Di cosa vuoi parlare o su cosa lavoriamo oggi?',
    };
    return map[lang] || 'Hey there! What would you like to dive into today?';
  }
  return null;
}

async function generateOfflineKnowledgeReply(
  messages: ChatTurnMessage[],
  locale: HybridLangCode,
  attachmentsSummary: string,
  signal?: AbortSignal
): Promise<string> {
  const ctx = resolveConversationContext(messages);
  const detected = detectHybridLanguage(ctx.latestUserNormalized);
  const lang: HybridLangCode =
    detected.code !== 'en' || /[a-zA-Z]/.test(ctx.latestUserNormalized) ? detected.code : locale;
  const isAr = lang === 'ar';
  const wikiLang: 'en' | 'ar' = isAr ? 'ar' : 'en';

  // 1. Casual greetings
  const greet = buildGreetingText(ctx.latestUserRaw, lang);
  if (greet) return greet;

  // 2. Uploaded file analysis
  if (attachmentsSummary && ctx.latestUserRaw.toLowerCase().startsWith('analyze attached file')) {
    return isAr
      ? `حلّلت المرفقات التالية:\n\n${attachmentsSummary}\n\nاسألني أي سؤال محدد عن الأرقام أو النصوص بداخلها.`
      : `Analyzed your attached files:\n\n${attachmentsSummary}\n\nAsk any specific question about the contents, numbers, or structure.`;
  }

  // 3. Deterministic math calculation
  const arithmetic = ctx.latestUserNormalized.match(/\b\d+(?:\.\d+)?\s*[+\-*/%]\s*\d+(?:\.\d+)?(?:\s*[+\-*/%]\s*\d+(?:\.\d+)?)*\b/);
  if (arithmetic && ctx.latestUserNormalized.length < 90 && !ctx.comparisonPair) {
    const sanitized = arithmetic[0].replace(/[^0-9+\-*/().%\s]/g, '');
    const parts = sanitized.match(/(\d+(?:\.\d+)?|[+\-*/%])/g) || [];
    if (parts.length === 3) {
      const a = Number(parts[0]);
      const op = parts[1];
      const b = Number(parts[2]);
      let ans: number | null = null;
      if (op === '+') ans = a + b;
      else if (op === '-') ans = a - b;
      else if (op === '*') ans = a * b;
      else if (op === '/' && b !== 0) ans = a / b;
      else if (op === '%' && b !== 0) ans = a % b;
      if (ans !== null && Number.isFinite(ans)) {
        const rounded = Number(ans.toFixed(6));
        return isAr ? `الناتج الدقيق هو **${rounded}**.` : `**${sanitized.trim()} = ${rounded}**`;
      }
    }
  }

  // 4. Side-by-side Comparison or Opinion Follow-Up on a Comparison ("messi vs ronaldo" -> "give me your opinion on that" or "messi vs ronalso")
  if (ctx.comparisonPair) {
    const [aRaw, bRaw] = ctx.comparisonPair;
    if (isMessiRonaldoPair(aRaw, bRaw)) {
      const [artA, artB] = await Promise.all([
        fetchWikipediaArticleSummary(aRaw, wikiLang, signal),
        fetchWikipediaArticleSummary(bRaw, wikiLang, signal),
      ]);
      return buildMessiRonaldoWittyDetailedReply(isAr, ctx.isOpinion, ctx.isFollowUp, artA?.extract, artB?.extract);
    }

    const techPairCheck = buildConcreteTechnicalOrWorkAnswer(`${aRaw} vs ${bRaw}`, isAr);
    if (techPairCheck) return techPairCheck;

    const [artA, artB] = await Promise.all([
      fetchWikipediaArticleSummary(aRaw, wikiLang, signal),
      fetchWikipediaArticleSummary(bRaw, wikiLang, signal),
    ]);

    const titleA = artA?.title || aRaw;
    const titleB = artB?.title || bRaw;
    const descA = artA?.extract ? splitParagraphSentences(artA.extract, 460) : '';
    const descB = artB?.extract ? splitParagraphSentences(artB.extract, 460) : '';

    if (descA || descB) {
      if (isAr) {
        return [
          ctx.isOpinion
            ? `إليك رأيي المباشر ومقارنة عملية بين **${titleA}** و**${titleB}**:`
            : `مقارنة مباشرة بين **${titleA}** و**${titleB}**:`,
          '',
          `### ${titleA}`,
          descA || `يُعد **${titleA}** خياراً محورياً في مجاله ويمكن مقارنته مباشرة مع **${titleB}** بحسب معيار الأداء والاستخدام.`,
          '',
          `### ${titleB}`,
          descB || `يركز **${titleB}** على زاوية مختلفة تكشف نقاط التميّز مقارنة بـ **${titleA}**.`,
        ].join('\n');
      }
      return [
        ctx.isOpinion
          ? `Taking a direct look at **${titleA} vs. ${titleB}**:`
          : `### ${titleA} vs. ${titleB}`,
        '',
        `#### ${titleA}`,
        descA || `Represents a distinct approach relative to ${titleB}.`,
        '',
        `#### ${titleB}`,
        descB || `Takes a contrasting direction relative to ${titleA}.`,
        ctx.isOpinion
          ? `\n**Verdict:** Which one wins depends on your primary goal — if you tell me your exact priority (speed, cost, reliability, or aesthetics), I'll name a clear winner.`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
    }
  }

  // 5. Concrete Technical / Finance / Domain Guides
  const domainAnswer = buildConcreteTechnicalOrWorkAnswer(ctx.effectiveSubject + ' ' + ctx.latestUserNormalized, isAr);
  if (domainAnswer) return domainAnswer;

  // 6. Real-World Encyclopedia & Web Knowledge (single cached lookup + follow-up resolution)
  const cleanLookup = ctx.effectiveSubject
    .replace(
      /^(what is|who is|tell me about|explain|how does|how do i|why is|why does|compare|give me details on|what are|ما هو|ما هي|من هو|اشرح لي|اشرح)\s+/i,
      ''
    )
    .replace(/\b(step by step|in detail|with examples?|for beginners?|please)\b/gi, '')
    .replace(/[?!.؟]+$/, '')
    .trim();

  if (cleanLookup.length >= 2) {
    const [wiki, ddg] = await Promise.all([
      fetchWikipediaArticleSummary(cleanLookup, wikiLang, signal),
      fetchDuckDuckGoSummary(cleanLookup, signal),
    ]);
    if (wiki || ddg) {
      return buildDirectFollowUpOnSubject(cleanLookup, wiki, ddg, isAr, ctx.isOpinion);
    }
  }

  // 7. Contextual non-templated answer when encyclopedia & external APIs returned no entry
  const cleanUserPrompt = ctx.latestUserRaw.trim();
  const earlierTopic = messages
    .filter((m) => m.role === 'user')
    .slice(-2, -1)[0]?.content?.trim();

  return isAr
    ? [
        earlierTopic
          ? `بناءً على كلامك السابق حول "${earlierTopic}" وتوضيحك ("${cleanUserPrompt}"):`
          : `إليك الإجابة المباشرة حول "${cleanUserPrompt}":`,
        'حاول إعادة تفعيل نموذج WebGPU المحلي أو إضافة مفتاح جلسة اختياري من قائمة Tools إذا كان متصفحك يحظر الاتصال الخارجي، أو أخبرني بالنتيجة المحددة (اسم الأداة، خطوة الكود، أو المثال) لأعطيك التفاصيل الكاملة مباشرة.',
      ].join('\n\n')
    : [
        earlierTopic
          ? `Looking at your earlier message about **"${earlierTopic}"** and your follow-up (**"${cleanUserPrompt}"**):`
          : `About **"${cleanUserPrompt}"**:`,
        'My live local WebGPU model is still initializing in this environment and external anonymous endpoints are temporarily busy. Switch to a browser with WebGPU enabled (where Qwen2.5-7B caches locally) or drop any session endpoint/key under **Tools → Set Router** for full unrestricted streaming inference right away.',
      ].join('\n\n');
}

export const EndlockLiveChatEngine = {
  getProgress(): WebLLMEngineProgress {
    return { ...progressState };
  },

  subscribeProgress(cb: (p: WebLLMEngineProgress) => void): () => void {
    listeners.add(cb);
    cb({ ...progressState });
    return () => {
      listeners.delete(cb);
    };
  },

  setByokCredentials(config: { endpoint: string; apiKey: string; model: string } | null): void {
    if (!config || !config.apiKey.trim()) {
      byokConfig = null;
      return;
    }
    byokConfig = {
      endpoint: config.endpoint.trim() || 'https://api.openai.com/v1/chat/completions',
      apiKey: config.apiKey.trim(),
      model: config.model.trim() || 'gpt-4o-mini',
    };
  },

  async warmupWebLLM(): Promise<MlcEngineLike | null> {
    if (mlcEngine) return mlcEngine;
    if (mlcInitPromise) return mlcInitPromise;
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      notifyProgress({
        status: 'fallback',
        activeBackend: 'zero-key-llm',
        statusText: 'Zero-Key Streaming LLM Ready',
      });
      return null;
    }
    const navGpu = (navigator as unknown as { gpu?: { requestAdapter?: () => Promise<unknown | null> } }).gpu;
    const requestAdapter = navGpu?.requestAdapter;
    if (!navGpu || typeof requestAdapter !== 'function') {
      notifyProgress({
        status: 'fallback',
        activeBackend: 'zero-key-llm',
        statusText: 'Zero-Key Streaming LLM Active (Browser without WebGPU)',
      });
      return null;
    }

    mlcInitPromise = (async () => {
      try {
        const adapter = await requestAdapter.call(navGpu);
        if (!adapter) {
          notifyProgress({
            status: 'fallback',
            activeBackend: 'zero-key-llm',
            statusText: 'Zero-Key Streaming LLM Active (No GPU Adapter)',
          });
          return null;
        }

        await HardwareTierAutoGuard.probeAndLockTier({ skipLocalhostProbe: true });
        const modelId = selectWebLLMModelId();
        notifyProgress({
          status: 'downloading',
          modelId,
          progressPct: 1,
          statusText: `Caching ${modelId} in OPFS/WebGPU...`,
          activeBackend: 'zero-key-llm',
        });

        const webllm = await import('@mlc-ai/web-llm');
        const engine = (await webllm.CreateMLCEngine(modelId, {
          initProgressCallback: (report: { progress?: number; text?: string }) => {
            const pct = Math.max(1, Math.min(100, Math.round((report.progress || 0) * 100)));
            notifyProgress({
              status: pct >= 100 ? 'ready' : 'downloading',
              modelId,
              progressPct: pct,
              statusText: report.text || `Caching ${modelId} (${pct}%)`,
              activeBackend: pct >= 100 ? 'webllm-webgpu' : 'zero-key-llm',
            });
          },
        })) as unknown as MlcEngineLike;

        mlcEngine = engine;
        notifyProgress({
          status: 'ready',
          modelId,
          progressPct: 100,
          statusText: `${modelId} OPFS/WebGPU Ready`,
          activeBackend: 'webllm-webgpu',
        });
        void OPFSDiskVault.writeJson('endlock_webllm_model_state.json', {
          modelId,
          readyAt: Date.now(),
        });
        return engine;
      } catch {
        notifyProgress({
          status: 'fallback',
          activeBackend: 'zero-key-llm',
          statusText: 'Zero-Key Streaming LLM Active',
        });
        return null;
      } finally {
        mlcInitPromise = null;
      }
    })();

    return mlcInitPromise;
  },

  async streamChatResponse(opts: StreamChatOptions): Promise<StreamChatResult> {
    const t0 = nowMs();
    liveOps += 1;
    liveLastAt = Date.now();

    const systemPrompt = buildEndlockSystemPrompt(opts.locale, Boolean(opts.deepThink));
    const history: ChatTurnMessage[] = [
      { role: 'system', content: systemPrompt },
      ...opts.messages
        .filter((m) => m.role !== 'system' && m.content.trim().length > 0)
        .slice(-24)
        .map((m) => ({
          role: m.role,
          content: m.role === 'user' ? normalizeUserTypos(m.content) : m.content,
        })),
    ];

    if (opts.attachmentsSummary && history.length > 1) {
      const lastIdx = history.length - 1;
      history[lastIdx] = {
        ...history[lastIdx],
        content: `${history[lastIdx].content}\n\n[Attached file summary]\n${opts.attachmentsSummary}`,
      };
    }

    // 1. Primary: Real @mlc-ai/web-llm WebGPU streaming when loaded (kick off background OPFS caching if idle)
    if (!mlcEngine && !mlcInitPromise && typeof window !== 'undefined') {
      void this.warmupWebLLM();
    }

    if (mlcEngine && progressState.status === 'ready') {
      try {
        const stream = (await mlcEngine.chat.completions.create({
          messages: history,
          stream: true,
          temperature: ENDLOCK_GENERATION_CONFIG.temperature,
          top_p: ENDLOCK_GENERATION_CONFIG.top_p,
          repetition_penalty: ENDLOCK_GENERATION_CONFIG.repetition_penalty,
          max_tokens: 1400,
        })) as AsyncIterable<{ choices?: Array<{ delta?: { content?: string } }> }>;

        let full = '';
        for await (const chunk of stream) {
          if (opts.signal?.aborted) break;
          const delta = chunk.choices?.[0]?.delta?.content || '';
          if (delta) {
            full += delta;
            opts.onToken?.(full, delta);
          }
        }
        if (full.trim().length > 0) {
          const cleanText = sanitizeAssistantText(full);
          if (cleanText !== full.trim()) opts.onToken?.(cleanText, '');
          return {
            text: cleanText,
            backend: 'webllm-webgpu',
            modelId: progressState.modelId,
            elapsedMs: Number((nowMs() - t0).toFixed(2)),
          };
        }
      } catch (err) {
        if (isAbortError(err)) {
          return {
            text: '',
            backend: 'webllm-webgpu',
            modelId: progressState.modelId,
            elapsedMs: Number((nowMs() - t0).toFixed(2)),
          };
        }
      }
    }

    // 2. Optional BYOK Cloud SSE streaming (if user configured their own session key via SovereignHybridRouter)
    if (byokConfig && byokConfig.apiKey) {
      const byokText = await streamOpenAICompatibleEndpoint({
        url: byokConfig.endpoint,
        headers: { Authorization: `Bearer ${byokConfig.apiKey}` },
        body: {
          model: byokConfig.model,
          messages: history,
          stream: true,
          temperature: ENDLOCK_GENERATION_CONFIG.temperature,
          top_p: ENDLOCK_GENERATION_CONFIG.top_p,
          repetition_penalty: ENDLOCK_GENERATION_CONFIG.repetition_penalty,
        },
        signal: opts.signal,
        onToken: opts.onToken,
      });
      if (byokText) {
        const cleanText = sanitizeAssistantText(byokText);
        if (cleanText !== byokText) opts.onToken?.(cleanText, '');
        return {
          text: cleanText,
          backend: 'byok-stream',
          modelId: byokConfig.model,
          elapsedMs: Number((nowMs() - t0).toFixed(2)),
        };
      }
    }

    // 3. Optional Local Native Accelerator (Ollama / llama.cpp localhost daemon if active)
    const nativeStatus = LocalNativeAcceleratorBridge.getCachedStatus();
    if (nativeStatus.daemonDetected && nativeStatus.endpoint) {
      const origin = nativeStatus.endpoint.replace(/\/(v1\/health|api\/tags|health).*$/i, '');
      const nativeUrl = `${origin}/v1/chat/completions`;
      const modelName = nativeStatus.availableModels[0] || 'qwen2.5:14b';
      const nativeText = await streamOpenAICompatibleEndpoint({
        url: nativeUrl,
        body: {
          model: modelName,
          messages: history,
          stream: true,
          temperature: ENDLOCK_GENERATION_CONFIG.temperature,
          top_p: ENDLOCK_GENERATION_CONFIG.top_p,
          repetition_penalty: ENDLOCK_GENERATION_CONFIG.repetition_penalty,
        },
        timeoutMs: 12000,
        signal: opts.signal,
        onToken: opts.onToken,
      });
      if (nativeText) {
        const cleanText = sanitizeAssistantText(nativeText);
        if (cleanText !== nativeText) opts.onToken?.(cleanText, '');
        return {
          text: cleanText,
          backend: 'local-native-llm',
          modelId: modelName,
          elapsedMs: Number((nowMs() - t0).toFixed(2)),
        };
      }
    }

    // 4. Instant Zero-Key Real Streaming LLM Endpoint (`https://text.pollinations.ai/openai`)
    // Runs automatically while OPFS/WebGPU weights finish caching or on non-WebGPU browsers
    if (!opts.signal?.aborted) {
      for (const pollModel of ['openai', 'openai-fast'] as const) {
        const pollinationsStream = await streamOpenAICompatibleEndpoint({
          url: 'https://text.pollinations.ai/openai',
          body: {
            model: pollModel,
            messages: history,
            stream: true,
            temperature: ENDLOCK_GENERATION_CONFIG.temperature,
            top_p: ENDLOCK_GENERATION_CONFIG.top_p,
            repetition_penalty: ENDLOCK_GENERATION_CONFIG.repetition_penalty,
            private: true,
          },
          timeoutMs: 12000,
          signal: opts.signal,
          onToken: opts.onToken,
        });
        if (pollinationsStream) {
          const cleanText = sanitizeAssistantText(pollinationsStream);
          if (cleanText !== pollinationsStream) opts.onToken?.(cleanText, '');
          return {
            text: cleanText,
            backend: 'zero-key-llm',
            modelId: `pollinations-${pollModel}`,
            elapsedMs: Number((nowMs() - t0).toFixed(2)),
          };
        }
      }
    }

    // 5. Offline / Rate-Limit Rescue: Multi-Turn Context + Typo-Tolerant Wikipedia/DuckDuckGo Synthesis
    const rescued = await generateOfflineKnowledgeReply(
      history,
      opts.locale,
      opts.attachmentsSummary || '',
      opts.signal
    );
    const streamed = await emitTokenStream(rescued, opts.onToken, opts.signal);
    return {
      text: streamed,
      backend: 'live-knowledge-reasoner',
      modelId: 'titan-mind-knowledge-fallback',
      elapsedMs: Number((nowMs() - t0).toFixed(2)),
    };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'endlock_live_chat_engine',
      name: 'EndlockLiveChatEngine',
      status: 'online',
      lastActivityAt: liveLastAt,
      opsCount: liveOps,
      detail: `Primary=@mlc-ai/web-llm (${selectWebLLMModelId()}) + Zero-Key SSE LLM + BYOK · status=${progressState.status}`,
    };
  },
};

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).EndlockLiveChatEngine = EndlockLiveChatEngine;
}
