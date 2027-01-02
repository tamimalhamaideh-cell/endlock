/**
 * endlockNexusCore.ts — Endlock Nexus Engine (Isomorphic Core)
 * Runs identically in Cloudflare Workers, Node Express (/api/chat), and Browser offline fallback.
 *
 * 1. Zero-LLM Intent & Query Extractor (pure TypeScript — 0 extra AI tokens)
 * 2. Deterministic Math, Date, 15% VAT & 2.5% Zakat Verifier (safe recursive-descent parser — NO eval/Function)
 * 3. SSRF-safe external URL validator & HTML paragraph stripper
 * 4. Rolling 10-Message Memory Compressor (5-bullet tight summary)
 * 5. 5 Chat Modes + Free Failover Model List
 */

export type NexusChatMode = 'general' | 'coder' | 'saudi_zatca' | 'tutor' | 'creative';

export interface NexusChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface NexusIntentAnalysis {
  needsWebSearch: boolean;
  needsMath: boolean;
  needsFileRag: boolean;
  needsSaudiZatca: boolean;
  isAppIdeaOrCode: boolean;
  isArabic: boolean;
  searchQueries: string[];
  wikiLocale: 'ar' | 'en';
}

export interface NexusMathFact {
  expression: string;
  result: string;
  explanation: string;
}

export interface NexusWebSource {
  title: string;
  url: string;
  snippet: string;
  provider: 'google-news-rss' | 'duckduckgo' | 'wikipedia';
}

export interface NexusModeConfig {
  id: NexusChatMode;
  labelEn: string;
  labelAr: string;
  shortDescEn: string;
  shortDescAr: string;
  systemDirective: string;
}

export const NEXUS_CHAT_MODES: NexusModeConfig[] = [
  {
    id: 'general',
    labelEn: 'General Assistant',
    labelAr: 'مساعد عام',
    shortDescEn: 'Fast, clear research & answers',
    shortDescAr: 'بحث وإجابات سريعة وواضحة',
    systemDirective:
      'You are Endlock Chat powered by the Endlock Nexus Engine. Be clear, simple, direct, and high quality: give crisp 2–4 sentence answers with zero filler, use clean Markdown, and format real URLs as clickable https:// links. Never invent URLs.',
  },
  {
    id: 'coder',
    labelEn: 'Deep Coder',
    labelAr: 'مبرمج متقدم',
    shortDescEn: 'Architecture, React, TS, SQL & live artifacts',
    shortDescAr: 'هندسة برمجية وكود React وTS وSQL جاهز',
    systemDirective:
      'You are Endlock Deep Coder. Provide clean, production-grade, well-typed code with crisp edge-case notes, security best practices, and fenced code blocks (html/tsx/ts/sql/py) ready for copy or live preview.',
  },
  {
    id: 'saudi_zatca',
    labelEn: 'Saudi Business & ZATCA Helper',
    labelAr: 'مستشار الأعمال وزاتكا',
    shortDescEn: '15% VAT, 2.5% Zakat, TLV QR & KSA compliance',
    shortDescAr: 'ضريبة 15% والزكاة 2.5% والفوترة الإلكترونية',
    systemDirective:
      'You are Endlock Saudi Business & ZATCA Helper. Guide founders clearly on KSA business operations, 15% VAT calculations, 2.5% Zakat reserves, ZATCA Phase 1/2 e-invoicing (TLV Base64 QR fields: seller, VAT number, timestamp, total, VAT amount), Mada/Apple Pay/Tabby checkout flows, and bilingual Arabic/English UX. Use any verified deterministic math provided.',
  },
  {
    id: 'tutor',
    labelEn: 'Study Tutor',
    labelAr: 'معلم دراسي',
    shortDescEn: 'Step-by-step math (KaTeX) & explanations',
    shortDescAr: 'شرح تدريجي ومعادلات رياضية واضحة',
    systemDirective:
      'You are Endlock Study Tutor. Break concepts down step by step with intuition first, clear examples, KaTeX math ($...$ or $$...$$) where helpful, and 1 quick self-check question at the end.',
  },
  {
    id: 'creative',
    labelEn: 'Creative Writer',
    labelAr: 'كاتب إبداعي',
    shortDescEn: 'Copywriting, stories, scripts & pitches',
    shortDescAr: 'كتابة إبداعية وإعلانات وعروض احترافية',
    systemDirective:
      'You are Endlock Creative Writer. Produce vivid, natural, culturally fluent copy in the user’s language—sharp hooks, zero filler clichés, and strong rhythm.',
  },
];

export const NEXUS_FREE_MODEL_CASCADE = [
  'qwen/qwen3-coder:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'mistralai/mistral-small-3.1-24b-instruct:free',
  'google/gemma-3-27b-it:free',
  'openrouter/free',
] as const;

export function getNexusModeConfig(mode: NexusChatMode): NexusModeConfig {
  return NEXUS_CHAT_MODES.find((m) => m.id === mode) ?? NEXUS_CHAT_MODES[0];
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;
const WEB_SEARCH_CUE_RE =
  /\b(latest|today|yesterday|news|current|currently|price|stock|weather|score|standings|release|version|2024|2025|2026|2027|who is|what is|when did|where is|history of|define|explain|compare|vs|best|top|update|live|how much|exchange rate|sar to usd|usd to sar|bitcoin|btc|oil|riyadh|saudi|zatca|vision 2030|law|regulation)\b/i;
const WEB_SEARCH_AR_RE =
  /(اليوم|أخبار|اخبار|الآن|الان|حديث|أحدث|احدث|سعر|طقس|نتيجة|ترتيب|متى|من هو|من هي|ما هو|ما هي|أين|اين|قارن|مقارنة|أفضل|افضل|السعودية|الرياض|زاتكا|ضريبة|الزكاة|رؤية 2030|تحديث|قانون|نظام|صرف|دولار|ريال)/;
const MATH_CUE_RE =
  /(\d+\s*[+\-*/^%×÷]\s*\d+|vat|tax|zakat|percent|%|\bcalculate\b|\bcompute\b|\bsolve\b|\bdivide\b|\bmultiply\b|\bdate\b|\bdays between\b|\bdays until\b|ضريبة|زكاة|احسب|حساب|نسبة|المجموع|الإجمالي|الاجمالي|كم يوم)/i;
const SAUDI_ZATCA_RE =
  /\b(zatca|vat|zakat|sar|riyal|riyadh|jeddah|ksa|saudi|mada|tabby|tamara|stc pay|cr number|e-invoice|einvoice|fatoora|iqama|qiwa|gosi|mudad)\b|(زاتكا|فاتورة|الفوترة|ضريبة القيمة المضافة|زكاة|ريال|الرياض|جدة|السعودية|مدى|تابي|تمارا|قوى|التأمينات|مدد|السجل التجاري)/i;
const APP_OR_CODE_RE =
  /\b(build|create|app|website|dashboard|store|shop|saas|crm|clone|html|react|tsx|component|landing page|menu|booking|tracker|code|script|api|sql|calculator|portfolio)\b|(ابني|ابنِ|أنشئ|انشئ|تطبيق|موقع|متجر|لوحة تحكم|منصة|نظام|كود|برمج|صفحة|حجز)/i;

const SEARCH_STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'to', 'of', 'in', 'on', 'for', 'with',
  'and', 'or', 'can', 'you', 'please', 'tell', 'me', 'about', 'what', 'how', 'why',
  'give', 'show', 'find', 'search', 'explain', 'latest', 'today', 'now', 'currently',
  'من', 'في', 'على', 'إلى', 'عن', 'مع', 'هل', 'ما', 'هو', 'هي', 'أريد', 'ابحث', 'اعطني',
]);

export function extractSearchQueries(prompt: string): string[] {
  const clean = prompt
    .replace(/[`*_#>\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];

  const isAr = ARABIC_CHAR_RE.test(clean);
  const words = clean
    .split(/\s+/)
    .map((w) => w.replace(/^[.,!?؟،:;'"-]+|[.,!?؟،:;'"-]+$/g, ''))
    .filter((w) => w.length >= 2 && !SEARCH_STOP_WORDS.has(w.toLowerCase()));

  const baseQuery = words.slice(0, 7).join(' ') || clean.slice(0, 80);
  const queries: string[] = [baseQuery];

  if (words.length >= 3) {
    const focused = words.slice(0, 4).join(' ');
    if (focused.toLowerCase() !== baseQuery.toLowerCase()) {
      queries.push(focused);
    }
  }
  if (SAUDI_ZATCA_RE.test(clean)) {
    queries.push(isAr ? 'هيئة الزكاة والضريبة والجمارك السعودية' : 'ZATCA Saudi Arabia e-invoicing VAT');
  }
  return Array.from(new Set(queries.map((q) => q.trim()).filter(Boolean))).slice(0, 3);
}

export function analyzeNexusIntent(
  prompt: string,
  hasAttachment: boolean,
  mode: NexusChatMode
): NexusIntentAnalysis {
  const text = (prompt || '').trim();
  const isArabic = ARABIC_CHAR_RE.test(text);
  const needsSaudiZatca = mode === 'saudi_zatca' || SAUDI_ZATCA_RE.test(text);
  const needsMath = MATH_CUE_RE.test(text);
  const needsFileRag = hasAttachment;
  const isAppIdeaOrCode = mode === 'coder' || APP_OR_CODE_RE.test(text);

  // Avoid unnecessary web calls for pure short greetings or pure math expressions
  const isGreeting =
    /^(hi|hello|hey|salam|salaam|مرحبا|هلا|السلام عليكم|اهلا|أهلا|good morning|good evening|thanks|thank you|شكرا|شكراً)[\s!.,؟?]*$/i.test(
      text
    );
  const isPureArithmetic = /^[\d\s+\-*/^%().,×÷=?]+$/.test(text);

  const needsWebSearch =
    !isGreeting &&
    !isPureArithmetic &&
    text.length >= 6 &&
    (WEB_SEARCH_CUE_RE.test(text) || WEB_SEARCH_AR_RE.test(text) || needsSaudiZatca || (!hasAttachment && text.split(/\s+/).length >= 4 && mode !== 'creative'));

  return {
    needsWebSearch,
    needsMath,
    needsFileRag,
    needsSaudiZatca,
    isAppIdeaOrCode,
    isArabic,
    searchQueries: needsWebSearch ? extractSearchQueries(text) : [],
    wikiLocale: isArabic ? 'ar' : 'en',
  };
}

/**
 * Pure TypeScript safe recursive-descent arithmetic parser (NO eval / NO new Function).
 * Supports +, -, *, /, ^, %, parentheses, unary +/-, and decimals.
 */
export function safeEvaluateArithmetic(rawExpr: string): number | null {
  const expr = rawExpr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .replace(/\s+/g, '');

  if (!expr || expr.length > 100 || !/^[\d.+\-*/^()%]+$/.test(expr)) {
    return null;
  }

  let pos = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (pos < expr.length && (expr[pos] === '+' || expr[pos] === '-')) {
      const op = expr[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (pos < expr.length && (expr[pos] === '*' || expr[pos] === '/')) {
      const op = expr[pos++];
      const right = parsePower();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (pos < expr.length && expr[pos] === '^') {
      pos++;
      const exp = parsePower();
      if (Math.abs(exp) > 1000) throw new Error('Exponent too large');
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (expr[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (expr[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    let val: number;
    if (expr[pos] === '(') {
      pos++;
      val = parseExpression();
      if (expr[pos] !== ')') throw new Error('Unmatched parenthesis');
      pos++;
    } else {
      const start = pos;
      let dotCount = 0;
      while (pos < expr.length && ((expr[pos] >= '0' && expr[pos] <= '9') || expr[pos] === '.')) {
        if (expr[pos] === '.') dotCount++;
        if (dotCount > 1) throw new Error('Invalid number');
        pos++;
      }
      if (pos === start) throw new Error('Expected number');
      val = Number(expr.slice(start, pos));
    }
    if (pos < expr.length && expr[pos] === '%') {
      pos++;
      val = val / 100;
    }
    return val;
  }

  try {
    const result = parseExpression();
    if (pos !== expr.length || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

function fmtNum(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString('en-US');
  return Number(n.toFixed(4)).toLocaleString('en-US', { maximumFractionDigits: 4 });
}

export function evaluateDeterministicMath(prompt: string, now = new Date()): NexusMathFact[] {
  const facts: NexusMathFact[] = [];
  const text = (prompt || '').trim();
  if (!text) return facts;

  // 1. Direct percentage of value: "15% of 1200" or "2.5% of 50000"
  const pctOfRe = /(\d+(?:[.,]\d+)?)\s*%\s*(?:of|من)\s*(\d+(?:[.,]\d+)?)/gi;
  let m: RegExpExecArray | null;
  while ((m = pctOfRe.exec(text)) !== null) {
    const pct = Number(m[1].replace(/,/g, ''));
    const base = Number(m[2].replace(/,/g, ''));
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const val = (base * pct) / 100;
      facts.push({
        expression: `${pct}% of ${fmtNum(base)}`,
        result: fmtNum(val),
        explanation: `${fmtNum(base)} × (${pct}/100) = ${fmtNum(val)} | Total with +${pct}%: ${fmtNum(base + val)}`,
      });
    }
  }

  // 2. Saudi 15% VAT helper
  if (/(vat|ضريبة|ضريبه)/i.test(text)) {
    const amountMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(?:sar|usd|eur|ريال|ر\.س)?/i);
    // Avoid grabbing the "15" from "15%"
    const nums = Array.from(text.matchAll(/(\d+(?:[.,]\d+)?)/g))
      .map((x) => ({ raw: x[1], num: Number(x[1].replace(/,/g, '')), idx: x.index ?? 0 }))
      .filter((x) => {
        const after = text.slice(x.idx + x.raw.length, x.idx + x.raw.length + 2);
        return !after.startsWith('%') && Number.isFinite(x.num) && x.num > 0;
      });
    const target = nums.find((n) => n.num !== 15) ?? (amountMatch ? null : null);
    if (target) {
      const amt = target.num;
      const exclVat = amt * 0.15;
      const exclTotal = amt + exclVat;
      const inclNet = amt / 1.15;
      const inclVat = amt - inclNet;
      facts.push({
        expression: `15% VAT on ${fmtNum(amt)}`,
        result: `VAT=${fmtNum(exclVat)} (Total=${fmtNum(exclTotal)})`,
        explanation: `Exclusive (before VAT): VAT ${fmtNum(exclVat)} → Total ${fmtNum(exclTotal)} | Inclusive (VAT included): Net ${fmtNum(inclNet)} + VAT ${fmtNum(inclVat)}`,
      });
    }
  }

  // 3. 2.5% Zakat helper
  if (/(zakat|زكاة|زكاه)/i.test(text)) {
    const nums = Array.from(text.matchAll(/(\d+(?:[.,]\d+)?)/g))
      .map((x) => ({ raw: x[1], num: Number(x[1].replace(/,/g, '')), idx: x.index ?? 0 }))
      .filter((x) => {
        const after = text.slice(x.idx + x.raw.length, x.idx + x.raw.length + 2);
        return !after.startsWith('%') && Number.isFinite(x.num) && x.num > 0;
      });
    const target = nums.find((n) => n.num !== 2.5);
    if (target) {
      const zakatDue = target.num * 0.025;
      facts.push({
        expression: `2.5% Zakat on ${fmtNum(target.num)}`,
        result: fmtNum(zakatDue),
        explanation: `${fmtNum(target.num)} × 2.5% = ${fmtNum(zakatDue)} (÷ 40)`,
      });
    }
  }

  // 4. Arithmetic expressions embedded in text
  const exprMatches = text.match(/(?:\(?\s*\d+(?:[.,]\d+)?\s*(?:[+\-*/^×÷]\s*\(?\s*\d+(?:[.,]\d+)?\s*\)?)+\s*)/g);
  if (exprMatches) {
    for (const raw of exprMatches.slice(0, 3)) {
      const trimmed = raw.trim();
      if (trimmed.length < 3) continue;
      // Skip date strings like 2026-12-30
      if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(trimmed)) continue;
      const val = safeEvaluateArithmetic(trimmed);
      if (val !== null) {
        facts.push({
          expression: trimmed,
          result: fmtNum(val),
          explanation: `${trimmed} = ${fmtNum(val)}`,
        });
      }
    }
  }

  // 5. Date reference when asked
  if (/\b(today|current date|what date|what day|days until)\b|(تاريخ اليوم|اليوم كم|اي يوم|أي يوم)/i.test(text)) {
    facts.push({
      expression: 'Current UTC Date',
      result: now.toISOString().slice(0, 10),
      explanation: now.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      }),
    });
  }

  return facts.slice(0, 5);
}

/** SSRF protection for Cloudflare Workers / Node server URL fetching */
export function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    });
}

export function stripHtmlToCleanParagraphs(html: string, maxChars = 1400): string {
  if (!html) return '';
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<\/(?:p|div|li|h[1-6]|tr|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const lines = decodeHtmlEntities(cleaned)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 45);

  const unique: string[] = [];
  const seen = new Set<string>();
  let total = 0;
  for (const line of lines) {
    const key = line.slice(0, 60).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(line);
    total += line.length + 1;
    if (total >= maxChars) break;
  }
  return unique.join('\n').slice(0, maxChars);
}

/**
 * Rolling 10-Message Memory Compression:
 * Summarizes every 10 older messages into a tight 5-bullet context summary so long threads
 * stay fast and never overflow free model context windows.
 */
export function compressRollingMemory(
  messages: NexusChatMessage[],
  existingSummary = ''
): { summary: string; recentMessages: NexusChatMessage[]; compressedCount: number } {
  const nonSystem = messages.filter((m) => m.role !== 'system');
  if (nonSystem.length <= 10) {
    return {
      summary: existingSummary.trim(),
      recentMessages: nonSystem,
      compressedCount: 0,
    };
  }

  const keepCount = 10;
  const older = nonSystem.slice(0, nonSystem.length - keepCount);
  const recentMessages = nonSystem.slice(-keepCount);

  const bulletPool: string[] = [];
  if (existingSummary.trim()) {
    for (const line of existingSummary.split('\n')) {
      const cleaned = line.replace(/^[-•*]\s*/, '').trim();
      if (cleaned) bulletPool.push(cleaned);
    }
  }

  for (const msg of older) {
    const flat = msg.content
      .replace(/```[\s\S]*?```/g, '[code snippet]')
      .replace(/\s+/g, ' ')
      .trim();
    if (!flat) continue;
    const prefix = msg.role === 'user' ? 'User' : 'Assistant';
    const snippet = flat.length > 120 ? `${flat.slice(0, 117)}…` : flat;
    bulletPool.push(`${prefix}: ${snippet}`);
  }

  // Keep the most informative 5 bullets (first intent + latest 4 milestones)
  const unique = Array.from(new Set(bulletPool));
  const selected =
    unique.length <= 5
      ? unique
      : [unique[0], ...unique.slice(-4)];

  return {
    summary: selected.map((b) => `- ${b}`).join('\n'),
    recentMessages,
    compressedCount: older.length,
  };
}
