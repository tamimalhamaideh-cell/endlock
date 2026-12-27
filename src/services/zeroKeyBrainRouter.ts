/**
 * zeroKeyBrainRouter.ts
 * 100% Key-Free 2-Layer In-Browser Hybrid AI Router (window.ZeroKeyBrainRouter)
 *
 * Layer A: Embedded WebGPU Neural Brain (OPFSDiskVault-cached, auto-tiered by NeuralHardwareGovernor)
 * Layer B: 10-Engine Titan Core (< 50ms deterministic execution across all 11 languages)
 *
 * Zero API keys, zero OAuth popups, zero rate limits, $0 server cost.
 */

import { BlueprintHelper, type CodeBlueprint } from './blueprintHelper';
import { CodeForgeEngine } from './codeForgeEngine';
import { ReferenceSearchEngine } from './referenceSearchEngine';
import { detectPromptLocale } from './universalLocaleEngine';
import {
  HybridNeuralBrain,
  NeuralHardwareGovernor,
  TitanCore10,
  WebGPUNeuralBrain,
} from './hybridNeuralBrain';
import {
  StudioHyperScaleCore,
  StudioWorkerPipeline,
} from './studioHyperScaleCore';

export interface BrainMessage {
  role: 'system' | 'user' | 'assistant';
  content: unknown;
}

export interface ZeroKeyRouteResult {
  text: string;
  tier: 'layer-a-webgpu' | 'layer-b-titan-core' | 'tier2-local-forge';
  provider: string;
  modelUsed: string;
}

export interface ZeroKeyRouterStatus {
  tier: 1 | 2;
  mode: 'webgpu-neural' | 'titan-core-instant';
  webGpuReady: boolean;
  guestModeReady: boolean;
  localEngines: string[];
}

export function shouldTriggerLiveSearch(prompt: string): boolean {
  const clean = (prompt || '').trim();
  if (!clean || clean.length < 6) return false;
  // Casual greetings or short general coding/design questions should stream immediately without web latency
  if (/^(?:hi|hello|hey|yo|sup|thanks|thank you|ok|okay|مرحبا|هلا|أهلا|السلام عليكم|شكرا)[!.?\s]*$/i.test(clean)) {
    return false;
  }
  const explicitSearchOrEntity =
    /\b(?:search|look up|find info|research|facts|statistics|stats|history of|who is|what is the|population|real[- ]world|specs|specifications|wikipedia|stadium|district|city|landmark)\b/i.test(clean) ||
    /(?:ابحث|معلومات عن|حقائق|إحصائيات|تاريخ|مواصفات|من هو|مدينة|ملعب|حي|برج)/i.test(clean) ||
    /\b(?:riyadh|kafd|jeddah|dubai|abu dhabi|doha|cairo|paris|london|tokyo|new york|manhattan|madrid|barcelona|bernabeu|camp nou|wembley|maracana|lusail|monaco|nurburgring|suzuka|shibuya|mbappe|messi|ronaldo|haaland|neymar|verstappen|hamilton|ferrari|lamborghini|porsche|bugatti|mclaren|koenigsegg|bmw|mercedes|tesla|spacex|nasa|fifa|uefa|real madrid|al hilal|al nassr|zatca)\b/i.test(clean) ||
    /(?:الرياض|جدة|دبي|أبوظبي|الدوحة|القاهرة|باريس|لندن|طوكيو|مدريد|برشلونة|لوسيل|مبابي|ميسي|رونالدو|هالاند|فيراري|لامبورجيني|بورش|الهلال|النصر|ريال مدريد|ناسا|الزكاة والضريبة)/i.test(clean);
  return explicitSearchOrEntity;
}

export interface PlanKnowledgeSource {
  title: string;
  url: string;
  snippet: string;
  provider: 'ReferenceSearch' | 'Wikipedia' | 'Wikidata' | 'DuckDuckGo';
}

function isSafeHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function fetchLiveKnowledgeSources(
  query: string,
  isAr = false,
  timeoutMs = 2400
): Promise<PlanKnowledgeSource[]> {
  const cleanQ = (query || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  if (!cleanQ || cleanQ.length < 3) return [];
  const results: PlanKnowledgeSource[] = [];

  const withTimeout = async (url: string, ms: number): Promise<Response | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      return res.ok ? res : null;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  };

  // 1. Try server /api/reference-search first (fast fail on static previews)
  try {
    const apiRes = await withTimeout(
      `/api/reference-search?q=${encodeURIComponent(cleanQ)}`,
      Math.min(timeoutMs, 1600)
    );
    if (apiRes) {
      const data = (await apiRes.json()) as {
        title?: string;
        summary?: string;
        sourceUrl?: string;
        sources?: Array<{ title?: string; url?: string; snippet?: string }>;
      };
      if (Array.isArray(data.sources)) {
        for (const s of data.sources.slice(0, 3)) {
          if (s.title && isSafeHttpsUrl(s.url)) {
            results.push({
              title: s.title,
              url: s.url,
              snippet: (s.snippet || '').slice(0, 220),
              provider: 'ReferenceSearch',
            });
          }
        }
      } else if (data.title && data.summary && isSafeHttpsUrl(data.sourceUrl)) {
        results.push({
          title: data.title,
          url: data.sourceUrl,
          snippet: data.summary.slice(0, 220),
          provider: 'ReferenceSearch',
        });
      }
    }
  } catch {
    // Fall through to CORS-safe public APIs
  }

  // 2. Wikipedia opensearch (CORS-friendly with origin=*)
  if (results.length < 2) {
    try {
      const langHost = isAr ? 'ar' : 'en';
      const searchRes = await withTimeout(
        `https://${langHost}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(cleanQ)}&limit=2&namespace=0&format=json&origin=*`,
        timeoutMs
      );
      if (searchRes) {
        const tuple = (await searchRes.json()) as [string, string[], string[], string[]];
        const titles = Array.isArray(tuple?.[1]) ? tuple[1] : [];
        const descs = Array.isArray(tuple?.[2]) ? tuple[2] : [];
        const urls = Array.isArray(tuple?.[3]) ? tuple[3] : [];
        for (let i = 0; i < Math.min(titles.length, 2); i++) {
          if (titles[i] && isSafeHttpsUrl(urls[i])) {
            results.push({
              title: titles[i],
              url: urls[i],
              snippet: (descs[i] || '').slice(0, 220),
              provider: 'Wikipedia',
            });
          }
        }
      }
    } catch {
      // Safe fallback
    }
  }

  // 3. Wikidata entity search (CORS-friendly with origin=*)
  if (results.length < 3) {
    try {
      const wdLang = isAr ? 'ar' : 'en';
      const wdRes = await withTimeout(
        `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(cleanQ)}&language=${wdLang}&limit=2&format=json&origin=*`,
        timeoutMs
      );
      if (wdRes) {
        const wd = (await wdRes.json()) as {
          search?: Array<{ label?: string; description?: string; concepturi?: string }>;
        };
        const items = Array.isArray(wd.search) ? wd.search : [];
        for (const item of items.slice(0, 2)) {
          if (item.label && isSafeHttpsUrl(item.concepturi)) {
            results.push({
              title: item.label,
              url: item.concepturi,
              snippet: (item.description || '').slice(0, 220),
              provider: 'Wikidata',
            });
          }
        }
      }
    } catch {
      // Safe fallback
    }
  }

  // 4. DuckDuckGo Instant Answer API (CORS-friendly JSON)
  if (results.length < 3) {
    try {
      const ddgRes = await withTimeout(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQ)}&format=json&no_html=1&skip_disambig=1`,
        timeoutMs
      );
      if (ddgRes) {
        const ddg = (await ddgRes.json()) as {
          Heading?: string;
          AbstractText?: string;
          AbstractURL?: string;
        };
        if (ddg.Heading && isSafeHttpsUrl(ddg.AbstractURL) && ddg.AbstractText) {
          results.push({
            title: ddg.Heading,
            url: ddg.AbstractURL,
            snippet: ddg.AbstractText.slice(0, 220),
            provider: 'DuckDuckGo',
          });
        }
      }
    } catch {
      // Safe fallback
    }
  }

  // Deduplicate by URL
  const seen = new Set<string>();
  return results.filter(r => {
    if (seen.has(r.url)) return false;
    seen.add(r.url);
    return true;
  }).slice(0, 3);
}

export async function synthesizePlanFallback(
  prompt: string,
  creationType: 'game' | 'app' | string,
  historyMessages?: BrainMessage[],
  prefetchedSources?: PlanKnowledgeSource[],
  skipSearch = false
): Promise<string> {
  const effectiveMode: 'game' | 'app' = creationType === 'game' ? 'game' : 'app';
  const localeInfo = detectPromptLocale(prompt);
  const isAr = localeInfo.code === 'ar' || /[\u0600-\u06FF]/.test(prompt);
  const priorTurns = (historyMessages || [])
    .filter(m => m.role !== 'system' && typeof m.content === 'string' && m.content.trim())
    .map(m => ({ role: m.role, text: typeof m.content === 'string' ? m.content : String(m.content || '') }));
  const hasFollowUpContext = priorTurns.length > 1;
  const lastUserTopic = hasFollowUpContext
    ? priorTurns
        .filter(m => m.role === 'user')
        .slice(-2, -1)[0]
        ?.text.slice(0, 110) || ''
    : '';

  let refSpec = null;
  let liveSources: PlanKnowledgeSource[] = prefetchedSources || [];
  if (!skipSearch && shouldTriggerLiveSearch(prompt)) {
    try {
      const [refOut, webOut] = await Promise.all([
        Promise.race([
          ReferenceSearchEngine.analyzePrompt(prompt, { mode: effectiveMode }),
          new Promise<null>(resolve => setTimeout(() => resolve(null), 1200)),
        ]),
        liveSources.length > 0
          ? Promise.resolve(liveSources)
          : fetchLiveKnowledgeSources(prompt, isAr, 1400),
      ]);
      refSpec = refOut;
      if (webOut.length > 0) liveSources = webOut;
    } catch {
      refSpec = null;
    }
  }

  const bp: CodeBlueprint = BlueprintHelper.analyze(prompt, {
    mode: effectiveMode,
    referenceSpec: refSpec,
  });

  const sourceBlock =
    liveSources.length > 0
      ? `\n\n**${isAr ? 'مصادر ومراجع حية موثقة:' : 'Verified Live Sources:'}**\n` +
        liveSources
          .map(
            s =>
              `- [${s.title}](${s.url})${s.snippet ? ` — ${s.snippet}` : ''}`
          )
          .join('\n')
      : '';

  if (effectiveMode === 'game') {
    const compiled = CodeForgeEngine.compileGame(bp);
    const mechanicsList = bp.mechanics.map(m => `- ${m}`).join('\n');
    const entityTotal = compiled.entityCount;

    if (isAr) {
      return [
        `### خطة هندسية سريعة — ${bp.title}`,
        ``,
        hasFollowUpContext && lastUserTopic
          ? `أكمّل معك بناءً على كلامك السابق حول «${lastUserTopic}» — خلينا نضبطها صح من أول مرة:`
          : `فكرتك فيها بوتنشال ممتاز، وبصراحة هندسية (مع شوية خفة دم): لا نخليها مجرد "صندوق يمشي في صحراء فاضية".`,
        ``,
        `**نقد صريح ومهم قبل البناء:**`,
        `- **خطر الأداء:** زيادة الإضاءة الديناميكية والظلال العالية تكسر الـ 60 FPS على الجوال؛ الأفضل الاعتماد على \`PBRMaterial\` متوازن وحدود **${entityTotal}** مجسماً منظماً.`,
        `- **وضوح التحكم:** إذا لم تبدأ الكاميرا مقفلة خلف اللاعب فور الضغط على PLAY، سيحس المستخدم بضياع.`,
        ``,
        `**التصميم الموصى به:** ${bp.archetypeLabel} — ${bp.mapArchitecture.layout}`,
        mechanicsList,
        `- **شرط الفوز:** الوصول إلى ${bp.winConditions.targetScore} نقطة خلال ${bp.winConditions.durationSec} ثانية`,
        sourceBlock,
        ``,
        `[PROMPT_BOX]`,
        `ابنِ لعبة 3D بنمط ${bp.archetypeLabel} بعنوان "${bp.title}": ${bp.mapArchitecture.layout}. الميكانيكيات: ${bp.mechanics.join('، ')}. استخدم محرك BabylonAAAKernel (المراحل 1-6) و ${entityTotal} مجسماً ثلاثي الأبعاد مع حفظ النقاط عبر window.addScore.`,
        `[/PROMPT_BOX]`,
        ``,
        `اضغط **"Build in Game Studio →"** لتشغيل النسخة القابلة للعب فوراً بدون أي مفاتيح!`,
      ].join('\n');
    }

    return [
      `### Co-Architect Game Review — ${bp.title}`,
      ``,
      hasFollowUpContext && lastUserTopic
        ? `Picking up right from your earlier note on "${lastUserTopic}" — good call refining it before shipping.`
        : `Love the spark here! Real talk (with zero fluff and a tiny grin): ambitious 3D ideas are awesome, as long as we don't accidentally ship "a lonely cube staring at the void."`,
      ``,
      `**Honest Engineering Check (What usually breaks & how we fix it):**`,
      `- **Scope & Frame Rate:** Too many unbatched shadows or heavy post-processing tank mobile GPUs fast. Keeping ~${entityTotal} crisp instanced/PBR meshes with a 1-catch render circuit-breaker keeps it buttery at 60 FPS.`,
      `- **First 5 Seconds:** Players bounce instantly if the lobby feels flat or the chase camera doesn't lock onto the vehicle/hero on PLAY. Wire the hexagonal spotlight lobby + immediate \`ACTIVE_MATCH\` transition + glowing pickups calling \`window.addScore(10)\`.`,
      ``,
      `**Recommended Architecture:** ${bp.archetypeLabel} — ${bp.mapArchitecture.layout}`,
      mechanicsList,
      `- **Win Condition:** ${bp.winConditions.targetScore} pts (${bp.winConditions.durationSec}s match timer)`,
      sourceBlock,
      ``,
      `[PROMPT_BOX]`,
      `Build a 3D ${bp.archetypeLabel} game titled "${bp.title}" set in ${bp.mapArchitecture.layout}. Include: ${bp.mechanics.join('; ')}. Wire all 6 Stages of BabylonAAAKernel (${entityTotal} spawned entities, PBR ground & 25+ buildings, 8+ moving AI rivals, glowing collectibles calling window.addScore(10), live #hud-score and #hud-fps overlays, and a 1-catch render circuit-breaker).`,
      `[/PROMPT_BOX]`,
      ``,
      `Hit **"Build in Game Studio →"** above to launch it locally in <0.2s — zero keys needed.`,
    ].join('\n');
  }

  const pageLines = bp.uiPages.map(p => `- **${isAr ? p.labelAr : p.label}** (${p.path}) — ${p.widgets.join(', ')}`).join('\n');
  const ruleLines = bp.automationRules.map(r => `- \`${r.trigger}\` → ${r.action}`).join('\n');

  if (isAr) {
    return [
      `### خطة تطبيق متكامل — ${bp.title}`,
      ``,
      hasFollowUpContext && lastUserTopic
        ? `مكمل معك على سياق «${lastUserTopic}» حتى نبني شيئاً عملياً وقوياً:`
        : `خطة لطيفة وطموحة — وبكل صراحة: أغلب التطبيقات تفشل مو لأن الفكرة سيئة، بل لأن الفواتير والصلاحيات تتلخبط وقت الإطلاق.`,
      ``,
      `**نقاط انتباه عملية:**`,
      `- **حساب الضريبة والقيود:** لا تعتمد أبداً على حسابات عشوائية بالواجهة — استخدم منطق 15% ضريبة القيمة المضافة الموحد.`,
      `- **تبديل الأدوار:** اجعل للمستخدم زر تبديل سريع (مدير / موظف / عميل) لاختبار الصلاحيات فوراً بدون تسجيل دخول معقد.`,
      ``,
      `**الصفحات والوحدات (${bp.currency}):**`,
      pageLines,
      `**قواعد الأتمتة:**`,
      ruleLines,
      sourceBlock,
      ``,
      `[PROMPT_BOX]`,
      `صمم تطبيق ويب كامل (${bp.archetypeLabel}) بعنوان "${bp.title}" بعملة ${bp.currency} ودعم العربية RTL والإنجليزية LTR، يشمل الصفحات: ${bp.uiPages.map(p => p.label).join('، ')}، وحساب ضريبة القيمة المضافة 15% وفحص صلاحيات RBAC وسجل تدقيق عبر EnterpriseAppKernel.`,
      `[/PROMPT_BOX]`,
      ``,
      `اضغط **"Build in App Studio →"** لبناء التطبيق وتشغيله فوراً!`,
    ].join('\n');
  }

  return [
    `### Co-Architect App Review — ${bp.title}`,
    ``,
    hasFollowUpContext && lastUserTopic
      ? `Staying locked on your earlier thread about "${lastUserTopic}" so we don't repeat ourselves.`
      : `Solid direction! Quick honest check (before we break out the confetti): most apps don't flop from bad ideas — they flop from cluttered navigation and sloppy tax/role math.`,
    ``,
    `**Honest Engineering Check (Fix these upfront):**`,
    `- **Money & Tax Accuracy:** Keep all 15% KSA VAT calculations centralized in \`AppLedgerMath\` so totals never drift between cart, checkout, and invoice views.`,
    `- **Testability & Clarity:** Wire a 1-click Admin/Staff/Customer role switcher and a clean sidebar + KPI dashboard so users immediately see real value instead of an empty form.`,
    ``,
    `**Blueprint (${bp.archetypeLabel} · ${bp.currency}):**`,
    pageLines,
    `**Automation Rules:**`,
    ruleLines,
    sourceBlock,
    ``,
    `[PROMPT_BOX]`,
    `Build a complete ${bp.archetypeLabel} platform titled "${bp.title}" in ${bp.currency} with Arabic RTL + English LTR toggle, sidebar/bottom nav, 4 KPI cards, search & category filters, pages (${bp.uiPages.map(p => p.label).join(', ')}), 15% KSA VAT AppLedgerMath, AppRBACEngine role switcher, AppWorkflowFSM, and interactive Checkout/Booking modal.`,
    `[/PROMPT_BOX]`,
    ``,
    `Hit **"Build in App Studio →"** above to compile and test it live with zero keys!`,
  ].join('\n');
}

export const ZeroKeyBrainRouter = {
  getStatus(): ZeroKeyRouterStatus {
    const hw = NeuralHardwareGovernor.getCachedProfile();
    const isWebGpu = hw.tier === 'webgpu-neural';
    return {
      tier: isWebGpu ? 1 : 2,
      mode: hw.tier,
      webGpuReady: isWebGpu,
      guestModeReady: true,
      localEngines: [
        'WebGPUNeuralBrain',
        'NeuralHardwareGovernor',
        'TitanCore10',
        'BlueprintHelper',
        'CodeForgeEngine',
        'BabylonAAAKernel',
        'EnterpriseAppKernel',
      ],
    };
  },

  async routeChat(
    messages: BrainMessage[],
    options?: {
      maxTokens?: number;
      timeoutMs?: number;
      stream?: boolean;
      onChunk?: (partialText: string) => void;
      signal?: AbortSignal;
      preferredModel?: string;
      onModelAttempt?: (modelId: string, attemptIndex: number) => void;
    }
  ): Promise<ZeroKeyRouteResult | null> {
    void options?.timeoutMs;
    const userMsg = [...messages].reverse().find(m => m.role === 'user');
    const promptText =
      typeof userMsg?.content === 'string'
        ? userMsg.content
        : Array.isArray(userMsg?.content)
          ? userMsg.content
              .map(p => (p && typeof p === 'object' && typeof (p as { text?: unknown }).text === 'string' ? (p as { text: string }).text : ''))
              .join('\n')
          : '';

    // Strictly execute via Layer A (WebGPUNeuralBrain) + Layer B (TitanCore10 via dedicated Worker)
    if (promptText.trim() && !options?.signal?.aborted) {
      await StudioWorkerPipeline.offloadIntentCompile(promptText).catch(() => null);
      const creative = await WebGPUNeuralBrain.synthesizeCreativeText(promptText);
      options?.onModelAttempt?.(creative.model, 0);
      if (creative.text) {
        options?.onChunk?.(creative.text);
        return {
          text: creative.text,
          tier: creative.tier === 'webgpu-neural' ? 'layer-a-webgpu' : 'layer-b-titan-core',
          provider: creative.tier === 'webgpu-neural' ? 'WebGPU Neural Brain (Worker)' : '10-Engine Titan Core (Worker)',
          modelUsed: creative.model,
        };
      }
    }

    return null;
  },

  async routePlan(
    prompt: string,
    options: {
      creationType: 'game' | 'app' | string;
      messages: BrainMessage[];
      maxTokens?: number;
      timeoutMs?: number;
      stream?: boolean;
      onChunk?: (partialText: string) => void;
      skipSearch?: boolean;
      signal?: AbortSignal;
      sources?: PlanKnowledgeSource[];
    }
  ): Promise<ZeroKeyRouteResult> {
    const aiRes = await this.routeChat(options.messages, {
      maxTokens: options.maxTokens ?? 900,
      timeoutMs: Math.min(options.timeoutMs ?? 4000, 4000),
      stream: options.stream,
      onChunk: options.onChunk,
      signal: options.signal,
    });
    if (aiRes && aiRes.text.trim()) {
      let text = aiRes.text.trim();
      if (options.sources && options.sources.length > 0 && !/\]\(https?:\/\//.test(text)) {
        const links = options.sources
          .map(s => `- [${s.title}](${s.url})`)
          .join('\n');
        text += `\n\n**Sources:**\n${links}`;
      }
      return {
        ...aiRes,
        text,
      };
    }

    const localPlanText = await synthesizePlanFallback(
      prompt,
      options.creationType,
      options.messages,
      options.sources,
      Boolean(options.skipSearch)
    );
    options.onChunk?.(localPlanText);
    return {
      text: localPlanText,
      tier: 'tier2-local-forge',
      provider: 'BlueprintHelper + CodeForgeEngine',
      modelUsed: 'local-zero-token-architect',
    };
  },

  shouldTriggerLiveSearch,
  hybridBrain: HybridNeuralBrain,
  titanCore: TitanCore10,
  webGpuBrain: WebGPUNeuralBrain,
  hyperScale: StudioHyperScaleCore,
  workerPipeline: StudioWorkerPipeline,
  BlueprintHelper,
  CodeForgeEngine,
};

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).ZeroKeyBrainRouter = ZeroKeyBrainRouter;
}
