/**
 * nexusChatHandler.ts — Layer 3: Endlock Nexus Research Worker (/api/chat)
 * Compatible with Cloudflare Pages Functions / Workers AND Node Express dev server.
 *
 * Zero server AI secrets required:
 *   - Uses the caller's OpenRouter PKCE Bearer token (Authorization: Bearer <user_openrouter_key>)
 *     or optional caller-supplied BYOK Groq / Google key for remote streaming.
 *   - Runs a single-call Agentic Research & Verification Loop:
 *       1. Zero-LLM Intent & Query Extractor (pure TypeScript)
 *       2. Deterministic Math, Date, 15% VAT & 2.5% Zakat Verifier
 *       3. Parallel Keyless Web Search (Google News RSS + DuckDuckGo Lite + AR/EN Wikipedia REST API)
 *          + Top 2-3 Live URL Paragraph Reader + 1-Hour Cache (Cloudflare Cache API / Node TTL Map)
 *       4. Grounded SSE Synthesis (`openrouter/free` -> `meta-llama/llama-3.3-70b-instruct:free`
 *          -> `qwen/qwen3-coder:free` -> `google/gemini-2.0-flash-exp:free`) + zero-login smart fallback.
 */

import {
  NEXUS_FREE_MODEL_CASCADE,
  analyzeNexusIntent,
  compressRollingMemory,
  decodeHtmlEntities,
  evaluateDeterministicMath,
  getNexusModeConfig,
  isSafePublicUrl,
  stripHtmlToCleanParagraphs,
  type NexusChatMessage,
  type NexusChatMode,
  type NexusMathFact,
  type NexusWebSource,
} from '../src/services/endlockNexusCore.ts';

export interface NexusWorkerEnv {
  ENDLOCK_DB_URL?: string;
  [key: string]: unknown;
}

interface CacheEntry {
  expiresAt: number;
  value: unknown;
}

const ONE_HOUR_SEC = 3600;
const ONE_HOUR_MS = ONE_HOUR_SEC * 1000;
const MEMORY_CACHE = new Map<string, CacheEntry>();

const NEXUS_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Byok-Provider',
  'Access-Control-Max-Age': '86400',
};

function getCfCache(): Cache | null {
  try {
    const cs = (globalThis as { caches?: { default?: Cache } }).caches;
    return cs?.default ?? null;
  } catch {
    return null;
  }
}

async function readCachedJson<T>(cacheKey: string, origin: string): Promise<T | null> {
  const mem = MEMORY_CACHE.get(cacheKey);
  if (mem && mem.expiresAt > Date.now()) {
    return mem.value as T;
  }
  if (mem) MEMORY_CACHE.delete(cacheKey);

  const cf = getCfCache();
  if (cf) {
    try {
      const req = new Request(`${origin}/__nexus_cache/${encodeURIComponent(cacheKey)}`);
      const hit = await cf.match(req);
      if (hit) {
        const data = (await hit.json()) as T;
        MEMORY_CACHE.set(cacheKey, { value: data, expiresAt: Date.now() + ONE_HOUR_MS });
        return data;
      }
    } catch {
      // ignore cache errors
    }
  }
  return null;
}

async function writeCachedJson(cacheKey: string, origin: string, value: unknown): Promise<void> {
  if (MEMORY_CACHE.size > 300) {
    const oldest = MEMORY_CACHE.keys().next().value;
    if (oldest !== undefined) MEMORY_CACHE.delete(oldest);
  }
  MEMORY_CACHE.set(cacheKey, { value, expiresAt: Date.now() + ONE_HOUR_MS });

  const cf = getCfCache();
  if (cf) {
    try {
      const req = new Request(`${origin}/__nexus_cache/${encodeURIComponent(cacheKey)}`);
      await cf.put(
        req,
        new Response(JSON.stringify(value), {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': `public, max-age=${ONE_HOUR_SEC}`,
          },
        })
      );
    } catch {
      // ignore cache write errors
    }
  }
}

async function fetchWithTimeout(url: string, timeoutMs = 4500, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': 'EndlockNexus/1.0 (https://openrouter.ai)',
        ...(init?.headers || {}),
      },
    });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function searchGoogleNewsRss(query: string, isArabic: boolean): Promise<NexusWebSource[]> {
  try {
    const hl = isArabic ? 'ar' : 'en-US';
    const gl = isArabic ? 'SA' : 'US';
    const ceid = isArabic ? 'SA:ar' : 'US:en';
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
    const res = await fetchWithTimeout(url, 4000);
    if (!res.ok) return [];
    const xml = await res.text();
    const out: NexusWebSource[] = [];
    const itemRe = /<item>([\s\S]*?)<\/item>/gi;
    let m: RegExpExecArray | null;
    while ((m = itemRe.exec(xml)) !== null && out.length < 3) {
      const item = m[1];
      const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
      const linkMatch = item.match(/<link>([\s\S]*?)<\/link>/i);
      const descMatch = item.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i);
      const link = decodeHtmlEntities((linkMatch?.[1] || '').trim());
      if (!link || !isSafePublicUrl(link)) continue;
      const title = decodeHtmlEntities((titleMatch?.[1] || '').trim()).slice(0, 140);
      const snippet = stripHtmlToCleanParagraphs(descMatch?.[1] || '', 260) || title;
      if (title) {
        out.push({ title, url: link, snippet, provider: 'google-news-rss' });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function searchDuckDuckGoLite(query: string): Promise<NexusWebSource[]> {
  try {
    const url = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`;
    const res = await fetchWithTimeout(url, 4000);
    if (!res.ok) return [];
    const html = await res.text();
    const out: NexusWebSource[] = [];
    const linkRe = /<a[^>]+href=["']([^"']+)["'][^>]*class=["'][^"']*result-link[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    while ((m = linkRe.exec(html)) !== null && out.length < 3) {
      let href = decodeHtmlEntities(m[1].trim());
      // Unwrap DuckDuckGo uddg redirect if present
      if (href.includes('uddg=')) {
        try {
          const parsed = new URL(href.startsWith('//') ? `https:${href}` : href);
          const inner = parsed.searchParams.get('uddg');
          if (inner) href = inner;
        } catch {
          // keep original
        }
      }
      if (!isSafePublicUrl(href)) continue;
      const title = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 140);
      if (title) {
        out.push({ title, url: href, snippet: title, provider: 'duckduckgo' });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function searchWikipediaRest(query: string, locale: 'ar' | 'en'): Promise<NexusWebSource[]> {
  try {
    const searchUrl = `https://${locale}.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(query)}&limit=3`;
    const res = await fetchWithTimeout(searchUrl, 4000, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      pages?: Array<{ key?: string; title?: string; description?: string; excerpt?: string }>;
    };
    const pages = Array.isArray(data.pages) ? data.pages : [];
    const out: NexusWebSource[] = [];
    for (const p of pages.slice(0, 2)) {
      if (!p.key || !p.title) continue;
      const pageUrl = `https://${locale}.wikipedia.org/wiki/${encodeURIComponent(p.key)}`;
      let snippet = decodeHtmlEntities(String(p.excerpt || p.description || '')).replace(/<[^>]+>/g, '').trim();
      try {
        const sumRes = await fetchWithTimeout(
          `https://${locale}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(p.key)}`,
          3000,
          { headers: { Accept: 'application/json' } }
        );
        if (sumRes.ok) {
          const sumJson = (await sumRes.json()) as { extract?: string };
          if (sumJson.extract) snippet = sumJson.extract.slice(0, 500);
        }
      } catch {
        // use excerpt
      }
      out.push({
        title: p.title,
        url: pageUrl,
        snippet: snippet || p.title,
        provider: 'wikipedia',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function readLivePageExcerpt(url: string): Promise<string> {
  if (!isSafePublicUrl(url)) return '';
  // Skip Google News opaque redirect wrappers
  if (url.includes('news.google.com/rss/articles/')) return '';
  try {
    const res = await fetchWithTimeout(url, 3200, {
      headers: { Accept: 'text/html,application/xhtml+xml' },
    });
    if (!res.ok) return '';
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) return '';
    const html = (await res.text()).slice(0, 120_000);
    return stripHtmlToCleanParagraphs(html, 750);
  } catch {
    return '';
  }
}

async function runCachedNexusWebResearch(
  queries: string[],
  wikiLocale: 'ar' | 'en',
  origin: string
): Promise<{ sources: NexusWebSource[]; cacheHit: boolean }> {
  if (!queries.length) return { sources: [], cacheHit: false };
  const primary = queries[0];
  const cacheKey = `nexus_search_v1:${wikiLocale}:${primary.toLowerCase().slice(0, 96)}`;
  const cached = await readCachedJson<NexusWebSource[]>(cacheKey, origin);
  if (cached && Array.isArray(cached) && cached.length > 0) {
    return { sources: cached, cacheHit: true };
  }

  const [newsRes, ddgRes, wikiRes] = await Promise.allSettled([
    searchGoogleNewsRss(primary, wikiLocale === 'ar'),
    searchDuckDuckGoLite(primary),
    searchWikipediaRest(primary, wikiLocale),
  ]);

  const combined: NexusWebSource[] = [
    ...(wikiRes.status === 'fulfilled' ? wikiRes.value : []),
    ...(newsRes.status === 'fulfilled' ? newsRes.value : []),
    ...(ddgRes.status === 'fulfilled' ? ddgRes.value : []),
  ];

  // Deduplicate by URL
  const seen = new Set<string>();
  const deduped: NexusWebSource[] = [];
  for (const s of combined) {
    if (seen.has(s.url)) continue;
    seen.add(s.url);
    deduped.push(s);
    if (deduped.length >= 6) break;
  }

  // Enrich top 2-3 non-wikipedia live URLs with stripped HTML paragraphs
  const enrichTargets = deduped.filter((s) => s.provider !== 'wikipedia').slice(0, 2);
  await Promise.allSettled(
    enrichTargets.map(async (src) => {
      const excerpt = await readLivePageExcerpt(src.url);
      if (excerpt.length > src.snippet.length) {
        src.snippet = excerpt;
      }
    })
  );

  if (deduped.length > 0) {
    await writeCachedJson(cacheKey, origin, deduped);
  }
  return { sources: deduped, cacheHit: false };
}

function buildGroundedFallbackAnswer(params: {
  prompt: string;
  mode: NexusChatMode;
  isArabic: boolean;
  sources: NexusWebSource[];
  mathFacts: NexusMathFact[];
  ragContext: string;
  hasKey: boolean;
}): string {
  const { prompt, mode, isArabic, sources, mathFacts, ragContext, hasKey } = params;
  const parts: string[] = [];

  if (mathFacts.length > 0) {
    parts.push(isArabic ? '### الحسابات المؤكدة' : '### Verified Calculations');
    for (const f of mathFacts) {
      parts.push(`- **${f.expression}**: \`${f.result}\` — ${f.explanation}`);
    }
  }

  if (sources.length > 0) {
    parts.push(isArabic ? '### خلاصة المصادر المباشرة' : '### Live Research Summary');
    sources.slice(0, 4).forEach((s, i) => {
      const snippet = s.snippet.replace(/\n+/g, ' ').slice(0, 240);
      parts.push(`- **${s.title}** [${i + 1}]: ${snippet} ([source](${s.url}))`);
    });
  }

  if (ragContext.trim()) {
    parts.push(isArabic ? '### المقاطع المطابقة من ملفاتك (BM25 RAG)' : '### Matched Excerpts From Your Files (BM25 RAG)');
    parts.push(ragContext.slice(0, 900) + (ragContext.length > 900 ? '\n…' : ''));
  }

  if (mode === 'saudi_zatca' && mathFacts.length === 0) {
    parts.push(
      isArabic
        ? '### مرجع سريع للامتثال الضريبي (زاتكا)\n- ضريبة القيمة المضافة القياسية في السعودية هي **15%** (للتحويل من شامل إلى صافي: اقسم على `1.15`).\n- الزكاة السنوية للمنشآت السعودية هي **2.5%** من الوعاء الزكوي.\n- رمز QR للفوترة الإلكترونية (المرحلة الأولى/الثانية) يتضمن 5 حقول بترميز TLV Base64: اسم المورد، الرقم الضريبي، الطابع الزمني، الإجمالي، وقيمة الضريبة.'
        : '### Saudi ZATCA Quick Reference\n- Standard Saudi VAT is **15%** (to extract VAT from a VAT-inclusive price: divide by `1.15`).\n- Annual Zakat reserve is **2.5%** of the zakatable base (`÷ 40`).\n- Phase 1/2 ZATCA QR uses 5 TLV Base64 tags: Seller Name, VAT Number, Timestamp, Invoice Total, and VAT Amount.'
    );
  }

  if (mode === 'coder' && /app|store|dashboard|menu|html|react|موقع|متجر|تطبيق/i.test(prompt)) {
    parts.push(
      isArabic
        ? '### مسودة جاهزة للتنفيذ\nيمكنك الضغط على **Build This in Endlock Studio** بالأسفل لبناء هذا التطبيق مباشرةً في بيئة العرض الحية مع دعم العربية الكامل و15% VAT.'
        : '### Implementation Starter\n```tsx\nexport function StarterApp() {\n  return (\n    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">\n      <h1 className="text-2xl font-bold">Ready to Build</h1>\n      <p className="mt-2 text-slate-600">Click "Build This in Endlock Studio" below to launch this idea live.</p>\n    </main>\n  );\n}\n```'
    );
  }

  if (parts.length === 0) {
    parts.push(
      isArabic
        ? `أهلاً بك في **Endlock Chat** (يعمل بمحرك **Endlock Nexus** المحلي الفوري). سؤالك: "${prompt.slice(0, 140)}".\n\nيمكنك المتابعة فوراً أو الضغط على **Connect OpenRouter (Free AI)** في الشريط العلوي لتفعيل التوليد السحابي المجاني.`
        : `I received your message in **Endlock Chat** (${hasKey ? 'local fallback active because remote free models were temporarily busy' : 'instant guest mode'}): "${prompt.slice(0, 140)}".\n\nFor deeper multi-step AI synthesis, click **Connect OpenRouter (Free AI)** in the top bar—zero API keys needed and 100% free.`
    );
  } else if (!hasKey) {
    parts.push(
      isArabic
        ? '\n> *تلميح:* تعمل الآن بوضع الضيف المجاني (بحث مباشر وحسابات مؤكدة). اربط **OpenRouter (Free AI)** بضغطة واحدة لتفعيل التوليد التفاعلي الكامل.'
        : '\n> *Tip:* Running in instant Guest Mode (live research + exact math verified). Click **Connect OpenRouter (Free AI)** for full streaming LLM synthesis at $0.'
    );
  }

  return parts.join('\n\n');
}

function formatSseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function handleNexusChatRequest(
  request: Request,
  _env?: NexusWorkerEnv
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: NEXUS_CORS_HEADERS });
  }
  if (method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...NEXUS_CORS_HEADERS },
    });
  }

  const reqUrl = new URL(request.url);
  let body: {
    messages?: NexusChatMessage[];
    mode?: NexusChatMode;
    language?: string;
    rollingSummary?: string;
    ragContext?: string;
    ragStatsLabel?: string;
    imageDataUrl?: string;
    enableWebSearch?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...NEXUS_CORS_HEADERS },
    });
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const lastUserMsg = [...rawMessages].reverse().find((m) => m.role === 'user');
  const prompt = String(lastUserMsg?.content || '').trim();
  if (!prompt) {
    return new Response(JSON.stringify({ ok: false, error: 'Empty prompt.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...NEXUS_CORS_HEADERS },
    });
  }

  const mode: NexusChatMode = (body.mode || 'general') as NexusChatMode;
  const modeCfg = getNexusModeConfig(mode);
  const ragContext = String(body.ragContext || '').slice(0, 18_000);
  const ragStatsLabel = String(body.ragStatsLabel || '');
  const imageDataUrl =
    typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')
      ? body.imageDataUrl
      : undefined;

  const authHeader = request.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const byokProvider = (request.headers.get('x-byok-provider') || '').trim().toLowerCase();

  const intent = analyzeNexusIntent(prompt, Boolean(ragContext), mode);
  const doWebSearch = body.enableWebSearch !== false && intent.needsWebSearch;
  const mathFacts = intent.needsMath ? evaluateDeterministicMath(prompt) : [];
  const compressed = compressRollingMemory(rawMessages, body.rollingSummary || '');

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(formatSseEvent(event, data)));
        } catch {
          // client closed stream
        }
      };

      emit('status', {
        stage: 'analyzing',
        label: intent.isArabic ? 'تحليل السؤال والبحث...' : 'Analyzing prompt & verifying math…',
        queries: intent.searchQueries,
        sources: [],
        mathFacts,
      });

      let sources: NexusWebSource[] = [];
      let cacheHit = false;
      if (doWebSearch && intent.searchQueries.length > 0) {
        emit('status', {
          stage: 'searching',
          label: intent.isArabic
            ? 'جاري البحث وقراءة المصادر المباشرة…'
            : 'Searching & Reading Sources…',
          queries: intent.searchQueries,
          sources: [],
          mathFacts,
        });
        const research = await runCachedNexusWebResearch(
          intent.searchQueries,
          intent.wikiLocale,
          reqUrl.origin
        );
        sources = research.sources;
        cacheHit = research.cacheHit;
      }

      emit('status', {
        stage: 'synthesizing',
        label:
          sources.length > 0
            ? `${intent.isArabic ? 'مصادر مباشرة جاهزة' : 'Sources ready'} (${sources.length}${cacheHit ? ' · cached' : ''})`
            : intent.isArabic
            ? 'جاري صياغة الإجابة…'
            : 'Synthesizing answer…',
        queries: intent.searchQueries,
        sources,
        mathFacts,
        ragStatsLabel,
      });

      // Build grounded system prompt
      const sysSections: string[] = [
        modeCfg.systemDirective,
        `User preferred UI language: ${body.language || (intent.isArabic ? 'ar' : 'en')}. Always reply in the user's language.`,
      ];
      if (compressed.summary) {
        sysSections.push(`Earlier conversation summary (rolling 10-message compression):\n${compressed.summary}`);
      }
      if (mathFacts.length > 0) {
        sysSections.push(
          `Verified deterministic calculations (use these exact figures):\n${mathFacts
            .map((f) => `- ${f.expression} => ${f.result} (${f.explanation})`)
            .join('\n')}`
        );
      }
      if (sources.length > 0) {
        sysSections.push(
          `Live web sources (cite inline as [1], [2], etc. using only these URLs):\n${sources
            .map((s, i) => `[${i + 1}] ${s.title} (${s.url})\n${s.snippet}`)
            .join('\n\n')}`
        );
      }
      if (ragContext) {
        sysSections.push(`Uploaded document context (${ragStatsLabel || 'in-browser RAG'}):\n${ragContext}`);
      }

      const apiMessages: Array<{ role: string; content: unknown }> = [
        { role: 'system', content: sysSections.join('\n\n') },
        ...compressed.recentMessages.slice(0, -1).map((m) => ({
          role: m.role,
          content: m.content,
        })),
        imageDataUrl
          ? {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                { type: 'image_url', image_url: { url: imageDataUrl } },
              ],
            }
          : { role: 'user', content: prompt },
      ];

      let streamedAny = false;
      let usedModel = 'endlock-nexus-local';
      let usedRemoteAi = false;

      // Helper to stream OpenAI-compatible SSE endpoints (OpenRouter / Groq)
      const tryStreamOpenAiCompat = async (
        endpoint: string,
        token: string,
        modelId: string
      ): Promise<boolean> => {
        try {
          const upstream = await fetchWithTimeout(endpoint, 18_000, {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + token,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: modelId,
              stream: true,
              temperature: mode === 'coder' ? 0.25 : mode === 'creative' ? 0.85 : 0.55,
              max_tokens: 1800,
              messages: apiMessages,
            }),
          });
          if (!upstream.ok || !upstream.body) return false;

          const reader = upstream.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let gotToken = false;

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';
            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              const payloadStr = line.slice(5).trim();
              if (!payloadStr || payloadStr === '[DONE]') continue;
              try {
                const parsed = JSON.parse(payloadStr) as {
                  choices?: Array<{ delta?: { content?: string } }>;
                  model?: string;
                };
                const delta = parsed.choices?.[0]?.delta?.content;
                if (typeof delta === 'string' && delta.length > 0) {
                  gotToken = true;
                  usedModel = parsed.model || modelId;
                  emit('delta', { content: delta, model: usedModel });
                }
              } catch {
                // ignore malformed SSE line
              }
            }
          }
          return gotToken;
        } catch {
          return false;
        }
      };

      // Optional BYOK Google AI Studio streaming via native REST endpoint
      const tryStreamGoogleByok = async (apiKey: string): Promise<boolean> => {
        try {
          const parts: Array<Record<string, unknown>> = [{ text: prompt }];
          if (imageDataUrl) {
            const m = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
            if (m) {
              parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
            }
          }
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
          const upstream = await fetchWithTimeout(endpoint, 18_000, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: sysSections.join('\n\n') }] },
              contents: [{ role: 'user', parts }],
            }),
          });
          if (!upstream.ok || !upstream.body) return false;
          const reader = upstream.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let gotToken = false;
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';
            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              try {
                const json = JSON.parse(line.slice(5).trim()) as {
                  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
                };
                const txt = json.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
                if (txt) {
                  gotToken = true;
                  usedModel = 'google/gemini-2.0-flash (BYOK)';
                  emit('delta', { content: txt, model: usedModel });
                }
              } catch {
                // ignore
              }
            }
          }
          return gotToken;
        } catch {
          return false;
        }
      };

      // Route 1: Caller's optional BYOK provider (Groq / Google)
      if (bearerToken && byokProvider === 'groq') {
        const ok = await tryStreamOpenAiCompat(
          'https://api.groq.com/openai/v1/chat/completions',
          bearerToken,
          'llama-3.3-70b-versatile'
        );
        if (ok) {
          streamedAny = true;
          usedRemoteAi = true;
        }
      } else if (bearerToken && byokProvider === 'google') {
        const ok = await tryStreamGoogleByok(bearerToken);
        if (ok) {
          streamedAny = true;
          usedRemoteAi = true;
        }
      } else if (bearerToken) {
        // Route 2: OpenRouter PKCE user session -> official free failover cascade
        for (const modelId of NEXUS_FREE_MODEL_CASCADE) {
          const ok = await tryStreamOpenAiCompat(
            'https://openrouter.ai/api/v1/chat/completions',
            bearerToken,
            modelId
          );
          if (ok) {
            streamedAny = true;
            usedRemoteAi = true;
            break;
          }
        }
      }

      // Route 3: Instant zero-login grounded fallback so chat never fails
      if (!streamedAny) {
        const fallback = buildGroundedFallbackAnswer({
          prompt,
          mode,
          isArabic: intent.isArabic,
          sources,
          mathFacts,
          ragContext,
          hasKey: Boolean(bearerToken),
        });
        const chunks = fallback.match(/[\s\S]{1,36}/g) || [fallback];
        for (const chunk of chunks) {
          emit('delta', { content: chunk, model: usedModel });
        }
      }

      emit('done', {
        model: usedModel,
        usedRemoteAi,
        sources,
        mathFacts,
        queries: intent.searchQueries,
        rollingSummary: compressed.summary,
        compressedCount: compressed.compressedCount,
      });

      controller.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      ...NEXUS_CORS_HEADERS,
    },
  });
}
