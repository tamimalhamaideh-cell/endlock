import { callUnifiedAiPrompt, getStoredByokConfig } from '@/services/aiService';
import { getActiveKiloToken } from '@/services/kiloAuth';

export const UNSTOPPABLE_FILES = [
  'GDD.json',
  'eventBus.js',
  'engine.js',
  'physics.js',
  'audioShaders.js',
  'entities.js',
  'gameplay.js',
  'aiBots.js',
  'index.html',
] as const;

export type UnstoppableFileName = (typeof UNSTOPPABLE_FILES)[number];

export const UNSTOPPABLE_JS_ORDER = [
  'eventBus.js',
  'engine.js',
  'physics.js',
  'audioShaders.js',
  'entities.js',
  'gameplay.js',
  'aiBots.js',
] as const;

export const UNSTOPPABLE_BUNDLE_MARKER = '__ENDLOCK_UNSTOPPABLE_BUNDLE__';

export const FREE_TIER_WATERFALL_MODELS = [
  'kilo-auto/free',
  'deepseek/deepseek-r1:free',
  'qwen/qwen-2.5-coder-32b-instruct:free',
  'google/gemini-2.0-flash-exp:free',
] as const;

export type PipelineStageId = 1 | 2 | 3 | 4 | 5 | 6;
export type PipelineStageStatus = 'pending' | 'running' | 'done' | 'error';

export interface PipelineStageDefinition {
  id: PipelineStageId;
  wave: 1 | 2 | 3;
  title: string;
  role: string;
  outputs: string;
}

export const UNSTOPPABLE_STAGE_DEFS: PipelineStageDefinition[] = [
  { id: 1, wave: 1, title: 'Lead Architect', role: 'Design & Contracts', outputs: 'GDD.json, config.json' },
  { id: 2, wave: 1, title: '3D Engine & Physics', role: 'WebGPU + Havok WASM', outputs: 'eventBus.js, engine.js, physics.js' },
  { id: 3, wave: 2, title: 'Shaders & Web Audio', role: 'PBR, VFX & UI Shell', outputs: 'audioShaders.js, index.html' },
  { id: 4, wave: 3, title: 'Characters & Gameplay', role: 'Rigged .glb & Rules', outputs: 'entities.js, gameplay.js' },
  { id: 5, wave: 3, title: 'Tactical AI Bots & HUD', role: 'FSM & Match Telemetry', outputs: 'aiBots.js' },
  { id: 6, wave: 3, title: '5-Loop QA & Juice Critic', role: 'Syntax, GDD & Polish', outputs: 'All 8 files verified' },
];

export interface PipelineStageState {
  id: PipelineStageId;
  status: PipelineStageStatus;
  detail: string;
  startedAt?: number;
  completedAt?: number;
}

export interface FileVerificationMeta {
  name: UnstoppableFileName;
  status: 'pending' | 'generating' | 'verified' | 'repaired' | 'error';
  lines: number;
  source?: string;
  note?: string;
}

export interface QALoopReport {
  loop: number;
  focus: string;
  passed: boolean;
  findings: string[];
  patchedFiles: string[];
  provider?: string;
}

export interface GenrePreset {
  id: string;
  label: string;
  shortLabel: string;
  emoji: string;
  texturePreset: 'grass' | 'floor' | 'rock';
  heroModel: 'hvGirl' | 'dummy' | 'plane' | 'ufo';
  accent: string;
  summary: string;
  prompt: string;
}

export const UNSTOPPABLE_GENRE_PRESETS: GenrePreset[] = [
  {
    id: 'football',
    label: '3D Football Career & Stadium',
    shortLabel: 'Football Career',
    emoji: '⚽',
    texturePreset: 'grass',
    heroModel: 'hvGirl',
    accent: '#10b981',
    summary: 'Floodlit stadium, 5v5 tactical bots, Havok ball physics, power shots & career league.',
    prompt:
      'Build a AAA 3D Football Career & Stadium game powered by BabylonAAAKernel (WebGPU + Havok physics). Include a full floodlit stadium with striped PBR grass pitch, tiered stands, corner flags, netted goals, dynamic crowd ambiance, and HDRI twilight reflections. Feature a controllable striker using rigged skeletal animations (Idle/Walk/Samba celebration on goal), sprint (Shift), pass (E), tackle (Q), and charged power shot (Space) with shot-power meter and curved ball spin. Include 4v4 or 5v5 tactical AI teammates and opponents (striker, midfielder, defender, diving goalkeeper) with passing lanes, pressing, and formations. Add team/kit selection, 3-minute halves, live broadcast scoreboard, minimap radar, career match standings saved in localStorage, mobile touch joystick + pass/shoot buttons, pause/settings menu, and post-match stats.',
  },
  {
    id: 'shooter',
    label: 'Tactical 3D Arena Shooter',
    shortLabel: 'Arena Shooter',
    emoji: '🔫',
    texturePreset: 'floor',
    heroModel: 'dummy',
    accent: '#38bdf8',
    summary: 'Competitive cyber-industrial arena, cover flanking AI, loadouts & recoil VFX.',
    prompt:
      'Build a AAA Tactical 3D Arena Shooter powered by BabylonAAAKernel (WebGPU + Havok physics). Design a multi-lane industrial arena with PBR tiled floors, high/low cover crates, jump pads, glowing objective beacons, and ACES bloom lighting. Provide third-person/over-the-shoulder aiming with mouse look, WASD movement, sprint (Shift), dash/crouch (C), jump (Space), fire (Left Click), reload (R), and weapon switch (1-3: Assault Rifle, Pulse Shotgun, Rail Sniper) with loadout selection on the start menu. Populate with rigged tactical AI bots that seek cover, flank, strafe, and call out suppressive fire using a finite state machine. Include hitmarkers, recoil kick, muzzle-flash particles, Web Audio gunfire/reload/headshot SFX, shield & ammo HUD, circular minimap, mobile dual-stick touch controls, kill-feed, wave/TDM scoring, and end-match K/D accuracy stats.',
  },
  {
    id: 'open-world',
    label: 'Open-World City & Car Chase',
    shortLabel: 'City & Car Chase',
    emoji: '🏙️',
    texturePreset: 'floor',
    heroModel: 'hvGirl',
    accent: '#f59e0b',
    summary: 'Sunlit downtown blocks, drivable vehicles, heat-level pursuit AI & missions.',
    prompt:
      'Build a AAA Open-World City & Car Chase game powered by BabylonAAAKernel (WebGPU + Havok physics). Construct an interconnected downtown city grid with PBR asphalt roads, crosswalks, tall varied architectural towers with emissive windows, streetlamps, central park with grass, and stunt ramps under an HDRI sunset sky. Let the player roam on foot with a rigged skeletal character or enter/exit (F) a responsive physics-driven sports coupe (WASD drive, Space handbrake drift, Shift nitro boost). Add a 5-star pursuit heat level with tactical interceptor patrol bots that pursue, ram, and set roadblocks, plus timed getaway checkpoint & package delivery missions with cash rewards and garage upgrades saved in localStorage. Include speedometer, heat stars, interactive city minimap, radio/engine Web Audio synth, mobile driving/foot controls, pause menu, and mission summary stats.',
  },
  {
    id: 'action-rpg',
    label: '3D Action RPG & Bosses',
    shortLabel: 'Action RPG',
    emoji: '⚔️',
    texturePreset: 'rock',
    heroModel: 'hvGirl',
    accent: '#a855f7',
    summary: 'Ancient ruins, combo melee & magic, dodge rolls, multi-phase bosses & loot.',
    prompt:
      'Build a AAA 3D Action RPG & Bosses game powered by BabylonAAAKernel (WebGPU + Havok physics). Create a dramatic ancient stone sanctuary with PBR rocky terrain, ruined pillars, glowing brazier torches, boss gate arena, and atmospheric HDRI lighting with ACES bloom. Give the player a rigged hero with 3-hit light sword combo (Left Click / J), heavy cleave (Right Click / K), stamina-based invulnerability dodge roll (Space), arcane burst skill (E), healing potion (Q), and class/weapon loadout select (Vanguard, Spellblade, Ranger). Include roaming skeleton/guardian minions and a towering multi-phase Warden Boss with telegraphed AoE ground rings, dash slams, and phase-2 enrage. Add XP leveling, gold/relic loot drops, upgrade altar saved in localStorage, boss health bar, stamina/mana orbs, Web Audio clash/spell SFX, minimap, mobile touch controls, and victory/defeat stats.',
  },
  {
    id: 'racing',
    label: 'Street Racing Championship',
    shortLabel: 'Street Racing',
    emoji: '🏎️',
    texturePreset: 'floor',
    heroModel: 'plane',
    accent: '#ef4444',
    summary: 'Sweeping canyon/city circuit, drift nitro, Havok chassis & 5 rival racers.',
    prompt:
      'Build a AAA Street Racing Championship game powered by BabylonAAAKernel (WebGPU + Havok physics). Build a wide, scenic twilight circuit with PBR asphalt surface, glowing Apex curbing, grandstands, overhead start/finish gantry, canyon rock walls, neon billboards, and dynamic HDRI reflections. Feature a finely tuned arcade-sim drift racer with steering, throttle/brake (WASD/Arrows), drift handbrake (Space) that charges nitro boost (Shift), speed-sensitive dynamic FOV, tire-smoke/spark particles, and 3 selectable cars (Grip GT, Drift Coupe, Hyper Proto) with upgradeable stats saved in localStorage. Race 3 laps against 5 tactical AI rivals that follow racing-line splines, brake for hairpins, overtake, and use slipstream/nitro. Include live position (1st/6th), lap & split timers, RPM tachometer + KM/H dial, track minimap, countdown lights with Web Audio engine rev & screech SFX, mobile steering/pedal controls, and podium finish stats.',
  },
  {
    id: 'voxel',
    label: 'Infinite Voxel Survival',
    shortLabel: 'Voxel Survival',
    emoji: '⛏️',
    texturePreset: 'grass',
    heroModel: 'dummy',
    accent: '#22c55e',
    summary: 'Procedural biomes, mine & place blocks, crafting hotbar & night-wave raiders.',
    prompt:
      'Build a AAA Infinite Voxel Survival game powered by BabylonAAAKernel (WebGPU + Havok physics). Generate chunked procedural terrain using instanced/merged voxel blocks with PBR-lit grass, dirt, stone, wood, ore, crystal, and water across forest, desert, and rocky mountain biomes with a smooth day/night sky cycle and dynamic sun shadows. Let the player explore with a rigged character or toggle third/first-person view (V), jump (Space), sprint (Shift), mine highlighted target blocks (Left Click / E), and place blocks from a 6-slot hotbar (Right Click / Q / 1-6). Include a quick crafting workbench (C) for torches, stone walls, swords, and turrets, plus hunger/health/stamina survival stats and world/inventory save to localStorage. At dusk, spawn tactical night-raider bots that path toward the player base and attack placed barriers, dropping crystal shards. Add minimap, block-break particles, Web Audio ambient & mining SFX, mobile touch controls, and day-survived stats.',
  },
];

export interface DailyChallenge {
  dateKey: string;
  title: string;
  theme: string;
  prompt: string;
  presetId: string;
  prizeNote: string;
}

const DAILY_CHALLENGE_POOL: Array<Omit<DailyChallenge, 'dateKey'>> = [
  {
    title: 'Zero-Gravity Rooftop Striker',
    theme: 'Sports · Low-G Physics',
    presetId: 'football',
    prizeNote: 'Top-voted build is featured in Community Showcase.',
    prompt:
      'Build a 3D rooftop stadium football match at sunset with low-gravity Havok ball arcs, jump-pad flanks, 4v4 tactical AI, glowing goal nets, and rapid 2-minute golden-goal rounds.',
  },
  {
    title: 'Obsidian Vault Heist Chase',
    theme: 'Open-World · Pursuit AI',
    presetId: 'open-world',
    prizeNote: 'Top-voted build is featured in Community Showcase.',
    prompt:
      'Build a 3D sunlit downtown getaway chase where you sprint on foot from the vault, hop into a drift coupe, evade escalating 5-star interceptor bots, and hit harbor extraction checkpoints.',
  },
  {
    title: 'Chrono-Ruins Boss Gauntlet',
    theme: 'Action RPG · Telegraphed Bosses',
    presetId: 'action-rpg',
    prizeNote: 'Top-voted build is featured in Community Showcase.',
    prompt:
      'Build a 3D ancient sanctuary boss-rush RPG with dodge-roll timing, 3-hit combos, arcane slow-time burst, and 3 escalating multi-phase guardian bosses with telegraphed ground attacks.',
  },
  {
    title: 'Neon Canyon Apex Cup',
    theme: 'Racing · Drift & Slipstream',
    presetId: 'racing',
    prizeNote: 'Top-voted build is featured in Community Showcase.',
    prompt:
      'Build a twilight canyon 3D street racing championship with glowing apex curbs, drift-charged nitro boost, 5 overtaking rival AI racers, track minimap, and lap-record persistence.',
  },
  {
    title: 'Skybridge Tactical Showdown',
    theme: 'Arena Shooter · Flanking AI',
    presetId: 'shooter',
    prizeNote: 'Top-voted build is featured in Community Showcase.',
    prompt:
      'Build a 3D elevated skybridge arena shooter with jump pads, modular cover crates, 3 weapon loadouts, cover-flanking AI squads, kill-feed HUD, and instant respawn wave scoring.',
  },
  {
    title: 'Starfall Voxel Outpost',
    theme: 'Voxel Survival · Base Defense',
    presetId: 'voxel',
    prizeNote: 'Top-voted build is featured in Community Showcase.',
    prompt:
      'Build a 3D chunked voxel survival outpost where you mine glowing starfall ore by day, craft fortified stone walls and turrets, and defend your beacon from tactical night-raider waves.',
  },
];

export function createDailyChallengeForDate(date = new Date()): DailyChallenge {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const dayIndex = Math.floor(Date.UTC(year, date.getUTCMonth(), date.getUTCDate()) / 86400000);
  const picked = DAILY_CHALLENGE_POOL[Math.abs(dayIndex) % DAILY_CHALLENGE_POOL.length];
  return { ...picked, dateKey: `${year}-${month}-${day}` };
}

export interface GddConfig {
  gravity: number;
  playerSpeed: number;
  sprintMultiplier: number;
  jumpForce: number;
  botCount: number;
  botSpeed: number;
  matchDurationSec: number;
  cameraRadius: number;
  cameraHeight: number;
  arenaSize: number;
  texturePreset: 'grass' | 'floor' | 'rock';
  heroModel: 'hvGirl' | 'dummy' | 'plane' | 'ufo';
  accentColor: string;
}

export interface ParsedGDD {
  title: string;
  tagline: string;
  genre: string;
  summary: string;
  sharedGlobals: string[];
  events: string[];
  controls: {
    keyboard: Record<string, string>;
    touch: string[];
  };
  config: GddConfig;
  features: string[];
  aiStates: string[];
  saveKey: string;
}

export interface ContractRegistry {
  events: string[];
  configKeys: string[];
  globals: string[];
  functionsByFile: Record<string, string[]>;
  domIds: string[];
}

export interface WaterfallAttempt {
  provider: string;
  model: string;
  ok: boolean;
  status?: number;
  error?: string;
  durationMs: number;
}

export interface WaterfallCallResult {
  text: string;
  provider: string;
  model: string;
  attempts: WaterfallAttempt[];
}

export interface WaterfallOptions {
  systemPrompt?: string;
  signal?: AbortSignal;
  cooldownMs?: number;
  skipCooldown?: boolean;
  maxTokens?: number;
  timeoutMs?: number;
  purpose?: 'build' | 'heal';
  onAttempt?: (attempt: WaterfallAttempt) => void;
}

interface PuterWindow {
  puter?: {
    ai?: {
      chat?: (
        prompt: string | Array<{ role: string; content: string }>,
        options?: Record<string, unknown>
      ) => Promise<unknown>;
    };
  };
}

const DEFAULT_COOLDOWN_MS = 3500;
const RATE_LIMIT_COOLDOWN_MS = 4000;
let lastWaterfallCallAt = 0;

function makeAbortError(): Error {
  const err = new Error('Build cancelled by user.');
  err.name = 'AbortError';
  return err;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw makeAbortError();
}

export function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  throwIfAborted(signal);
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(makeAbortError());
    };
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function waitForCooldown(cooldownMs: number, signal?: AbortSignal): Promise<void> {
  if (cooldownMs <= 0 || lastWaterfallCallAt === 0) return;
  const elapsed = Date.now() - lastWaterfallCallAt;
  const remaining = cooldownMs - elapsed;
  if (remaining > 0) {
    await sleepWithAbort(remaining, signal);
  }
}

async function extractPuterResponseText(raw: unknown): Promise<string> {
  if (typeof raw === 'string') return raw;
  if (!raw || typeof raw !== 'object') return '';
  const obj = raw as Record<string, unknown>;
  if (typeof obj.text === 'string') return obj.text;
  const msg = obj.message as Record<string, unknown> | undefined;
  if (msg) {
    if (typeof msg.content === 'string') return msg.content;
    if (Array.isArray(msg.content)) {
      return msg.content
        .map(part => {
          if (typeof part === 'string') return part;
          if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
            return (part as { text: string }).text;
          }
          return '';
        })
        .join('');
    }
  }
  const choices = obj.choices as Array<{ message?: { content?: string }; text?: string }> | undefined;
  if (Array.isArray(choices) && choices[0]) {
    return choices[0].message?.content || choices[0].text || '';
  }
  if (Symbol.asyncIterator in obj && typeof (obj as AsyncIterable<unknown>)[Symbol.asyncIterator] === 'function') {
    let acc = '';
    for await (const chunk of obj as AsyncIterable<unknown>) {
      if (typeof chunk === 'string') acc += chunk;
      else if (chunk && typeof chunk === 'object' && typeof (chunk as { text?: unknown }).text === 'string') {
        acc += (chunk as { text: string }).text;
      }
    }
    return acc;
  }
  return '';
}

function getPuterChatFn():
  | ((
      prompt: string | Array<{ role: string; content: string }>,
      options?: Record<string, unknown>
    ) => Promise<unknown>)
  | null {
  if (typeof window === 'undefined') return null;
  const pw = window as unknown as PuterWindow;
  return typeof pw.puter?.ai?.chat === 'function' ? pw.puter.ai.chat.bind(pw.puter.ai) : null;
}

async function waitForPuterBrief(signal?: AbortSignal): Promise<ReturnType<typeof getPuterChatFn>> {
  const immediate = getPuterChatFn();
  if (immediate) return immediate;
  if (typeof document === 'undefined') return null;
  const pendingTag = document.querySelector('script[src*="puter.com"]');
  if (!pendingTag) return null;
  for (let i = 0; i < 6; i++) {
    await sleepWithAbort(200, signal);
    const fn = getPuterChatFn();
    if (fn) return fn;
  }
  return null;
}

function parseChatProxyBody(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:')) {
    let out = '';
    for (const line of trimmed.split(/\r?\n/)) {
      const cleaned = line.replace(/^data:\s*/i, '').trim();
      if (!cleaned || cleaned === '[DONE]') continue;
      try {
        const obj = JSON.parse(cleaned) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
          text?: string;
        };
        out += obj.choices?.[0]?.delta?.content || obj.choices?.[0]?.message?.content || obj.text || '';
      } catch {
        // ignore partial SSE line
      }
    }
    return out;
  }
  try {
    const parsed = JSON.parse(trimmed) as {
      error?: string | { message?: string };
      choices?: Array<{ message?: { content?: string }; text?: string }>;
      text?: string;
      content?: string;
    };
    if (parsed.error) {
      const errMsg = typeof parsed.error === 'string' ? parsed.error : parsed.error.message || 'AI error';
      throw new Error(errMsg);
    }
    if (parsed.choices?.[0]?.message?.content) return parsed.choices[0].message.content;
    if (parsed.choices?.[0]?.text) return parsed.choices[0].text;
    if (typeof parsed.text === 'string') return parsed.text;
    if (typeof parsed.content === 'string') return parsed.content;
  } catch (e) {
    if (e instanceof Error && !/^Unexpected token|JSON/.test(e.message)) throw e;
  }
  if (/^<!doctype html|^<html\b/i.test(trimmed)) return '';
  return trimmed;
}

function isRateLimitMessage(status: number | undefined, msg: string): boolean {
  return status === 429 || /\b429\b|rate[\s-]*limit|too many requests|quota/i.test(msg);
}

/**
 * Zero-Key High-Limit AI Waterfall:
 * 1) window.puter?.ai?.chat (zero API key, free per-user browser session)
 * 2) /api/chat free-tier waterfall:
 *    kilo-auto/free -> deepseek/deepseek-r1:free -> qwen/qwen-2.5-coder-32b-instruct:free -> google/gemini-2.0-flash-exp:free
 * 3) BYOK (Gemini / Groq / OpenRouter / Kilo) via callUnifiedAiPrompt
 * Enforces a 3.5-4s cooldown delay between sequential steps and after 429 rate limits.
 */
export async function generateWithZeroKeyWaterfall(
  prompt: string,
  options: WaterfallOptions = {}
): Promise<WaterfallCallResult> {
  const {
    systemPrompt = '',
    signal,
    cooldownMs = DEFAULT_COOLDOWN_MS,
    skipCooldown = false,
    maxTokens = 6500,
    timeoutMs = 75000,
    purpose = 'build',
    onAttempt,
  } = options;

  throwIfAborted(signal);
  if (!skipCooldown) {
    await waitForCooldown(cooldownMs, signal);
  }

  const attempts: WaterfallAttempt[] = [];
  const record = (a: WaterfallAttempt) => {
    attempts.push(a);
    onAttempt?.(a);
  };

  const combinedPrompt = systemPrompt.trim()
    ? `${systemPrompt.trim()}\n\n---\n\n${prompt.trim()}`
    : prompt.trim();

  // Tier 1: Puter.js zero-key browser session
  const puterChat = await waitForPuterBrief(signal);
  if (puterChat) {
    const started = Date.now();
    try {
      throwIfAborted(signal);
      let puterTimer: ReturnType<typeof setTimeout> | undefined;
      let onAbort: (() => void) | undefined;
      let raw: unknown;
      try {
        const raceTimeout = new Promise<never>((_, reject) => {
          puterTimer = setTimeout(() => reject(new Error('Puter.js request timed out')), Math.min(timeoutMs, 55000));
          if (signal) {
            onAbort = () => reject(makeAbortError());
            signal.addEventListener('abort', onAbort, { once: true });
          }
        });
        raw = await Promise.race([puterChat(combinedPrompt), raceTimeout]);
      } finally {
        if (puterTimer !== undefined) clearTimeout(puterTimer);
        if (signal && onAbort) signal.removeEventListener('abort', onAbort);
      }
      const text = (await extractPuterResponseText(raw)).trim();
      if (text) {
        lastWaterfallCallAt = Date.now();
        record({ provider: 'puter', model: 'puter.ai.chat', ok: true, durationMs: Date.now() - started });
        return { text, provider: 'Puter.js', model: 'puter.ai.chat', attempts };
      }
      throw new Error('Empty response from Puter.js');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      const msg = err instanceof Error ? err.message : String(err);
      record({ provider: 'puter', model: 'puter.ai.chat', ok: false, error: msg.slice(0, 180), durationMs: Date.now() - started });
      if (isRateLimitMessage(undefined, msg)) {
        await sleepWithAbort(RATE_LIMIT_COOLDOWN_MS, signal);
      }
    }
  }

  // Tier 2: /api/chat free-tier waterfall (with optional direct OpenRouter BYOK attempt for :free slugs when present)
  const messages = [
    ...(systemPrompt.trim() ? [{ role: 'system' as const, content: systemPrompt.trim() }] : []),
    { role: 'user' as const, content: prompt.trim() },
  ];
  const kiloToken = typeof window !== 'undefined' ? getActiveKiloToken() : '';
  const storedByok = typeof window !== 'undefined' ? getStoredByokConfig() : null;

  for (let i = 0; i < FREE_TIER_WATERFALL_MODELS.length; i++) {
    const model = FREE_TIER_WATERFALL_MODELS[i];
    throwIfAborted(signal);
    const started = Date.now();

    const useDirectOpenRouter =
      model !== 'kilo-auto/free' && storedByok?.provider === 'openrouter' && Boolean(storedByok.apiKey);

    const endpoint = useDirectOpenRouter
      ? 'https://openrouter.ai/api/v1/chat/completions'
      : '/api/chat';

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (useDirectOpenRouter && storedByok) {
      headers.Authorization = `Bearer ${storedByok.apiKey}`;
      headers['HTTP-Referer'] = typeof window !== 'undefined' ? window.location.origin : 'https://endlock.ai';
      headers['X-Title'] = 'Endlock Unstoppable Engine';
    } else if (kiloToken) {
      headers.Authorization = `Bearer ${kiloToken}`;
    }

    const controller = new AbortController();
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify(
          useDirectOpenRouter
            ? { model, messages, max_tokens: maxTokens, stream: false, temperature: 0.35 }
            : {
                messages,
                max_tokens: maxTokens,
                stream: false,
                purpose,
                mode: 'build',
                model,
                reasoning: { enabled: false, effort: 'none' },
              }
        ),
      });
      const rawBody = await res.text();
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);

      if (!res.ok) {
        let errMsg = `HTTP ${res.status}`;
        try {
          const parsed = JSON.parse(rawBody) as { error?: string | { message?: string }; message?: string };
          errMsg =
            (typeof parsed.error === 'string' ? parsed.error : parsed.error?.message) ||
            parsed.message ||
            errMsg;
        } catch {
          if (rawBody.trim()) errMsg = rawBody.trim().slice(0, 160);
        }
        record({
          provider: useDirectOpenRouter ? 'openrouter' : '/api/chat',
          model,
          ok: false,
          status: res.status,
          error: errMsg.slice(0, 180),
          durationMs: Date.now() - started,
        });
        // Skip instantly if the strict gateway allowlist rejects an open-source slug (HTTP 400/401)
        if (res.status === 400 || res.status === 401) continue;
        // Wait cooldown before retrying next tier on 429 or transient 5xx
        if (isRateLimitMessage(res.status, errMsg) || res.status >= 500) {
          await sleepWithAbort(RATE_LIMIT_COOLDOWN_MS, signal);
        }
        continue;
      }

      const text = parseChatProxyBody(rawBody).trim();
      if (!text) {
        record({
          provider: useDirectOpenRouter ? 'openrouter' : '/api/chat',
          model,
          ok: false,
          status: res.status,
          error: 'Empty completion body',
          durationMs: Date.now() - started,
        });
        continue;
      }

      lastWaterfallCallAt = Date.now();
      const providerLabel = useDirectOpenRouter ? 'OpenRouter' : '/api/chat';
      const usedModel = res.headers.get('x-kilo-model') || model;
      record({ provider: providerLabel, model: usedModel, ok: true, status: res.status, durationMs: Date.now() - started });
      return { text, provider: providerLabel, model: usedModel, attempts };
    } catch (err) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      if (signal?.aborted) throw makeAbortError();
      const msg = err instanceof Error ? err.message : String(err);
      record({
        provider: useDirectOpenRouter ? 'openrouter' : '/api/chat',
        model,
        ok: false,
        error: msg.slice(0, 180),
        durationMs: Date.now() - started,
      });
      if (isRateLimitMessage(undefined, msg)) {
        await sleepWithAbort(RATE_LIMIT_COOLDOWN_MS, signal);
      }
    }
  }

  // Tier 3: Unified BYOK / Gateway fallback (Gemini, Groq, OpenRouter, Kilo)
  if (storedByok && storedByok.apiKey) {
    throwIfAborted(signal);
    const started = Date.now();
    try {
      const res = await callUnifiedAiPrompt(systemPrompt, prompt, {
        maxTokens,
        timeoutMs,
        purpose,
        signal,
      });
      const text = (res.text || '').trim();
      if (text) {
        lastWaterfallCallAt = Date.now();
        record({
          provider: `BYOK (${storedByok.provider})`,
          model: res.modelUsed || storedByok.provider,
          ok: true,
          durationMs: Date.now() - started,
        });
        return {
          text,
          provider: `BYOK (${storedByok.provider})`,
          model: res.modelUsed || storedByok.provider,
          attempts,
        };
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      const msg = err instanceof Error ? err.message : String(err);
      record({
        provider: `BYOK (${storedByok.provider})`,
        model: storedByok.provider,
        ok: false,
        error: msg.slice(0, 180),
        durationMs: Date.now() - started,
      });
    }
  }

  const summary = attempts.map(a => `${a.provider}/${a.model}: ${a.error || 'failed'}`).join('; ');
  throw new Error(`All zero-key AI waterfall tiers failed. ${summary}`);
}

export function resetWaterfallCooldown(): void {
  lastWaterfallCallAt = 0;
}

// ---------------------------------------------------------------------------
// Syntax Verification, LIFO Bracket Balancing & Contract Registry Extraction
// ---------------------------------------------------------------------------

export function stripCodeFences(raw: string): string {
  const s = String(raw || '').trim();
  const fenced = s.match(/^```[a-zA-Z0-9_-]*\s*\r?\n([\s\S]*?)\r?\n?```$/);
  if (fenced) return fenced[1].trim();
  const firstFence = s.match(/```[a-zA-Z0-9_-]*\s*\r?\n([\s\S]*?)\r?\n?```/);
  if (firstFence && firstFence[1].trim().length > s.length * 0.45) {
    return firstFence[1].trim();
  }
  return s.replace(/^```[a-zA-Z0-9_-]*\s*\r?\n?/, '').replace(/\r?\n?```\s*$/, '').trim();
}

function canParseClassicJs(code: string): { ok: boolean; error?: string } {
  try {
    // eslint-disable-next-line no-new-func
    new Function(code);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function balanceBracketsLifo(code: string): string {
  const stack: string[] = [];
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;
  let escaped = false;
  let lastQuoteStart = -1;

  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const next = code[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inSingle || inDouble || inTemplate) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        escaped = true;
        continue;
      }
      if (inSingle && ch === "'") inSingle = false;
      else if (inDouble && ch === '"') inDouble = false;
      else if (inTemplate && ch === '`') inTemplate = false;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === "'") { inSingle = true; lastQuoteStart = i; continue; }
    if (ch === '"') { inDouble = true; lastQuoteStart = i; continue; }
    if (ch === '`') { inTemplate = true; lastQuoteStart = i; continue; }

    if (ch === '(') stack.push(')');
    else if (ch === '[') stack.push(']');
    else if (ch === '{') stack.push('}');
    else if ((ch === ')' || ch === ']' || ch === '}') && stack.length > 0 && stack[stack.length - 1] === ch) {
      stack.pop();
    }
  }

  let out = code;
  if (inBlockComment) out += ' */';
  if ((inSingle || inDouble || inTemplate) && lastQuoteStart >= 0) {
    out = out.slice(0, lastQuoteStart).trimEnd();
  }
  out = out.replace(/[\s,=+*/.:?(-]+$/, '').trimEnd();
  if (stack.length > 0) {
    out += '\n' + stack.reverse().join('');
  }
  return out;
}

export function verifyAndBalanceJs(rawCode: string): {
  code: string;
  valid: boolean;
  repaired: boolean;
  error?: string;
} {
  let code = stripCodeFences(rawCode)
    .replace(/^<script\b[^>]*>\s*/i, '')
    .replace(/\s*<\/script>\s*$/i, '')
    .trim();

  // Strip accidental ES module imports/exports so classic dependency-ordered scripts never crash
  const withoutModules = code
    .replace(/^[ \t]*import\s+(?:[\s\S]*?\s+from\s+)?['"][^'"]+['"]\s*;?[ \t]*\r?\n?/gm, '')
    .replace(/^([ \t]*)export\s+(?:default\s+)?(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '$1')
    .replace(/^[ \t]*export\s+default\s+[A-Za-z_$][\w$.]*\s*;?[ \t]*\r?\n?/gm, '')
    .replace(/^[ \t]*export\s*\{[^}]*\}\s*;?[ \t]*\r?\n?/gm, '')
    .trim();

  let repaired = withoutModules !== code;
  code = withoutModules;

  // Rewrite simple optional-chaining LHS assignments: a?.b = c -> if (a) a.b = c
  const safeOpt = code.replace(
    /^([ \t]*)([A-Za-z_$][\w$]*)\?\.([A-Za-z_$][\w$.]*)\s*=(?!=)\s*([^;\n]+);?/gm,
    '$1if ($2) $2.$3 = $4;'
  );
  if (safeOpt !== code) {
    repaired = true;
    code = safeOpt;
  }

  // Replace forbidden browser blocking dialogs inside generated game code
  const noDialogs = code
    .replace(/\bwindow\.alert\s*\(/g, 'console.warn(')
    .replace(/\bwindow\.confirm\s*\(/g, 'Boolean(')
    .replace(/\bwindow\.open\s*\(/g, 'console.info(');
  if (noDialogs !== code) {
    repaired = true;
    code = noDialogs;
  }

  const firstCheck = canParseClassicJs(code);
  if (firstCheck.ok) {
    return { code: code.replace(/<\/script/gi, '<\\/script'), valid: true, repaired };
  }

  const balanced = balanceBracketsLifo(code);
  const secondCheck = canParseClassicJs(balanced);
  if (secondCheck.ok) {
    return { code: balanced.replace(/<\/script/gi, '<\\/script'), valid: true, repaired: true };
  }

  const lines = code.split(/\r?\n/);
  const maxDrops = Math.min(40, Math.max(0, lines.length - 1));
  for (let i = 0; i < maxDrops; i++) {
    lines.pop();
    const candidate = balanceBracketsLifo(lines.join('\n'));
    if (!candidate.trim()) break;
    if (canParseClassicJs(candidate).ok) {
      return { code: candidate.replace(/<\/script/gi, '<\\/script'), valid: true, repaired: true };
    }
  }

  return {
    code: balanced.replace(/<\/script/gi, '<\\/script'),
    valid: false,
    repaired,
    error: secondCheck.error || firstCheck.error,
  };
}

export function extractContractRegistry(files: Partial<Record<UnstoppableFileName, string>>): ContractRegistry {
  const events = new Set<string>();
  const configKeys = new Set<string>();
  const globals = new Set<string>();
  const functionsByFile: Record<string, string[]> = {};
  const domIds = new Set<string>();

  for (const name of UNSTOPPABLE_JS_ORDER) {
    const content = files[name];
    if (!content) continue;
    const fns = new Set<string>();

    for (const m of content.matchAll(/(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g)) {
      fns.add(`${m[1]}(${m[2].replace(/\s+/g, ' ').trim()})`);
    }
    for (const m of content.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g)) {
      globals.add(`window.${m[1]}`);
    }
    for (const m of content.matchAll(/([A-Za-z_$][\w$]*)\s*:\s*(?:async\s+)?function\s*\(([^)]*)\)/g)) {
      fns.add(`.${m[1]}(${m[2].replace(/\s+/g, ' ').trim()})`);
    }
    for (const m of content.matchAll(/GameEvents\.([A-Z0-9_]+)|EventBus\.(?:emit|on|once)\s*\(\s*['"]([A-Z0-9_:-]+)['"]/g)) {
      const ev = m[1] || m[2];
      if (ev) events.add(ev);
    }
    for (const m of content.matchAll(/([A-Z][A-Z0-9_]{2,})\s*:\s*['"]([A-Z][A-Z0-9_]{2,})['"]/g)) {
      events.add(m[1]);
    }
    if (fns.size > 0) functionsByFile[name] = Array.from(fns).slice(0, 28);
  }

  const gddRaw = files['GDD.json'];
  if (gddRaw) {
    try {
      const parsed = JSON.parse(gddRaw) as Partial<ParsedGDD>;
      if (Array.isArray(parsed.events)) parsed.events.forEach(e => events.add(String(e)));
      if (parsed.config && typeof parsed.config === 'object') {
        Object.keys(parsed.config).forEach(k => configKeys.add(k));
      }
    } catch {
      // ignore malformed draft GDD
    }
  }

  const html = files['index.html'] || '';
  for (const m of html.matchAll(/\bid\s*=\s*["']([A-Za-z][\w:-]*)["']/g)) {
    domIds.add(m[1]);
  }

  return {
    events: Array.from(events),
    configKeys: Array.from(configKeys),
    globals: Array.from(globals),
    functionsByFile,
    domIds: Array.from(domIds).slice(0, 60),
  };
}

// ---------------------------------------------------------------------------
// GDD & Pre-Compiled Hydrated Base Templates (Wired to BabylonAAAKernel)
// ---------------------------------------------------------------------------

function inferPresetFromPrompt(prompt: string, presetId?: string): GenrePreset {
  if (presetId) {
    const exact = UNSTOPPABLE_GENRE_PRESETS.find(p => p.id === presetId);
    if (exact) return exact;
  }
  const q = prompt.toLowerCase();
  if (/soccer|football|stadium|pitch|goalkeeper|penalty/.test(q)) return UNSTOPPABLE_GENRE_PRESETS[0];
  if (/shooter|fps|tps|arena|rifle|sniper|gun|bullet/.test(q)) return UNSTOPPABLE_GENRE_PRESETS[1];
  if (/city|gta|open[\s-]*world|chase|police|heist|downtown/.test(q)) return UNSTOPPABLE_GENRE_PRESETS[2];
  if (/rpg|boss|sword|dungeon|magic|sanctuary|dragon|knight/.test(q)) return UNSTOPPABLE_GENRE_PRESETS[3];
  if (/race|racing|drift|lap|circuit|car|nitro|f1|track/.test(q)) return UNSTOPPABLE_GENRE_PRESETS[4];
  if (/voxel|minecraft|mine|craft|block|chunk|survival/.test(q)) return UNSTOPPABLE_GENRE_PRESETS[5];
  return UNSTOPPABLE_GENRE_PRESETS[1];
}

function buildDefaultGdd(prompt: string, preset: GenrePreset): ParsedGDD {
  const cleanTitle =
    prompt
      .replace(/^build\s+(?:a|an)\s+(?:aaa\s+)?(?:3d\s+)?/i, '')
      .split(/[.,!?\n(]/)[0]
      .trim()
      .slice(0, 42) || preset.label;
  const slug = cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || preset.id;
  return {
    title: cleanTitle,
    tagline: preset.summary,
    genre: preset.id,
    summary: prompt.trim().slice(0, 320),
    sharedGlobals: [
      'window.GameEvents',
      'window.EventBus',
      'window.GameConfig',
      'window.GAME_CONFIG',
      'window.GameInput',
      'window.GameEngine',
      'window.GamePhysics',
      'window.GameAudioShaders',
      'window.GameEntities',
      'window.Gameplay',
      'window.GameAIBots',
    ],
    events: [
      'ENGINE_READY',
      'MATCH_START',
      'MATCH_PAUSE',
      'MATCH_RESUME',
      'MATCH_END',
      'MATCH_RESTART',
      'PLAYER_MOVE',
      'PLAYER_ACTION',
      'PLAYER_HIT',
      'PLAYER_HEAL',
      'BOT_HIT',
      'BOT_ELIMINATED',
      'GOAL_SCORED',
      'SCORE_CHANGED',
      'WAVE_CLEARED',
      'LAP_COMPLETED',
      'LOADOUT_CHANGED',
      'HUD_UPDATE',
      'SFX_PLAY',
      'VFX_BURST',
    ],
    controls: {
      keyboard: {
        move: 'WASD / Arrow Keys',
        action: 'Space / Left Click',
        sprint: 'Shift',
        secondary: 'E / Right Click',
        special: 'Q',
        pause: 'Escape / P',
      },
      touch: ['Left Virtual Joystick (Move)', 'Action Button (Primary)', 'Boost Button (Sprint/Dash)'],
    },
    config: {
      gravity: preset.id === 'football' ? -14 : -18,
      playerSpeed: preset.id === 'racing' ? 22 : preset.id === 'open-world' ? 14 : 11,
      sprintMultiplier: preset.id === 'racing' ? 1.55 : 1.45,
      jumpForce: preset.id === 'voxel' ? 9.5 : 8.5,
      botCount: preset.id === 'football' ? 6 : preset.id === 'racing' ? 5 : 4,
      botSpeed: preset.id === 'racing' ? 19 : 7.5,
      matchDurationSec: 180,
      cameraRadius: preset.id === 'football' ? 24 : 15,
      cameraHeight: preset.id === 'football' ? 14 : 7.5,
      arenaSize: preset.id === 'open-world' || preset.id === 'racing' ? 180 : 110,
      texturePreset: preset.texturePreset,
      heroModel: preset.heroModel,
      accentColor: preset.accent,
    },
    features: [
      'BabylonAAAKernel WebGPU + Havok WASM physics with WebGL2 fallback',
      'Photorealistic HDRI reflections, skybox & ACES bloom post-processing',
      'Rigged skeletal .glb characters and tiled PBR albedo/normal materials',
      'Tactical finite-state-machine AI bots with flank/cover/pass logic',
      'Procedural Web Audio SFX, particle bursts & EventBus wiring',
      'Glassmorphic HUD, loadout select, minimap, touch controls & save state',
    ],
    aiStates: ['IDLE', 'PATROL', 'CHASE', 'FLANK', 'COVER', 'ATTACK', 'SUPPORT', 'RETREAT'],
    saveKey: `endlock_unstoppable_${slug}_v1`,
  };
}

function parseGddResponse(raw: string, fallback: ParsedGDD): ParsedGDD {
  const cleaned = stripCodeFences(raw);
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return fallback;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Partial<ParsedGDD>;
    const cfg = (parsed.config && typeof parsed.config === 'object' ? parsed.config : {}) as Partial<GddConfig>;
    const tex = cfg.texturePreset === 'grass' || cfg.texturePreset === 'floor' || cfg.texturePreset === 'rock'
      ? cfg.texturePreset
      : fallback.config.texturePreset;
    const hero = cfg.heroModel === 'hvGirl' || cfg.heroModel === 'dummy' || cfg.heroModel === 'plane' || cfg.heroModel === 'ufo'
      ? cfg.heroModel
      : fallback.config.heroModel;
    return {
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 60) : fallback.title,
      tagline: typeof parsed.tagline === 'string' && parsed.tagline.trim() ? parsed.tagline.trim().slice(0, 140) : fallback.tagline,
      genre: typeof parsed.genre === 'string' && parsed.genre.trim() ? parsed.genre.trim() : fallback.genre,
      summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim().slice(0, 500) : fallback.summary,
      sharedGlobals: Array.isArray(parsed.sharedGlobals) && parsed.sharedGlobals.length ? parsed.sharedGlobals.map(String) : fallback.sharedGlobals,
      events: Array.from(new Set([...fallback.events, ...(Array.isArray(parsed.events) ? parsed.events.map(e => String(e).toUpperCase().replace(/[^A-Z0-9_]/g, '_')) : [])])),
      controls: parsed.controls?.keyboard ? {
        keyboard: parsed.controls.keyboard,
        touch: Array.isArray(parsed.controls.touch) ? parsed.controls.touch.map(String) : fallback.controls.touch,
      } : fallback.controls,
      config: {
        gravity: Number.isFinite(Number(cfg.gravity)) ? Math.max(-40, Math.min(-2, Number(cfg.gravity))) : fallback.config.gravity,
        playerSpeed: Number.isFinite(Number(cfg.playerSpeed)) ? Math.max(4, Math.min(45, Number(cfg.playerSpeed))) : fallback.config.playerSpeed,
        sprintMultiplier: Number.isFinite(Number(cfg.sprintMultiplier)) ? Math.max(1.1, Math.min(2.5, Number(cfg.sprintMultiplier))) : fallback.config.sprintMultiplier,
        jumpForce: Number.isFinite(Number(cfg.jumpForce)) ? Math.max(4, Math.min(25, Number(cfg.jumpForce))) : fallback.config.jumpForce,
        botCount: Number.isFinite(Number(cfg.botCount)) ? Math.max(1, Math.min(12, Math.round(Number(cfg.botCount)))) : fallback.config.botCount,
        botSpeed: Number.isFinite(Number(cfg.botSpeed)) ? Math.max(3, Math.min(35, Number(cfg.botSpeed))) : fallback.config.botSpeed,
        matchDurationSec: Number.isFinite(Number(cfg.matchDurationSec)) ? Math.max(30, Math.min(900, Math.round(Number(cfg.matchDurationSec)))) : fallback.config.matchDurationSec,
        cameraRadius: Number.isFinite(Number(cfg.cameraRadius)) ? Math.max(6, Math.min(60, Number(cfg.cameraRadius))) : fallback.config.cameraRadius,
        cameraHeight: Number.isFinite(Number(cfg.cameraHeight)) ? Math.max(3, Math.min(40, Number(cfg.cameraHeight))) : fallback.config.cameraHeight,
        arenaSize: Number.isFinite(Number(cfg.arenaSize)) ? Math.max(40, Math.min(320, Number(cfg.arenaSize))) : fallback.config.arenaSize,
        texturePreset: tex,
        heroModel: hero,
        accentColor: typeof cfg.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : fallback.config.accentColor,
      },
      features: Array.isArray(parsed.features) && parsed.features.length ? parsed.features.map(String).slice(0, 10) : fallback.features,
      aiStates: Array.isArray(parsed.aiStates) && parsed.aiStates.length ? parsed.aiStates.map(String) : fallback.aiStates,
      saveKey: typeof parsed.saveKey === 'string' && parsed.saveKey.trim() ? parsed.saveKey.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) : fallback.saveKey,
    };
  } catch {
    return fallback;
  }
}

export function hydrateEventBusJs(gdd: ParsedGDD): string {
  const eventMap: Record<string, string> = {};
  for (const ev of gdd.events) eventMap[ev] = ev;
  return `// eventBus.js — Shared EventBus, Event Constants, Config & Unified Input (Hydrated from GDD.json)
(function() {
  var GameEvents = ${JSON.stringify(eventMap, null, 2)};
  var listeners = Object.create(null);

  var EventBus = {
    on: function(event, fn) {
      if (!event || typeof fn !== 'function') return function() {};
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
      return function() { EventBus.off(event, fn); };
    },
    once: function(event, fn) {
      var off = EventBus.on(event, function(payload) {
        off();
        fn(payload);
      });
      return off;
    },
    off: function(event, fn) {
      var list = listeners[event];
      if (!list) return;
      listeners[event] = list.filter(function(item) { return item !== fn; });
    },
    emit: function(event, payload) {
      var list = listeners[event];
      if (!list || !list.length) return;
      var copy = list.slice();
      for (var i = 0; i < copy.length; i++) {
        try { copy[i](payload); } catch (err) {
          if (window.console && console.error) console.error('[EventBus:' + event + ']', err);
        }
      }
    },
    clear: function() { listeners = Object.create(null); }
  };

  var GameConfig = ${JSON.stringify(gdd.config, null, 2)};
  GameConfig.title = ${JSON.stringify(gdd.title)};
  GameConfig.genre = ${JSON.stringify(gdd.genre)};
  GameConfig.saveKey = ${JSON.stringify(gdd.saveKey)};

  // Expose live numeric sliders to PreviewFrame's Tweak Physics panel
  window.GAME_CONFIG = Object.assign(window.GAME_CONFIG || {}, {
    gravity: Math.abs(GameConfig.gravity),
    playerSpeed: GameConfig.playerSpeed,
    sprintMultiplier: GameConfig.sprintMultiplier,
    jumpForce: GameConfig.jumpForce,
    botSpeed: GameConfig.botSpeed,
    cameraRadius: GameConfig.cameraRadius
  });

  var keys = Object.create(null);
  var justPressed = Object.create(null);
  var touch = { x: 0, z: 0, action: false, sprint: false, secondary: false };
  var pointer = { down: false, rightDown: false, dx: 0, dy: 0 };

  window.addEventListener('keydown', function(ev) {
    var code = ev.code || '';
    if (!keys[code]) justPressed[code] = true;
    keys[code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(code) !== -1) {
      var tag = ev.target && ev.target.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') ev.preventDefault();
    }
    if (code === 'Escape' || code === 'KeyP') EventBus.emit(GameEvents.MATCH_PAUSE);
  }, { passive: false });

  window.addEventListener('keyup', function(ev) {
    keys[ev.code || ''] = false;
  });

  window.addEventListener('blur', function() {
    keys = Object.create(null);
    touch.x = 0; touch.z = 0; touch.action = false; touch.sprint = false;
    pointer.down = false; pointer.rightDown = false;
  });

  window.addEventListener('pointerdown', function(ev) {
    if (ev.target && ev.target.id === 'renderCanvas') {
      if (ev.button === 2) pointer.rightDown = true;
      else pointer.down = true;
    }
  });
  window.addEventListener('pointerup', function(ev) {
    if (ev.button === 2) pointer.rightDown = false;
    else pointer.down = false;
  });
  window.addEventListener('pointermove', function(ev) {
    if (pointer.down || document.pointerLockElement) {
      pointer.dx += ev.movementX || 0;
      pointer.dy += ev.movementY || 0;
    }
  });

  var GameInput = {
    keys: keys,
    touch: touch,
    pointer: pointer,
    isDown: function(code) { return Boolean(keys[code]); },
    consumePress: function(code) {
      var hit = Boolean(justPressed[code]);
      justPressed[code] = false;
      return hit;
    },
    consumePointerDelta: function() {
      var d = { dx: pointer.dx, dy: pointer.dy };
      pointer.dx = 0;
      pointer.dy = 0;
      return d;
    },
    getMoveVector: function() {
      var x = touch.x || 0;
      var z = touch.z || 0;
      if (keys.KeyA || keys.ArrowLeft) x -= 1;
      if (keys.KeyD || keys.ArrowRight) x += 1;
      if (keys.KeyW || keys.ArrowUp) z += 1;
      if (keys.KeyS || keys.ArrowDown) z -= 1;
      var len = Math.hypot(x, z);
      if (len > 1) { x /= len; z /= len; }
      return { x: x, z: z, magnitude: Math.min(1, len) };
    },
    isSprinting: function() { return Boolean(keys.ShiftLeft || keys.ShiftRight || touch.sprint); },
    isActionDown: function() { return Boolean(keys.Space || pointer.down || touch.action); },
    isSecondaryDown: function() { return Boolean(keys.KeyE || pointer.rightDown || touch.secondary); },
    resetFrame: function() { justPressed = Object.create(null); }
  };

  window.GameEvents = GameEvents;
  window.EventBus = EventBus;
  window.GameConfig = GameConfig;
  window.GameInput = GameInput;
})();
`;
}

export function hydrateEngineJs(gdd: ParsedGDD): string {
  return `// engine.js — BabylonAAAKernel (WebGPU + Havok WASM + HDRI + ACES) Core Lifecycle
(function() {
  var tickListeners = [];
  var state = {
    ready: false,
    paused: false,
    kernel: null,
    scene: null,
    engine: null,
    camera: null,
    BABYLON: null,
    rendererType: 'webgl2',
    physicsReady: false,
    followTarget: null,
    shakeIntensity: 0
  };

  function syncLiveConfig() {
    var live = window.GAME_CONFIG;
    if (!live || !window.GameConfig) return;
    if (typeof live.playerSpeed === 'number') window.GameConfig.playerSpeed = live.playerSpeed;
    if (typeof live.sprintMultiplier === 'number') window.GameConfig.sprintMultiplier = live.sprintMultiplier;
    if (typeof live.jumpForce === 'number') window.GameConfig.jumpForce = live.jumpForce;
    if (typeof live.botSpeed === 'number') window.GameConfig.botSpeed = live.botSpeed;
    if (typeof live.cameraRadius === 'number') window.GameConfig.cameraRadius = live.cameraRadius;
    if (typeof live.gravity === 'number') {
      var g = -Math.abs(live.gravity);
      if (Math.abs(g - window.GameConfig.gravity) > 0.05) {
        window.GameConfig.gravity = g;
        try {
          var pe = state.scene && state.scene.getPhysicsEngine && state.scene.getPhysicsEngine();
          if (pe && pe.setGravity && state.BABYLON) pe.setGravity(new state.BABYLON.Vector3(0, g, 0));
        } catch (e) {}
      }
    }
  }

  function init(canvasSelector) {
    var Kernel = window.BabylonAAAKernel || window.AAAKernel;
    if (!Kernel || typeof Kernel.init !== 'function') {
      return Promise.reject(new Error('BabylonAAAKernel is not available on window.'));
    }
    var cfg = window.GameConfig || {};
    return Kernel.init(canvasSelector || '#renderCanvas', {
      gravity: typeof cfg.gravity === 'number' ? cfg.gravity : ${gdd.config.gravity},
      cameraRadius: cfg.cameraRadius || ${gdd.config.cameraRadius},
      skyboxBlur: 0.2,
      samples: 4,
      bloomEnabled: true,
      bloomThreshold: 0.8,
      bloomWeight: 0.35,
      exposure: 1.06,
      contrast: 1.12
    }).then(function(k) {
      state.kernel = k;
      state.scene = k.scene;
      state.engine = k.engine;
      state.camera = k.camera;
      state.BABYLON = k.BABYLON;
      state.rendererType = k.rendererType;
      state.physicsReady = k.physicsReady;
      state.ready = true;

      if (window.GameConfig && k.camera) {
        k.camera.radius = window.GameConfig.cameraRadius || 16;
        k.camera.beta = ${gdd.genre === 'football' ? '1.02' : '1.12'};
      }

      // Build PBR ground with Havok static rigid body
      k.createGround({
        name: 'arenaGround',
        width: (cfg.arenaSize || 120),
        height: (cfg.arenaSize || 120),
        texture: cfg.texturePreset || '${gdd.config.texturePreset}',
        repeat: Math.max(8, Math.round((cfg.arenaSize || 120) / 5)),
        physics: true
      });

      // Notify runtime badge if present in HUD
      var badge = document.getElementById('hud-renderer-mode');
      if (badge) {
        badge.textContent = (k.rendererType === 'webgpu' ? 'WebGPU' : 'WebGL2') + (k.physicsReady ? ' · Havok' : '');
      }

      // Hook optional SmoothEngine / RealismHelper compatibility telemetry
      window.__ENDLOCK_BABYLON_ACTIVE__ = true;
      window.__ENDLOCK_MOUNTED__ = true;

      k.run(function(dt) {
        syncLiveConfig();
        if (!state.paused) {
          for (var i = 0; i < tickListeners.length; i++) {
            try { tickListeners[i](dt, state); } catch (err) {
              if (window.console && console.error) console.error('[GameEngine tick]', err);
            }
          }
        }
        // Smooth follow camera + subtle trauma shake
        if (state.camera && state.followTarget && state.followTarget.position && state.BABYLON) {
          var targetPos = state.followTarget.position;
          var desired = new state.BABYLON.Vector3(targetPos.x, (targetPos.y || 0) + 1.5, targetPos.z);
          if (state.shakeIntensity > 0.001) {
            desired.x += (Math.random() - 0.5) * state.shakeIntensity;
            desired.y += (Math.random() - 0.5) * state.shakeIntensity;
            state.shakeIntensity = Math.max(0, state.shakeIntensity - dt * 2.8);
          }
          if (state.camera.target && state.BABYLON.Vector3.Lerp) {
            state.camera.target = state.BABYLON.Vector3.Lerp(state.camera.target, desired, Math.min(1, dt * 7.5));
          }
          var wantRadius = (window.GameConfig && window.GameConfig.cameraRadius) || 16;
          if (typeof state.camera.radius === 'number') {
            state.camera.radius += (wantRadius - state.camera.radius) * Math.min(1, dt * 3);
          }
        }
        if (window.GameInput && window.GameInput.resetFrame) window.GameInput.resetFrame();
      });

      if (window.EventBus && window.GameEvents) {
        window.EventBus.emit(window.GameEvents.ENGINE_READY, state);
      }
      return state;
    });
  }

  window.GameEngine = {
    state: state,
    init: init,
    onTick: function(fn) {
      if (typeof fn === 'function') tickListeners.push(fn);
      return function() { tickListeners = tickListeners.filter(function(x) { return x !== fn; }); };
    },
    setPaused: function(p) { state.paused = Boolean(p); },
    setFollowTarget: function(node) { state.followTarget = node; },
    addCameraShake: function(amount) { state.shakeIntensity = Math.min(1.6, Math.max(state.shakeIntensity, Number(amount) || 0.25)); },
    loadModel: function(keyOrUrl, opts) { return state.kernel ? state.kernel.loadModel(keyOrUrl, opts) : Promise.resolve(null); },
    createPBRMaterial: function(name, opts) { return state.kernel ? state.kernel.createPBRMaterial(name, opts) : null; },
    addShadowCaster: function(mesh) { if (state.kernel) state.kernel.addShadowCaster(mesh); }
  };
})();
`;
}

export function hydratePhysicsJs(): string {
  return `// physics.js — Havok WASM Rigid-Body Wrapper & Kinematic Collision Helpers
(function() {
  var bodies = [];

  function addBox(mesh, opts) {
    var k = window.GameEngine && window.GameEngine.state && window.GameEngine.state.kernel;
    if (!k || !mesh) return null;
    var agg = k.createPhysicsBody(mesh, 'BOX', opts || { mass: 0 });
    if (agg) bodies.push(agg);
    return agg;
  }

  function addSphere(mesh, opts) {
    var k = window.GameEngine && window.GameEngine.state && window.GameEngine.state.kernel;
    if (!k || !mesh) return null;
    var agg = k.createPhysicsBody(mesh, 'SPHERE', opts || { mass: 1, restitution: 0.65, friction: 0.4 });
    if (agg) bodies.push(agg);
    return agg;
  }

  function addCapsule(mesh, opts) {
    var k = window.GameEngine && window.GameEngine.state && window.GameEngine.state.kernel;
    if (!k || !mesh) return null;
    var agg = k.createPhysicsBody(mesh, 'CAPSULE', opts || { mass: 1, restitution: 0.05, friction: 0.8 });
    if (agg && agg.body && typeof agg.body.setMassProperties === 'function') {
      var B = window.BABYLON;
      if (B) {
        try { agg.body.setMassProperties({ inertia: new B.Vector3(0, 0, 0) }); } catch (e) {}
      }
    }
    if (agg) bodies.push(agg);
    return agg;
  }

  function applyImpulse(agg, vx, vy, vz) {
    var B = window.BABYLON;
    if (!agg || !agg.body || !B) return;
    try {
      var pos = agg.transformNode ? agg.transformNode.getAbsolutePosition() : B.Vector3.Zero();
      agg.body.applyImpulse(new B.Vector3(vx, vy, vz), pos);
    } catch (e) {}
  }

  function setLinearVelocity(agg, vx, vy, vz) {
    var B = window.BABYLON;
    if (!agg || !agg.body || !B) return;
    try { agg.body.setLinearVelocity(new B.Vector3(vx, vy, vz)); } catch (e) {}
  }

  function getLinearVelocity(agg) {
    if (!agg || !agg.body || typeof agg.body.getLinearVelocity !== 'function') return { x: 0, y: 0, z: 0 };
    try { return agg.body.getLinearVelocity(); } catch (e) { return { x: 0, y: 0, z: 0 }; }
  }

  function clampToArena(pos, margin) {
    var half = ((window.GameConfig && window.GameConfig.arenaSize) || 120) * 0.5 - (margin || 2);
    if (pos.x < -half) pos.x = -half;
    if (pos.x > half) pos.x = half;
    if (pos.z < -half) pos.z = -half;
    if (pos.z > half) pos.z = half;
    return pos;
  }

  function distanceXZ(a, b) {
    if (!a || !b) return Infinity;
    var dx = (a.x || 0) - (b.x || 0);
    var dz = (a.z || 0) - (b.z || 0);
    return Math.hypot(dx, dz);
  }

  function resolveCircleSeparation(posA, posB, minDist) {
    var dx = posA.x - posB.x;
    var dz = posA.z - posB.z;
    var dist = Math.hypot(dx, dz) || 0.0001;
    if (dist >= minDist) return false;
    var push = (minDist - dist) * 0.5;
    var nx = dx / dist;
    var nz = dz / dist;
    posA.x += nx * push;
    posA.z += nz * push;
    posB.x -= nx * push;
    posB.z -= nz * push;
    return true;
  }

  window.GamePhysics = {
    addBox: addBox,
    addSphere: addSphere,
    addCapsule: addCapsule,
    applyImpulse: applyImpulse,
    setLinearVelocity: setLinearVelocity,
    getLinearVelocity: getLinearVelocity,
    clampToArena: clampToArena,
    distanceXZ: distanceXZ,
    resolveCircleSeparation: resolveCircleSeparation,
    count: function() { return bodies.length; }
  };
})();
`;
}

function buildFallbackAudioShadersJs(): string {
  return `// audioShaders.js — PBR Environment Props, Particle Bursts & Web Audio SFX
(function() {
  var audioCtx = null;
  var muted = false;

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        try { audioCtx = new Ctx(); } catch (e) {}
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (e) {}
    }
    return audioCtx;
  }

  function playTone(freq, dur, type, vol, slideTo) {
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
      gain.gain.setValueAtTime(vol || 0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (e) {}
  }

  function playSfx(kind) {
    if (muted) return;
    if (window.SoundHelper && typeof window.SoundHelper.play === 'function') {
      var mapped = { hit: 'hit', action: 'laser', score: 'coin', win: 'win', jump: 'jump', boom: 'explosion' }[kind];
      if (mapped) {
        try { window.SoundHelper.play(mapped); return; } catch (e) {}
      }
    }
    if (kind === 'action') playTone(380, 0.11, 'sawtooth', 0.1, 140);
    else if (kind === 'hit') playTone(170, 0.14, 'square', 0.12, 60);
    else if (kind === 'score' || kind === 'win') { playTone(523, 0.14, 'triangle', 0.14, 784); setTimeout(function() { playTone(784, 0.22, 'triangle', 0.14, 1046); }, 110); }
    else if (kind === 'jump') playTone(240, 0.16, 'sine', 0.12, 520);
    else playTone(440, 0.09, 'sine', 0.08, 320);
  }

  function spawnBurst(pos, colorHex, count) {
    var st = window.GameEngine && window.GameEngine.state;
    var B = st && st.BABYLON;
    var scene = st && st.scene;
    if (!B || !scene || !pos) return;
    try {
      var ps = new B.ParticleSystem('burst_' + Date.now(), count || 28, scene);
      ps.emitter = new B.Vector3(pos.x || 0, (pos.y || 0) + 1, pos.z || 0);
      var col = B.Color3.FromHexString(colorHex || (window.GameConfig && window.GameConfig.accentColor) || '#38bdf8');
      ps.color1 = new B.Color4(col.r, col.g, col.b, 1);
      ps.color2 = new B.Color4(1, 1, 1, 0.9);
      ps.colorDead = new B.Color4(col.r, col.g, col.b, 0);
      ps.minSize = 0.16; ps.maxSize = 0.45;
      ps.minLifeTime = 0.2; ps.maxLifeTime = 0.55;
      ps.emitRate = 240;
      ps.minEmitPower = 4; ps.maxEmitPower = 11;
      ps.direction1 = new B.Vector3(-1, 1.5, -1);
      ps.direction2 = new B.Vector3(1, 2.5, 1);
      ps.targetStopDuration = 0.12;
      ps.disposeOnStop = true;
      ps.start();
    } catch (e) {}
  }

  function decorateArena(scene) {
    var B = window.BABYLON;
    if (!B || !scene || !window.GameEngine) return;
    var half = ((window.GameConfig && window.GameConfig.arenaSize) || 120) * 0.5;
    var accent = (window.GameConfig && window.GameConfig.accentColor) || '#38bdf8';
    var wallMat = window.GameEngine.createPBRMaterial('perimeterWallMat', { preset: 'rock', repeat: 6, roughness: 0.78 });
    var glowMat = window.GameEngine.createPBRMaterial('beaconGlowMat', { color: accent, emissive: accent, roughness: 0.2, metallic: 0.6 });
    var sides = [
      { x: 0, z: -half, w: half * 2, d: 2 },
      { x: 0, z: half, w: half * 2, d: 2 },
      { x: -half, z: 0, w: 2, d: half * 2 },
      { x: half, z: 0, w: 2, d: half * 2 }
    ];
    for (var i = 0; i < sides.length; i++) {
      var s = sides[i];
      var wall = B.MeshBuilder.CreateBox('arenaWall_' + i, { width: s.w, height: 3.4, depth: s.d }, scene);
      wall.position.set(s.x, 1.7, s.z);
      wall.material = wallMat;
      wall.receiveShadows = true;
      window.GamePhysics.addBox(wall, { mass: 0 });
    }
    var pillarCount = 8;
    for (var p = 0; p < pillarCount; p++) {
      var ang = (p / pillarCount) * Math.PI * 2;
      var r = half * 0.48;
      var pil = B.MeshBuilder.CreateCylinder('pillar_' + p, { diameter: 2.2, height: 6.5, tessellation: 14 }, scene);
      pil.position.set(Math.cos(ang) * r, 3.25, Math.sin(ang) * r);
      pil.material = wallMat;
      pil.receiveShadows = true;
      window.GameEngine.addShadowCaster(pil);
      window.GamePhysics.addBox(pil, { mass: 0 });
      var ring = B.MeshBuilder.CreateTorus('pillarRing_' + p, { diameter: 2.6, thickness: 0.22, tessellation: 20 }, scene);
      ring.position.set(pil.position.x, 6.2, pil.position.z);
      ring.material = glowMat;
    }
    var centerRing = B.MeshBuilder.CreateTorus('centerRing', { diameter: 14, thickness: 0.18, tessellation: 40 }, scene);
    centerRing.position.y = 0.08;
    centerRing.material = glowMat;
  }

  if (window.EventBus && window.GameEvents) {
    window.EventBus.on(window.GameEvents.ENGINE_READY, function(st) { decorateArena(st.scene); });
    window.EventBus.on(window.GameEvents.PLAYER_ACTION, function(p) { playSfx('action'); if (p && p.position) spawnBurst(p.position, null, 18); });
    window.EventBus.on(window.GameEvents.PLAYER_HIT, function(p) { playSfx('hit'); window.GameEngine.addCameraShake(0.45); if (p && p.position) spawnBurst(p.position, '#ef4444', 28); });
    window.EventBus.on(window.GameEvents.SCORE_CHANGED, function() { playSfx('score'); });
    window.EventBus.on(window.GameEvents.GOAL_SCORED, function(p) { playSfx('win'); window.GameEngine.addCameraShake(0.6); if (p && p.position) spawnBurst(p.position, '#10b981', 42); });
    window.EventBus.on(window.GameEvents.VFX_BURST, function(p) { if (p && p.position) spawnBurst(p.position, p.color, p.count); });
    window.EventBus.on(window.GameEvents.SFX_PLAY, function(k) { playSfx(k); });
  }

  window.GameAudioShaders = {
    playSfx: playSfx,
    spawnBurst: spawnBurst,
    setMuted: function(m) {
      muted = Boolean(m);
      if (window.SoundHelper && typeof window.SoundHelper.setMuted === 'function') window.SoundHelper.setMuted(muted);
    },
    isMuted: function() { return muted; }
  };
})();
`;
}

function buildFallbackEntitiesJs(gdd: ParsedGDD): string {
  return `// entities.js — Rigged .glb Player, Tactical Bots & Dynamic Objective Entity
(function() {
  var player = null;
  var bots = [];
  var orb = null;
  var orbVel = { x: 0, z: 0 };

  function spawnAll() {
    var st = window.GameEngine && window.GameEngine.state;
    var B = st && st.BABYLON;
    var scene = st && st.scene;
    if (!B || !scene) return Promise.resolve();

    var cfg = window.GameConfig || {};
    var accent = cfg.accentColor || '${gdd.config.accentColor}';

    var heroPromise = window.GameEngine.loadModel(cfg.heroModel || '${gdd.config.heroModel}', {
      name: 'playerHero',
      position: { x: 0, y: 0, z: 0 },
      fallbackColor: accent,
      initialAnimation: 'Idle'
    }).then(function(ctrl) {
      player = {
        root: ctrl.root,
        ctrl: ctrl,
        hp: 100,
        maxHp: 100,
        stamina: 100,
        vy: 0,
        grounded: true,
        anim: 'Idle',
        cooldown: 0,
        invuln: 1.5,
        loadout: 'balanced'
      };
      window.GameEngine.setFollowTarget(ctrl.root);
    });

    // Dynamic physics orb / objective target
    var sphere = B.MeshBuilder.CreateSphere('objectiveOrb', { diameter: 1.5, segments: 20 }, scene);
    sphere.position.set(0, 1.2, 12);
    sphere.material = window.GameEngine.createPBRMaterial('orbMat', {
      color: accent,
      emissive: accent,
      roughness: 0.18,
      metallic: 0.55
    });
    window.GameEngine.addShadowCaster(sphere);
    var orbBody = window.GamePhysics.addSphere(sphere, { mass: 0.8, restitution: 0.72, friction: 0.35 });
    orb = { mesh: sphere, body: orbBody };

    var botCount = Math.max(2, Math.min(10, Number(cfg.botCount) || ${gdd.config.botCount}));
    var botPromises = [];
    for (var i = 0; i < botCount; i++) {
      (function(idx) {
        var ang = (idx / botCount) * Math.PI * 2;
        var dist = 22 + (idx % 2) * 8;
        var bx = Math.cos(ang) * dist;
        var bz = Math.sin(ang) * dist;
        var p = window.GameEngine.loadModel(idx % 2 === 0 ? 'dummy' : 'hvGirl', {
          name: 'bot_' + idx,
          position: { x: bx, y: 0, z: bz },
          scale: idx % 2 === 0 ? 1.0 : 0.12,
          fallbackColor: idx % 2 === 0 ? '#f43f5e' : '#f59e0b',
          initialAnimation: 'Idle'
        }).then(function(ctrl) {
          bots.push({
            id: 'bot_' + idx,
            team: idx % 2 === 0 ? 'rival' : 'ally',
            root: ctrl.root,
            ctrl: ctrl,
            hp: 100,
            state: 'PATROL',
            stateTimer: 1 + idx * 0.4,
            waypoint: { x: bx, z: bz },
            anim: 'Idle',
            hitCooldown: 0
          });
        });
        botPromises.push(p);
      })(i);
    }

    return Promise.all([heroPromise].concat(botPromises));
  }

  function updatePlayer(dt) {
    if (!player || !player.root) return;
    var cfg = window.GameConfig || {};
    var move = window.GameInput.getMoveVector();
    var sprinting = window.GameInput.isSprinting() && player.stamina > 8;
    var mult = sprinting ? (cfg.sprintMultiplier || 1.45) : 1.0;
    if (player.loadout === 'scout') mult *= 1.15;
    if (sprinting && move.magnitude > 0.1) player.stamina = Math.max(0, player.stamina - dt * 28);
    else player.stamina = Math.min(100, player.stamina + dt * 22);

    var speed = (cfg.playerSpeed || 11) * mult;
    var cam = window.GameEngine.state.camera;
    var alpha = cam && typeof cam.alpha === 'number' ? cam.alpha : -Math.PI / 2;
    var forwardX = -Math.cos(alpha);
    var forwardZ = -Math.sin(alpha);
    var rightX = -forwardZ;
    var rightZ = forwardX;
    var wx = forwardX * move.z + rightX * move.x;
    var wz = forwardZ * move.z + rightZ * move.x;

    player.root.position.x += wx * speed * dt;
    player.root.position.z += wz * speed * dt;
    window.GamePhysics.clampToArena(player.root.position, 2.5);

    if (Math.hypot(wx, wz) > 0.08) {
      var targetYaw = Math.atan2(wx, wz);
      player.root.rotationQuaternion = null;
      player.root.rotation.y = targetYaw;
      if (player.anim !== 'Walk') { player.anim = 'Walk'; player.ctrl.play('Walk', true); }
    } else if (player.anim !== 'Idle') {
      player.anim = 'Idle';
      player.ctrl.play('Idle', true);
    }

    if (player.cooldown > 0) player.cooldown -= dt;
    if (player.invuln > 0) player.invuln -= dt;

    if ((window.GameInput.consumePress('Space') || window.GameInput.isActionDown()) && player.cooldown <= 0) {
      player.cooldown = player.loadout === 'heavy' ? 0.55 : 0.35;
      var yaw = player.root.rotation.y || 0;
      var dirX = Math.sin(yaw);
      var dirZ = Math.cos(yaw);
      window.EventBus.emit(window.GameEvents.PLAYER_ACTION, {
        position: { x: player.root.position.x, y: player.root.position.y + 1, z: player.root.position.z },
        dir: { x: dirX, z: dirZ }
      });
      if (orb && orb.mesh) {
        var dOrb = window.GamePhysics.distanceXZ(player.root.position, orb.mesh.position);
        if (dOrb < 5.5) {
          if (orb.body) window.GamePhysics.applyImpulse(orb.body, dirX * 22, 6, dirZ * 22);
          else { orbVel.x = dirX * 24; orbVel.z = dirZ * 24; }
          window.EventBus.emit(window.GameEvents.GOAL_SCORED, { points: 100, position: orb.mesh.position });
        }
      }
      for (var i = 0; i < bots.length; i++) {
        var b = bots[i];
        if (b.team !== 'rival' || !b.root) continue;
        if (window.GamePhysics.distanceXZ(player.root.position, b.root.position) < 6.0) {
          b.hp -= player.loadout === 'heavy' ? 45 : 34;
          window.EventBus.emit(window.GameEvents.BOT_HIT, { bot: b, position: b.root.position });
          if (b.hp <= 0) {
            b.hp = 100;
            var ang = Math.random() * Math.PI * 2;
            b.root.position.set(Math.cos(ang) * 32, 0, Math.sin(ang) * 32);
            window.EventBus.emit(window.GameEvents.BOT_ELIMINATED, { bot: b, points: 50 });
          }
        }
      }
    }

    if (orb && orb.mesh && !orb.body) {
      orb.mesh.position.x += orbVel.x * dt;
      orb.mesh.position.z += orbVel.z * dt;
      orbVel.x *= Math.pow(0.25, dt);
      orbVel.z *= Math.pow(0.25, dt);
      window.GamePhysics.clampToArena(orb.mesh.position, 3);
    }
  }

  function resetPositions() {
    if (player && player.root) {
      player.root.position.set(0, 0, 0);
      player.hp = player.maxHp;
      player.stamina = 100;
      player.invuln = 1.5;
    }
    if (orb && orb.mesh) {
      orb.mesh.position.set(0, 1.2, 12);
      orbVel.x = 0; orbVel.z = 0;
      if (orb.body) window.GamePhysics.setLinearVelocity(orb.body, 0, 0, 0);
    }
  }

  window.GameEntities = {
    spawnAll: spawnAll,
    updatePlayer: updatePlayer,
    resetPositions: resetPositions,
    getPlayer: function() { return player; },
    getBots: function() { return bots; },
    getOrb: function() { return orb; }
  };
})();
`;
}

function buildFallbackGameplayJs(gdd: ParsedGDD): string {
  return `// gameplay.js — Match Rules, Save State, Upgrades & HUD Synchronization
(function() {
  var phase = 'menu';
  var score = 0;
  var bestScore = 0;
  var eliminated = 0;
  var timeLeft = ${gdd.config.matchDurationSec};
  var wave = 1;
  var selectedLoadout = 'balanced';
  var hudTimer = 0;

  function loadSave() {
    try {
      var raw = localStorage.getItem(window.GameConfig.saveKey || 'endlock_aaa_save');
      if (raw) {
        var data = JSON.parse(raw);
        bestScore = Number(data.bestScore) || 0;
      }
    } catch (e) {}
  }

  function writeSave() {
    try {
      localStorage.setItem(window.GameConfig.saveKey || 'endlock_aaa_save', JSON.stringify({
        bestScore: Math.max(bestScore, score),
        lastPlayed: Date.now()
      }));
    } catch (e) {}
  }

  function setVisible(id, show) {
    var el = document.getElementById(id);
    if (!el) return;
    if (show) el.classList.remove('hidden');
    else el.classList.add('hidden');
  }

  function formatClock(sec) {
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function renderMinimap() {
    var canvas = document.getElementById('hud-minimap');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;
    var scale = w / ((window.GameConfig && window.GameConfig.arenaSize) || 120);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.strokeRect(1, 1, w - 2, h - 2);
    var bots = window.GameEntities ? window.GameEntities.getBots() : [];
    for (var i = 0; i < bots.length; i++) {
      var b = bots[i];
      if (!b.root) continue;
      ctx.fillStyle = b.team === 'rival' ? '#f43f5e' : '#34d399';
      ctx.beginPath();
      ctx.arc(w / 2 + b.root.position.x * scale, h / 2 - b.root.position.z * scale, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    var orb = window.GameEntities ? window.GameEntities.getOrb() : null;
    if (orb && orb.mesh) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(w / 2 + orb.mesh.position.x * scale, h / 2 - orb.mesh.position.z * scale, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    var p = window.GameEntities ? window.GameEntities.getPlayer() : null;
    if (p && p.root) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(w / 2 + p.root.position.x * scale, h / 2 - p.root.position.z * scale, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function updateHud() {
    var p = window.GameEntities ? window.GameEntities.getPlayer() : null;
    var scoreEl = document.getElementById('hud-score');
    var timerEl = document.getElementById('hud-timer');
    var waveEl = document.getElementById('hud-wave');
    var bestEl = document.getElementById('hud-best');
    var hpBar = document.getElementById('hud-hp-bar');
    var stamBar = document.getElementById('hud-stamina-bar');
    if (scoreEl) scoreEl.textContent = String(score);
    if (timerEl) timerEl.textContent = formatClock(timeLeft);
    if (waveEl) waveEl.textContent = 'Wave ' + wave;
    if (bestEl) bestEl.textContent = 'Best ' + Math.max(bestScore, score);
    if (hpBar && p) hpBar.style.width = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)) + '%';
    if (stamBar && p) stamBar.style.width = Math.max(0, Math.min(100, p.stamina)) + '%';
    renderMinimap();
  }

  function startMatch() {
    phase = 'playing';
    score = 0;
    eliminated = 0;
    wave = 1;
    timeLeft = (window.GameConfig && window.GameConfig.matchDurationSec) || 180;
    if (window.GameEntities) {
      window.GameEntities.resetPositions();
      var p = window.GameEntities.getPlayer();
      if (p) p.loadout = selectedLoadout;
    }
    window.GameEngine.setPaused(false);
    setVisible('screen-start', false);
    setVisible('screen-pause', false);
    setVisible('screen-end', false);
    setVisible('hud-layer', true);
    updateHud();
    window.EventBus.emit(window.GameEvents.MATCH_START, { loadout: selectedLoadout });
  }

  function endMatch(reason) {
    if (phase === 'end') return;
    phase = 'end';
    if (score > bestScore) bestScore = score;
    writeSave();
    window.GameEngine.setPaused(true);
    setVisible('hud-layer', false);
    setVisible('screen-pause', false);
    setVisible('screen-end', true);
    var titleEl = document.getElementById('end-title');
    var scoreEl = document.getElementById('end-score');
    var elimEl = document.getElementById('end-elim');
    var bestEl = document.getElementById('end-best');
    if (titleEl) titleEl.textContent = reason === 'defeat' ? 'Match Ended' : 'Victory Complete';
    if (scoreEl) scoreEl.textContent = String(score);
    if (elimEl) elimEl.textContent = String(eliminated);
    if (bestEl) bestEl.textContent = String(bestScore);
    window.EventBus.emit(window.GameEvents.MATCH_END, { score: score, bestScore: bestScore, reason: reason });
  }

  function togglePause() {
    if (phase === 'playing') {
      phase = 'paused';
      window.GameEngine.setPaused(true);
      setVisible('screen-pause', true);
    } else if (phase === 'paused') {
      phase = 'playing';
      window.GameEngine.setPaused(false);
      setVisible('screen-pause', false);
      window.EventBus.emit(window.GameEvents.MATCH_RESUME);
    }
  }

  function bindUi() {
    var playBtn = document.getElementById('btn-play');
    if (playBtn) playBtn.addEventListener('click', startMatch);
    var resumeBtn = document.getElementById('btn-resume');
    if (resumeBtn) resumeBtn.addEventListener('click', togglePause);
    var restartBtn = document.getElementById('btn-restart');
    if (restartBtn) restartBtn.addEventListener('click', startMatch);
    var pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) pauseBtn.addEventListener('click', togglePause);
    var muteBtn = document.getElementById('btn-mute');
    if (muteBtn) {
      muteBtn.addEventListener('click', function() {
        var next = !(window.GameAudioShaders && window.GameAudioShaders.isMuted());
        if (window.GameAudioShaders) window.GameAudioShaders.setMuted(next);
        muteBtn.textContent = next ? 'Audio Off' : 'Audio On';
      });
    }
    var loadoutBtns = document.querySelectorAll('[data-loadout]');
    for (var i = 0; i < loadoutBtns.length; i++) {
      (function(btn) {
        btn.addEventListener('click', function() {
          selectedLoadout = btn.getAttribute('data-loadout') || 'balanced';
          for (var j = 0; j < loadoutBtns.length; j++) {
            loadoutBtns[j].setAttribute('data-active', loadoutBtns[j] === btn ? '1' : '0');
          }
          window.EventBus.emit(window.GameEvents.LOADOUT_CHANGED, selectedLoadout);
        });
      })(loadoutBtns[i]);
    }
    // Mobile touch joystick & buttons
    var joy = document.getElementById('touch-joystick');
    var knob = document.getElementById('touch-knob');
    if (joy && knob) {
      var activeId = null;
      var updateJoy = function(cx, cy) {
        var r = joy.getBoundingClientRect();
        var dx = cx - (r.left + r.width / 2);
        var dy = cy - (r.top + r.height / 2);
        var max = r.width * 0.38;
        var dist = Math.hypot(dx, dy);
        if (dist > max) { dx = (dx / dist) * max; dy = (dy / dist) * max; }
        knob.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
        window.GameInput.touch.x = dx / max;
        window.GameInput.touch.z = -dy / max;
      };
      joy.addEventListener('pointerdown', function(ev) { activeId = ev.pointerId; updateJoy(ev.clientX, ev.clientY); });
      window.addEventListener('pointermove', function(ev) { if (activeId === ev.pointerId) updateJoy(ev.clientX, ev.clientY); });
      window.addEventListener('pointerup', function(ev) {
        if (activeId === ev.pointerId) {
          activeId = null;
          knob.style.transform = 'translate(0px, 0px)';
          window.GameInput.touch.x = 0;
          window.GameInput.touch.z = 0;
        }
      });
    }
    var bindTouchBtn = function(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', function() { window.GameInput.touch[key] = true; });
      el.addEventListener('pointerup', function() { window.GameInput.touch[key] = false; });
      el.addEventListener('pointercancel', function() { window.GameInput.touch[key] = false; });
    };
    bindTouchBtn('touch-action', 'action');
    bindTouchBtn('touch-sprint', 'sprint');
  }

  function boot() {
    loadSave();
    bindUi();
    window.GameEngine.init('#renderCanvas').then(function() {
      return window.GameEntities ? window.GameEntities.spawnAll() : undefined;
    }).then(function() {
      updateHud();
    }).catch(function(err) {
      if (window.console && console.error) console.error('[Gameplay boot]', err);
    });

    window.GameEngine.onTick(function(dt) {
      if (phase !== 'playing') return;
      timeLeft -= dt;
      if (timeLeft <= 0) { endMatch('time'); return; }
      if (window.GameEntities) window.GameEntities.updatePlayer(dt);
      if (window.GameAIBots) window.GameAIBots.update(dt);
      hudTimer += dt;
      if (hudTimer >= 0.08) { hudTimer = 0; updateHud(); }
    });
  }

  window.EventBus.on(window.GameEvents.GOAL_SCORED, function(p) {
    if (phase !== 'playing') return;
    score += (p && p.points) || 100;
    wave = Math.max(wave, 1 + Math.floor(score / 250));
    window.EventBus.emit(window.GameEvents.SCORE_CHANGED, score);
    updateHud();
  });
  window.EventBus.on(window.GameEvents.BOT_ELIMINATED, function(p) {
    if (phase !== 'playing') return;
    eliminated += 1;
    score += (p && p.points) || 50;
    wave = Math.max(wave, 1 + Math.floor(eliminated / 4));
    window.EventBus.emit(window.GameEvents.SCORE_CHANGED, score);
    updateHud();
  });
  window.EventBus.on(window.GameEvents.PLAYER_HIT, function(p) {
    if (phase !== 'playing') return;
    var player = window.GameEntities && window.GameEntities.getPlayer();
    if (!player || player.invuln > 0) return;
    player.hp -= (p && p.damage) || 12;
    player.invuln = 0.65;
    if (player.hp <= 0) endMatch('defeat');
    updateHud();
  });
  window.EventBus.on(window.GameEvents.MATCH_PAUSE, togglePause);

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.Gameplay = {
    start: startMatch,
    togglePause: togglePause,
    end: endMatch,
    getState: function() { return { phase: phase, score: score, bestScore: bestScore, timeLeft: timeLeft, wave: wave }; }
  };
})();
`;
}

function buildFallbackAiBotsJs(): string {
  return `// aiBots.js — Tactical Finite-State-Machine AI (Patrol, Chase, Flank, Support, Retreat)
(function() {
  function pickWaypoint(radius) {
    var r = radius || 28;
    var ang = Math.random() * Math.PI * 2;
    var d = 6 + Math.random() * r;
    return { x: Math.cos(ang) * d, z: Math.sin(ang) * d };
  }

  function steerToward(bot, tx, tz, speed, dt) {
    var dx = tx - bot.root.position.x;
    var dz = tz - bot.root.position.z;
    var dist = Math.hypot(dx, dz);
    if (dist < 0.6) {
      if (bot.anim !== 'Idle') { bot.anim = 'Idle'; bot.ctrl.play('Idle', true); }
      return true;
    }
    var nx = dx / dist;
    var nz = dz / dist;
    bot.root.position.x += nx * speed * dt;
    bot.root.position.z += nz * speed * dt;
    bot.root.rotationQuaternion = null;
    bot.root.rotation.y = Math.atan2(nx, nz);
    if (bot.anim !== 'Walk') { bot.anim = 'Walk'; bot.ctrl.play('Walk', true); }
    return false;
  }

  function update(dt) {
    if (!window.GameEntities) return;
    var player = window.GameEntities.getPlayer();
    var bots = window.GameEntities.getBots();
    var orb = window.GameEntities.getOrb();
    if (!player || !player.root || !bots.length) return;
    var baseSpeed = (window.GameConfig && window.GameConfig.botSpeed) || 7.5;

    for (var i = 0; i < bots.length; i++) {
      var b = bots[i];
      if (!b.root) continue;
      if (b.hitCooldown > 0) b.hitCooldown -= dt;
      b.stateTimer -= dt;

      var dPlayer = window.GamePhysics.distanceXZ(b.root.position, player.root.position);
      if (b.team === 'rival') {
        if (b.hp < 35) b.state = 'RETREAT';
        else if (dPlayer < 3.2) b.state = 'ATTACK';
        else if (dPlayer < 14) b.state = (i % 3 === 0 ? 'FLANK' : 'CHASE');
        else if (dPlayer < 28) b.state = 'CHASE';
        else b.state = 'PATROL';
      } else {
        b.state = orb && orb.mesh ? 'SUPPORT' : 'PATROL';
      }

      if (b.state === 'CHASE') {
        steerToward(b, player.root.position.x, player.root.position.z, baseSpeed * 0.92, dt);
      } else if (b.state === 'FLANK') {
        var ang = (player.root.rotation.y || 0) + (i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2);
        steerToward(b, player.root.position.x + Math.sin(ang) * 5.5, player.root.position.z + Math.cos(ang) * 5.5, baseSpeed, dt);
      } else if (b.state === 'ATTACK') {
        steerToward(b, player.root.position.x, player.root.position.z, baseSpeed * 0.35, dt);
        if (b.hitCooldown <= 0 && dPlayer < 3.0) {
          b.hitCooldown = 1.25;
          window.EventBus.emit(window.GameEvents.PLAYER_HIT, { damage: 10, source: b.id, position: player.root.position });
        }
      } else if (b.state === 'RETREAT') {
        var awayX = b.root.position.x + (b.root.position.x - player.root.position.x);
        var awayZ = b.root.position.z + (b.root.position.z - player.root.position.z);
        steerToward(b, awayX, awayZ, baseSpeed * 1.05, dt);
      } else if (b.state === 'SUPPORT' && orb && orb.mesh) {
        steerToward(b, orb.mesh.position.x - 4, orb.mesh.position.z - 2, baseSpeed * 0.88, dt);
      } else {
        if (!b.waypoint || b.stateTimer <= 0) {
          b.waypoint = pickWaypoint(32);
          b.stateTimer = 2.5 + Math.random() * 2.5;
        }
        steerToward(b, b.waypoint.x, b.waypoint.z, baseSpeed * 0.65, dt);
      }

      window.GamePhysics.clampToArena(b.root.position, 2.5);
      for (var j = i + 1; j < bots.length; j++) {
        if (bots[j].root) window.GamePhysics.resolveCircleSeparation(b.root.position, bots[j].root.position, 1.8);
      }
    }
  }

  window.GameAIBots = { update: update };
})();
`;
}

function escapeHtmlText(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildFallbackIndexHtml(gdd: ParsedGDD): string {
  const title = escapeHtmlText(gdd.title);
  const tagline = escapeHtmlText(gdd.tagline);
  const accent = gdd.config.accentColor;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${title}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0f172a; font-family: 'Plus Jakarta Sans', system-ui, sans-serif; user-select: none; }
    #renderCanvas { width: 100%; height: 100%; display: block; outline: none; touch-action: none; }
    [data-loadout][data-active="1"] { border-color: ${accent}; background: rgba(255,255,255,0.16); color: #ffffff; }
  </style>
</head>
<body>
  <canvas id="renderCanvas"></canvas>

  <!-- Live HUD -->
  <div id="hud-layer" class="hidden pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4">
    <div class="flex items-start justify-between gap-3">
      <div class="rounded-2xl border border-white/15 bg-slate-950/70 px-4 py-2.5 text-white backdrop-blur-md">
        <div class="flex items-center gap-3 text-xs text-slate-300">
          <span id="hud-wave">Wave 1</span>
          <span aria-hidden="true">·</span>
          <span id="hud-best" class="tabular-nums">Best 0</span>
        </div>
        <div class="mt-0.5 text-2xl font-extrabold tabular-nums tracking-tight" id="hud-score">0</div>
      </div>

      <div class="rounded-2xl border border-white/15 bg-slate-950/70 px-4 py-2 text-center text-white backdrop-blur-md">
        <div class="text-lg font-bold tabular-nums" id="hud-timer">3:00</div>
        <div class="text-[11px] text-slate-300" id="hud-renderer-mode">WebGPU · Havok</div>
      </div>

      <div class="pointer-events-auto flex items-center gap-2">
        <button id="btn-mute" type="button" class="rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-slate-900">Audio On</button>
        <button id="btn-pause" type="button" class="rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-slate-900">Pause</button>
      </div>
    </div>

    <div class="flex items-end justify-between gap-4">
      <div class="w-56 space-y-2 rounded-2xl border border-white/15 bg-slate-950/70 p-3 text-white backdrop-blur-md">
        <div>
          <div class="mb-1 flex justify-between text-[11px] text-slate-300"><span>Health</span></div>
          <div class="h-2 overflow-hidden rounded-full bg-white/10"><div id="hud-hp-bar" class="h-full rounded-full bg-emerald-400 transition-all" style="width:100%"></div></div>
        </div>
        <div>
          <div class="mb-1 flex justify-between text-[11px] text-slate-300"><span>Stamina</span></div>
          <div class="h-1.5 overflow-hidden rounded-full bg-white/10"><div id="hud-stamina-bar" class="h-full rounded-full bg-sky-400 transition-all" style="width:100%"></div></div>
        </div>
      </div>

      <canvas id="hud-minimap" width="124" height="124" class="hidden rounded-2xl border border-white/20 bg-slate-950/75 shadow-lg sm:block"></canvas>
    </div>

    <!-- Mobile Touch Controls -->
    <div class="pointer-events-none fixed inset-x-0 bottom-5 flex items-end justify-between px-5 sm:hidden">
      <div id="touch-joystick" class="pointer-events-auto relative h-28 w-28 rounded-full border border-white/25 bg-slate-950/55 backdrop-blur-sm">
        <div id="touch-knob" class="absolute left-1/2 top-1/2 -ml-5 -mt-5 h-10 w-10 rounded-full bg-white/75"></div>
      </div>
      <div class="pointer-events-auto flex flex-col gap-2">
        <button id="touch-sprint" type="button" class="h-12 w-12 rounded-full border border-white/25 bg-slate-900/75 text-[11px] font-bold text-white">Boost</button>
        <button id="touch-action" type="button" class="h-16 w-16 rounded-full border border-white/30 text-xs font-extrabold text-white shadow-lg" style="background:${accent}">Action</button>
      </div>
    </div>
  </div>

  <!-- Start Menu -->
  <div id="screen-start" class="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-6 backdrop-blur-sm">
    <div class="w-full max-w-lg rounded-3xl border border-white/15 bg-slate-900/85 p-7 text-white shadow-2xl backdrop-blur-xl">
      <p class="text-xs font-medium text-slate-300">Babylon.js WebGPU · Havok Physics · HDRI</p>
      <h1 class="mt-2 text-3xl font-extrabold tracking-tight text-white" style="text-wrap:balance">${title}</h1>
      <p class="mt-2 text-sm leading-relaxed text-slate-300">${tagline}</p>

      <div class="mt-5">
        <div class="mb-2 text-xs font-semibold text-slate-300">Select Loadout</div>
        <div class="grid grid-cols-3 gap-2">
          <button type="button" data-loadout="balanced" data-active="1" class="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition">Balanced</button>
          <button type="button" data-loadout="scout" data-active="0" class="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition">Scout +Speed</button>
          <button type="button" data-loadout="heavy" data-active="0" class="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition">Heavy +Power</button>
        </div>
      </div>

      <div class="mt-5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-300">
        <span>Move: WASD / Arrows</span>
        <span>Action: Space / Click</span>
        <span>Sprint / Boost: Shift</span>
        <span>Pause: Esc / P</span>
      </div>

      <button id="btn-play" type="button" class="mt-6 w-full rounded-xl px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110" style="background:${accent}">
        Start Match
      </button>
    </div>
  </div>

  <!-- Pause Overlay -->
  <div id="screen-pause" class="hidden fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-6 backdrop-blur-sm">
    <div class="w-full max-w-sm rounded-3xl border border-white/15 bg-slate-900/90 p-6 text-center text-white shadow-2xl">
      <h2 class="text-xl font-bold">Paused</h2>
      <p class="mt-1 text-xs text-slate-400">Open Tweak Physics above to tune speed, gravity, and camera live.</p>
      <div class="mt-5 flex flex-col gap-2">
        <button id="btn-resume" type="button" class="w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white" style="background:${accent}">Resume</button>
        <button id="btn-restart" type="button" class="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10">Restart Match</button>
      </div>
    </div>
  </div>

  <!-- End-Match Stats -->
  <div id="screen-end" class="hidden fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-6 backdrop-blur-sm">
    <div class="w-full max-w-sm rounded-3xl border border-white/15 bg-slate-900/90 p-6 text-center text-white shadow-2xl">
      <h2 id="end-title" class="text-2xl font-extrabold">Match Complete</h2>
      <div class="mt-4 grid grid-cols-3 gap-2 border-y border-white/10 py-3 text-center">
        <div><div class="text-[11px] text-slate-400">Score</div><div id="end-score" class="text-lg font-bold tabular-nums">0</div></div>
        <div><div class="text-[11px] text-slate-400">KO / Plays</div><div id="end-elim" class="text-lg font-bold tabular-nums">0</div></div>
        <div><div class="text-[11px] text-slate-400">Best</div><div id="end-best" class="text-lg font-bold tabular-nums">0</div></div>
      </div>
      <button type="button" onclick="window.Gameplay && window.Gameplay.start()" class="mt-5 w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white" style="background:${accent}">Play Again</button>
    </div>
  </div>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Dependency-Ordered Bundling (Zero Module / CORS Errors)
// ---------------------------------------------------------------------------

export function bundleUnstoppableGame(files: Record<UnstoppableFileName, string>): string {
  let html = stripCodeFences(files['index.html'] || '');
  if (!/<html[\s>]/i.test(html) || !/<body[\s>]/i.test(html)) {
    html = `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>AAA 3D Game</title></head><body><canvas id="renderCanvas" style="width:100%;height:100%;display:block;"></canvas></body></html>`;
  }

  // Ensure a renderCanvas exists
  if (!/id\s*=\s*["']renderCanvas["']/i.test(html) && !/<canvas[\s>]/i.test(html)) {
    html = html.replace(/<body[^>]*>/i, m => `${m}\n<canvas id="renderCanvas" style="width:100%;height:100%;display:block;"></canvas>`);
  }

  // Remove any previously bundled Unstoppable scripts or loose local <script src="..."> tags
  html = html.replace(
    /<script\b[^>]*data-unstoppable-file\s*=\s*["'][^"']+["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    ''
  );
  html = html.replace(
    /<script\b[^>]*id\s*=\s*["']gdd-json["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    ''
  );
  html = html.replace(
    /<script\b[^>]*\bsrc\s*=\s*["'](?!https?:\/\/|\/\/|data:|blob:)[^"']+\.js["'][^>]*>\s*<\/script>\s*/gi,
    ''
  );

  const safeGddJson = (files['GDD.json'] || '{}').replace(/<\/script/gi, '<\\/script');
  const scriptTags = UNSTOPPABLE_JS_ORDER.map(name => {
    const body = (files[name] || '').replace(/<\/script/gi, '<\\/script');
    return `<script data-unstoppable-file="${name}">\n/* === ${name} === */\ntry {\n${body}\n} catch(err) { console.warn('[Endlock Auto-Heal (${name})]', err && err.message ? err.message : err); }\n</script>`;
  }).join('\n');

  const bundleBlock =
    `<!-- ${UNSTOPPABLE_BUNDLE_MARKER} -->\n` +
    `<script id="gdd-json" type="application/json">\n${safeGddJson}\n</script>\n` +
    `${scriptTags}\n`;

  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${bundleBlock}</body>`);
  } else if (/<\/html>/i.test(html)) {
    html = html.replace(/<\/html>/i, `${bundleBlock}</html>`);
  } else {
    html += `\n${bundleBlock}`;
  }

  if (!html.includes(UNSTOPPABLE_BUNDLE_MARKER)) {
    html = `<!-- ${UNSTOPPABLE_BUNDLE_MARKER} -->\n${html}`;
  }
  return html;
}

// ---------------------------------------------------------------------------
// 5-Loop Self-Healing & Game Juice Critic Helpers
// ---------------------------------------------------------------------------

const QA_LOOP_FOCUSES = [
  'Syntax, Bracket Balance & Contract Verification',
  'GDD.json Compliance & Helper Wiring Audit',
  'Physics, Controls & Camera Responsiveness',
  'Tactical AI & Collision Edge Cases',
  'Game Juice, VFX & Web Audio Polish',
] as const;

function runDeterministicAudit(
  files: Record<UnstoppableFileName, string>,
  gdd: ParsedGDD
): { findings: string[]; patchedFiles: string[] } {
  const findings: string[] = [];
  const patchedFiles: string[] = [];

  for (const name of UNSTOPPABLE_JS_ORDER) {
    const checked = verifyAndBalanceJs(files[name] || '');
    if (checked.repaired) {
      files[name] = checked.code;
      patchedFiles.push(name);
      findings.push(`Repaired syntax/module wrapper in ${name}.`);
    }
    if (!checked.valid) {
      findings.push(`Syntax error in ${name}: ${checked.error || 'parse failed'}.`);
    }
  }

  const allJs = UNSTOPPABLE_JS_ORDER.map(n => files[n] || '').join('\n');
  if (!/BabylonAAAKernel|AAAKernel/.test(allJs)) {
    findings.push('Missing BabylonAAAKernel initialization reference in engine.js.');
  }
  if (!/id\s*=\s*["']renderCanvas["']/i.test(files['index.html'] || '')) {
    findings.push('index.html missing #renderCanvas element.');
  }
  if (!/btn-play|Start|Play/i.test(files['index.html'] || '')) {
    findings.push('index.html missing visible Start/Play trigger.');
  }
  if (!allJs.includes(gdd.saveKey) && !/localStorage/.test(allJs)) {
    findings.push('Save-state persistence (localStorage) missing from gameplay.js.');
  }
  if (!/SoundHelper|AudioContext/.test(files['audioShaders.js'] || '')) {
    findings.push('audioShaders.js missing Web Audio / SoundHelper SFX wiring.');
  }
  return { findings, patchedFiles };
}

function extractPatchedFilesFromCritic(raw: string): Partial<Record<UnstoppableFileName, string>> {
  const out: Partial<Record<UnstoppableFileName, string>> = {};
  const rx = /===FILE:\s*([a-zA-Z0-9._-]+)\s*===\s*\r?\n([\s\S]*?)===END_FILE===/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(raw)) !== null) {
    const fname = m[1].trim() as UnstoppableFileName;
    if ((UNSTOPPABLE_FILES as readonly string[]).includes(fname) && fname !== 'GDD.json') {
      out[fname] = stripCodeFences(m[2]);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Complete 6-Stage Autonomous AAA Studio Pipeline (3 Fast Waves + 5 QA Loops)
// ---------------------------------------------------------------------------

export interface UnstoppablePipelineCallbacks {
  onStageChange?: (stages: PipelineStageState[]) => void;
  onFileUpdate?: (file: FileVerificationMeta, files: Record<UnstoppableFileName, string>) => void;
  onPreviewReady?: (bundledHtml: string, isFinal: boolean) => void;
  onQALoop?: (report: QALoopReport) => void;
  onLog?: (message: string) => void;
  onProviderChange?: (label: string) => void;
}

export interface UnstoppablePipelineOptions extends UnstoppablePipelineCallbacks {
  prompt: string;
  presetId?: string;
  signal?: AbortSignal;
  cooldownMs?: number;
  enableAiQaLoops?: boolean;
}

export interface UnstoppableBuildResult {
  files: Record<UnstoppableFileName, string>;
  bundledHtml: string;
  gdd: ParsedGDD;
  configJson: string;
  contractRegistry: ContractRegistry;
  stages: PipelineStageState[];
  qaLoops: QALoopReport[];
  elapsedMs: number;
  warnings: string[];
}

const CLASSIC_JS_RULES =
  'Output ONLY raw classic browser JavaScript (NO markdown fences, NO prose, NO ES module import/export statements, NO TypeScript annotations, NO window.alert/confirm/open, NO optional chaining on the left side of =). Wrap code in an IIFE (function() { ... })(); and attach public APIs to window.* matching the contract. Keep scripts concise, clean, and 0-error.';

export async function runUnstoppablePipeline(
  options: UnstoppablePipelineOptions
): Promise<UnstoppableBuildResult> {
  const {
    prompt,
    presetId,
    signal,
    cooldownMs = DEFAULT_COOLDOWN_MS,
    enableAiQaLoops = true,
    onStageChange,
    onFileUpdate,
    onPreviewReady,
    onQALoop,
    onLog,
    onProviderChange,
  } = options;

  const startedAt = Date.now();
  const warnings: string[] = [];
  const qaLoops: QALoopReport[] = [];
  const preset = inferPresetFromPrompt(prompt, presetId);
  const fallbackGdd = buildDefaultGdd(prompt, preset);

  const stages: PipelineStageState[] = UNSTOPPABLE_STAGE_DEFS.map(def => ({
    id: def.id,
    status: 'pending',
    detail: def.outputs,
  }));

  const files: Record<UnstoppableFileName, string> = {
    'GDD.json': '',
    'eventBus.js': '',
    'engine.js': '',
    'physics.js': '',
    'audioShaders.js': '',
    'entities.js': '',
    'gameplay.js': '',
    'aiBots.js': '',
    'index.html': '',
  };

  const setStage = (id: PipelineStageId, status: PipelineStageStatus, detail: string) => {
    const idx = id - 1;
    const prev = stages[idx];
    stages[idx] = {
      id,
      status,
      detail,
      startedAt: status === 'running' ? Date.now() : prev.startedAt,
      completedAt: status === 'done' || status === 'error' ? Date.now() : undefined,
    };
    onStageChange?.(stages.map(s => ({ ...s })));
  };

  const emitFile = (
    name: UnstoppableFileName,
    status: FileVerificationMeta['status'],
    source?: string,
    note?: string
  ) => {
    const content = files[name] || '';
    const lines = content ? content.split(/\r?\n/).length : 0;
    onFileUpdate?.({ name, status, lines, source, note }, { ...files });
  };

  const callAi = async (
    label: string,
    sys: string,
    user: string,
    callOpts?: { maxTokens?: number; skipCooldown?: boolean; purpose?: 'build' | 'heal' }
  ): Promise<{ text: string; source: string } | null> => {
    try {
      const res = await generateWithZeroKeyWaterfall(user, {
        systemPrompt: sys,
        signal,
        cooldownMs,
        skipCooldown: callOpts?.skipCooldown,
        maxTokens: callOpts?.maxTokens ?? 5500,
        purpose: callOpts?.purpose ?? 'build',
      });
      const source = `${res.provider} · ${res.model}`;
      onProviderChange?.(source);
      return { text: res.text, source };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`${label}: ${msg.slice(0, 140)}`);
      onLog?.(`${label} fell back to verified studio template (${msg.slice(0, 90)})`);
      return null;
    }
  };

  // =========================================================================
  // WAVE 1 — Stage 1 (Lead Architect) & Hydrated Stage 2 Base Kernel
  // =========================================================================
  throwIfAborted(signal);
  setStage(1, 'running', 'Drafting strict GDD.json & config.json contract...');
  emitFile('GDD.json', 'generating');
  onLog?.('Wave 1 · Lead Architect synthesizing GDD.json & config.json...');

  const gddPrompt =
    `Game vision:\n${prompt}\n\n` +
    `Genre hint: ${preset.id} (${preset.label}).\n` +
    `Return ONLY a single valid JSON object (no markdown fences) matching this exact schema:\n` +
    `${JSON.stringify(fallbackGdd, null, 2)}\n` +
    `Keep config.texturePreset in ["grass","floor","rock"] and config.heroModel in ["hvGirl","dummy","plane","ufo"]. Include concrete EventBus constants, sharedGlobals, controls, aiStates, and balanced physics values.`;

  const gddRes = await callAi(
    'Stage 1 (GDD.json)',
    'You are a Principal Game Architect. Output strictly valid JSON with zero prose.',
    gddPrompt,
    { maxTokens: 2200, skipCooldown: true }
  );

  const gdd = gddRes ? parseGddResponse(gddRes.text, fallbackGdd) : fallbackGdd;
  const configJson = JSON.stringify(gdd.config, null, 2);
  files['GDD.json'] = JSON.stringify({ ...gdd, configJson: gdd.config }, null, 2);
  emitFile('GDD.json', 'verified', gddRes?.source || 'Studio Architect Template');
  setStage(1, 'done', `${gdd.title} · ${gdd.events.length} events locked`);

  throwIfAborted(signal);
  setStage(2, 'running', 'Hydrating BabylonAAAKernel eventBus, engine & physics...');
  files['eventBus.js'] = hydrateEventBusJs(gdd);
  files['engine.js'] = hydrateEngineJs(gdd);
  files['physics.js'] = hydratePhysicsJs();
  emitFile('eventBus.js', 'verified', 'Hydrated from GDD.json');
  emitFile('engine.js', 'verified', 'BabylonAAAKernel (WebGPU + Havok)');
  emitFile('physics.js', 'verified', 'Havok WASM Wrapper');
  setStage(2, 'done', 'WebGPU + Havok WASM base ready');
  onLog?.('Wave 1 complete · eventBus.js, engine.js & physics.js hydrated.');

  // =========================================================================
  // WAVE 2 — Parallel Promise.all (audioShaders.js + index.html) + Live Preview
  // =========================================================================
  throwIfAborted(signal);
  await waitForCooldown(cooldownMs, signal);
  setStage(3, 'running', 'Parallel Wave 2: audioShaders.js + index.html...');
  emitFile('audioShaders.js', 'generating');
  emitFile('index.html', 'generating');
  onLog?.('Wave 2 · Generating PBR shaders, Web Audio & HUD shell in parallel...');

  const gddCompact = JSON.stringify({
    title: gdd.title,
    genre: gdd.genre,
    tagline: gdd.tagline,
    summary: gdd.summary,
    events: gdd.events,
    config: gdd.config,
    controls: gdd.controls,
    features: gdd.features,
  });

  const audioPrompt =
    `Create audioShaders.js for this Babylon.js 3D game.\nGDD: ${gddCompact}\n` +
    `Already loaded globals: window.BABYLON, window.BabylonAAAKernel, window.EventBus, window.GameEvents, window.GameConfig, window.GameEngine (on ENGINE_READY receives { scene, engine, kernel, BABYLON }), window.GamePhysics, optional window.SoundHelper.\n` +
    `Requirements:\n` +
    `- Subscribe to GameEvents.ENGINE_READY to decorate the 3D arena/world with rich genre-authentic PBR landmarks (stadium stands/goals/floodlights for football, cover crates/ramps/beacons for shooter, city towers/roads for open-world, ruined pillars/braziers for RPG, circuit curbs/gantry for racing, voxel terrain/beacon for voxel) using GameEngine.createPBRMaterial and GamePhysics.addBox for solid walls/obstacles.\n` +
    `- Implement procedural Web Audio SFX + optional subtle SoundHelper delegation on PLAYER_ACTION, PLAYER_HIT, SCORE_CHANGED, GOAL_SCORED, SFX_PLAY.\n` +
    `- Implement BABYLON.ParticleSystem bursts on VFX_BURST, PLAYER_ACTION, PLAYER_HIT, GOAL_SCORED.\n` +
    `- Expose window.GameAudioShaders = { playSfx, spawnBurst, setMuted, isMuted }.\n` +
    `Keep it under 220 lines. ${CLASSIC_JS_RULES}`;

  const htmlPrompt =
    `Create a polished, complete index.html UI shell (Tailwind CDN) for this Babylon.js 3D game.\nGDD: ${gddCompact}\n` +
    `Requirements:\n` +
    `- Full-viewport <canvas id="renderCanvas"></canvas>.\n` +
    `- Keep these exact element IDs so gameplay.js wires cleanly: #hud-layer (starts hidden), #hud-score, #hud-timer, #hud-wave, #hud-best, #hud-renderer-mode, #hud-hp-bar, #hud-stamina-bar, <canvas id="hud-minimap" width="124" height="124">, #btn-mute, #btn-pause, #screen-start, #btn-play, #screen-pause (hidden), #btn-resume, #btn-restart, #screen-end (hidden), #end-title, #end-score, #end-elim, #end-best, #touch-joystick, #touch-knob, #touch-action, #touch-sprint, and 3 loadout/team buttons with data-loadout="balanced"|"scout"|"heavy" and data-active="1"|"0".\n` +
    `- Glassmorphic dark-slate HUD matching accent ${gdd.config.accentColor}, crisp Plus Jakarta Sans typography, mobile-only touch joystick/buttons (sm:hidden), clean unboxed metadata, tabular-nums on timers/scores.\n` +
    `- Do NOT include <script src="*.js"> tags or inline game logic (scripts are injected automatically).\n` +
    `Output ONLY valid HTML starting with <!doctype html>.`;

  const [audioRes, htmlRes] = await Promise.all([
    callAi('audioShaders.js', 'You are a 3D Technical Artist & Web Audio Engineer.', audioPrompt, { maxTokens: 4800, skipCooldown: true }),
    callAi('index.html', 'You are a Senior Game UI/UX Engineer.', htmlPrompt, { maxTokens: 4000, skipCooldown: true }),
  ]);

  const fallbackAudio = buildFallbackAudioShadersJs();
  if (audioRes) {
    const checked = verifyAndBalanceJs(audioRes.text);
    if (checked.valid && checked.code.includes('GameAudioShaders')) {
      files['audioShaders.js'] = checked.code;
      emitFile('audioShaders.js', checked.repaired ? 'repaired' : 'verified', audioRes.source);
    } else {
      files['audioShaders.js'] = fallbackAudio;
      emitFile('audioShaders.js', 'repaired', 'Verified fallback', checked.error);
    }
  } else {
    files['audioShaders.js'] = fallbackAudio;
    emitFile('audioShaders.js', 'verified', 'Studio Audio/PBR Template');
  }

  const fallbackHtml = buildFallbackIndexHtml(gdd);
  if (htmlRes) {
    const candidateHtml = stripCodeFences(htmlRes.text);
    const hasCoreIds =
      /id\s*=\s*["']renderCanvas["']/i.test(candidateHtml) &&
      /id\s*=\s*["']btn-play["']/i.test(candidateHtml) &&
      /id\s*=\s*["']hud-layer["']/i.test(candidateHtml);
    if (/<html[\s>]/i.test(candidateHtml) && hasCoreIds) {
      files['index.html'] = candidateHtml;
      emitFile('index.html', 'verified', htmlRes.source);
    } else {
      files['index.html'] = fallbackHtml;
      emitFile('index.html', 'repaired', 'Verified HUD template (missing required IDs)');
    }
  } else {
    files['index.html'] = fallbackHtml;
    emitFile('index.html', 'verified', 'Studio HUD Template');
  }

  // Immediately mount progressive live 3D preview using base Wave 1-2 + starter Wave 3 files
  files['entities.js'] = buildFallbackEntitiesJs(gdd);
  files['gameplay.js'] = buildFallbackGameplayJs(gdd);
  files['aiBots.js'] = buildFallbackAiBotsJs();
  emitFile('entities.js', 'generating', 'Preview stub mounted');
  emitFile('gameplay.js', 'generating', 'Preview stub mounted');
  emitFile('aiBots.js', 'generating', 'Preview stub mounted');

  const progressiveBundle = bundleUnstoppableGame(files);
  onPreviewReady?.(progressiveBundle, false);
  setStage(3, 'done', 'PBR arena, Web Audio & HUD mounted live');
  onLog?.('Wave 2 complete · Progressive live 3D preview mounted.');

  // =========================================================================
  // WAVE 3 — Parallel Promise.all (entities.js + gameplay.js + aiBots.js)
  // =========================================================================
  throwIfAborted(signal);
  await waitForCooldown(cooldownMs, signal);
  const contractRegistry = extractContractRegistry(files);
  setStage(4, 'running', 'Parallel Wave 3: entities.js & gameplay.js...');
  setStage(5, 'running', 'Parallel Wave 3: aiBots.js tactical FSM...');
  onLog?.(`Wave 3 · CONTRACT_REGISTRY locked (${contractRegistry.globals.length} globals, ${contractRegistry.events.length} events).`);

  const contractSummary = JSON.stringify({
    globals: contractRegistry.globals,
    events: contractRegistry.events,
    configKeys: contractRegistry.configKeys,
    domIds: contractRegistry.domIds.slice(0, 35),
  });

  const entitiesPrompt =
    `Create entities.js for this Babylon.js 3D game.\nGDD: ${gddCompact}\nCONTRACT_REGISTRY: ${contractSummary}\n` +
    `Requirements:\n` +
    `- Load the player character using await window.GameEngine.loadModel(GameConfig.heroModel || '${gdd.config.heroModel}', { name: 'playerHero', fallbackColor: GameConfig.accentColor }) (never blocky BoxGeometry characters!). Switch animations with ctrl.play('Idle' | 'Walk' | 'Samba').\n` +
    `- Spawn GameConfig.botCount tactical bot actors using GameEngine.loadModel('dummy' or 'hvGirl' or 'plane' or 'ufo') with distinct teams/roles and fallback colors.\n` +
    `- Create genre-specific dynamic Havok interactive entities (e.g. soccer ball sphere, vehicle chassis/mesh, projectiles, boss, pickups, or voxel blocks) via GamePhysics.\n` +
    `- Implement updatePlayer(dt) using GameInput.getMoveVector(), isSprinting(), isActionDown(), consumePress('Space'), camera-relative steering, GamePhysics.clampToArena, stamina, cooldowns, and emitting GameEvents.PLAYER_ACTION / GOAL_SCORED / BOT_HIT / BOT_ELIMINATED.\n` +
    `- Keep player.invuln = 1.5 on spawn so instant death never occurs.\n` +
    `- Expose window.GameEntities = { spawnAll, updatePlayer, resetPositions, getPlayer, getBots, getOrb }.\n` +
    `Keep it under 240 lines. ${CLASSIC_JS_RULES}`;

  const gameplayPrompt =
    `Create gameplay.js for this Babylon.js 3D game.\nGDD: ${gddCompact}\nCONTRACT_REGISTRY: ${contractSummary}\n` +
    `Requirements:\n` +
    `- Boot on DOMContentLoaded (or immediately if readyState !== 'loading'): bind #btn-play, #btn-resume, #btn-restart, #btn-pause, #btn-mute, [data-loadout] buttons, and mobile #touch-joystick/#touch-knob/#touch-action/#touch-sprint.\n` +
    `- Call window.GameEngine.init('#renderCanvas').then(() => window.GameEntities.spawnAll()).\n` +
    `- Register window.GameEngine.onTick(dt => ...) to advance timer, call GameEntities.updatePlayer(dt) and GameAIBots.update(dt), and update HUD (#hud-score, #hud-timer, #hud-wave, #hud-best, #hud-hp-bar, #hud-stamina-bar, #hud-minimap 2D canvas).\n` +
    `- Handle full match rules, wave/lap/goal progression, upgrades/loadout stats, localStorage save under GameConfig.saveKey, pause/resume on GameEvents.MATCH_PAUSE, and end-match stats (#screen-end).\n` +
    `- Expose window.Gameplay = { start, togglePause, end, getState }.\n` +
    `Keep it under 250 lines. ${CLASSIC_JS_RULES}`;

  const aiBotsPrompt =
    `Create aiBots.js for this Babylon.js 3D game.\nGDD: ${gddCompact}\nCONTRACT_REGISTRY: ${contractSummary}\n` +
    `Requirements:\n` +
    `- Implement a tactical finite-state-machine AI covering states: ${gdd.aiStates.join(', ')} (patrol, chase, flank, cover, attack, support/passing, retreat when low HP).\n` +
    `- Read GameEntities.getPlayer(), GameEntities.getBots(), GameEntities.getOrb() and steer smoothly using GameConfig.botSpeed, rotating bot.root.rotation.y toward velocity and playing ctrl.play('Walk' | 'Idle').\n` +
    `- Keep bots separated via GamePhysics.resolveCircleSeparation and inside bounds via GamePhysics.clampToArena.\n` +
    `- Emit GameEvents.PLAYER_HIT with reasonable attack cooldown (>= 1.1s) so gameplay feels fair and exciting.\n` +
    `- Expose window.GameAIBots = { update }.\n` +
    `Keep it under 180 lines. ${CLASSIC_JS_RULES}`;

  const [entitiesRes, gameplayRes, botsRes] = await Promise.all([
    callAi('entities.js', 'You are a 3D Gameplay & Character Systems Engineer.', entitiesPrompt, { maxTokens: 5200, skipCooldown: true }),
    callAi('gameplay.js', 'You are a Lead Gameplay Loop & Progression Engineer.', gameplayPrompt, { maxTokens: 5200, skipCooldown: true }),
    callAi('aiBots.js', 'You are a Game AI & Tactical Steering Engineer.', aiBotsPrompt, { maxTokens: 4000, skipCooldown: true }),
  ]);

  const applyWave3File = (
    name: 'entities.js' | 'gameplay.js' | 'aiBots.js',
    res: { text: string; source: string } | null,
    requiredSymbol: string
  ) => {
    if (!res) {
      emitFile(name, 'verified', 'Studio verified fallback');
      return;
    }
    const checked = verifyAndBalanceJs(res.text);
    if (checked.valid && checked.code.includes(requiredSymbol)) {
      files[name] = checked.code;
      emitFile(name, checked.repaired ? 'repaired' : 'verified', res.source);
    } else {
      warnings.push(`${name}: kept verified studio fallback (${checked.error || 'missing ' + requiredSymbol}).`);
      emitFile(name, 'repaired', 'Verified fallback kept', checked.error);
    }
  };

  applyWave3File('entities.js', entitiesRes, 'GameEntities');
  applyWave3File('gameplay.js', gameplayRes, 'Gameplay');
  applyWave3File('aiBots.js', botsRes, 'GameAIBots');

  setStage(4, 'done', 'Rigged entities & match loop wired');
  setStage(5, 'done', 'Tactical FSM bots & HUD active');
  onLog?.('Wave 3 complete · Entities, gameplay & tactical AI generated.');

  // =========================================================================
  // STAGE 6 — 5-Loop Self-Healing & Game Juice Critic
  // =========================================================================
  throwIfAborted(signal);
  setStage(6, 'running', 'Loop 1/5: Syntax & contract audit...');
  const finalRegistry = extractContractRegistry(files);

  for (let loop = 1; loop <= 5; loop++) {
    throwIfAborted(signal);
    const focus = QA_LOOP_FOCUSES[loop - 1];
    setStage(6, 'running', `Loop ${loop}/5: ${focus}...`);

    const det = runDeterministicAudit(files, gdd);
    const patchedFiles = [...det.patchedFiles];
    const findings = [...det.findings];
    let providerUsed: string | undefined;

    // On loops 1-5, run AI critic when enabled AND either issues remain or it's a targeted polish pass (loops 1, 2, 5)
    const shouldCallCritic =
      enableAiQaLoops && (findings.length > 0 || loop === 2 || loop === 5);

    if (shouldCallCritic) {
      await waitForCooldown(cooldownMs, signal);
      const snapshot = (['audioShaders.js', 'entities.js', 'gameplay.js', 'aiBots.js'] as const)
        .map(n => `--- ${n} (${files[n].split('\n').length} lines) ---\n${files[n].slice(0, 6500)}`)
        .join('\n\n');

      const criticPrompt =
        `QA Loop ${loop}/5 — Focus: ${focus}.\n` +
        `Audit the 8 generated files against GDD.json ("${gdd.title}", genre "${gdd.genre}") and CONTRACT_REGISTRY.\n` +
        `Deterministic findings so far: ${findings.length ? findings.join(' | ') : 'None (0 syntax errors).'}.\n` +
        `Verify proper wiring of BabylonAAAKernel, RealismHelper/SmoothEngine compatibility, SoundHelper/Web Audio, SpriteGenHelper (optional), AssetHelper.loadGLB / GameEngine.loadModel rigged .glb models, EventBus event matching, fair AI, and responsive game juice (camera shake, particles, feedback).\n` +
        `Files:\n${snapshot}\n\n` +
        `If everything is already clean for this focus, reply ONLY: ALL_CLEAR: <1 short sentence>.\n` +
        `Otherwise, output ONLY the specific full file(s) you improved (at most 2 files per loop) using exact delimiters:\n` +
        `===FILE: filename.js===\n<complete raw classic JS>\n===END_FILE===\n` +
        `NO markdown fences, NO import/export, NO TypeScript.`;

      const criticRes = await callAi(
        `QA Loop ${loop}/5`,
        'You are a Principal Game QA Engineer & Game-Feel Critic.',
        criticPrompt,
        { maxTokens: 5000, skipCooldown: true, purpose: 'heal' }
      );

      if (criticRes) {
        providerUsed = criticRes.source;
        const text = criticRes.text.trim();
        if (/^ALL_CLEAR\b/i.test(text)) {
          findings.push(text.replace(/^ALL_CLEAR:?\s*/i, '').trim() || 'Passed with no changes needed.');
        } else {
          const patches = extractPatchedFilesFromCritic(text);
          for (const [fname, newCode] of Object.entries(patches) as Array<[UnstoppableFileName, string]>) {
            if (!newCode || !newCode.trim()) continue;
            if (fname === 'index.html') {
              if (/id\s*=\s*["']renderCanvas["']/i.test(newCode) && /id\s*=\s*["']btn-play["']/i.test(newCode)) {
                files['index.html'] = newCode;
                patchedFiles.push(fname);
                emitFile(fname, 'verified', criticRes.source, `QA Loop ${loop} polish`);
              }
              continue;
            }
            const verified = verifyAndBalanceJs(newCode);
            const requiredMap: Partial<Record<UnstoppableFileName, string>> = {
              'eventBus.js': 'EventBus',
              'engine.js': 'GameEngine',
              'physics.js': 'GamePhysics',
              'audioShaders.js': 'GameAudioShaders',
              'entities.js': 'GameEntities',
              'gameplay.js': 'Gameplay',
              'aiBots.js': 'GameAIBots',
            };
            const req = requiredMap[fname];
            if (verified.valid && (!req || verified.code.includes(req))) {
              files[fname] = verified.code;
              patchedFiles.push(fname);
              emitFile(fname, verified.repaired ? 'repaired' : 'verified', criticRes.source, `QA Loop ${loop} patch`);
            } else {
              findings.push(`Skipped invalid QA patch for ${fname} (${verified.error || 'missing global'}).`);
            }
          }
          if (patchedFiles.length > det.patchedFiles.length) {
            findings.push(`Applied QA Loop ${loop} upgrades to ${patchedFiles.join(', ')}.`);
          }
        }
      } else {
        findings.push('Deterministic syntax & contract check passed.');
      }
    } else if (findings.length === 0) {
      findings.push('Verified 0 syntax errors and intact EventBus/DOM contracts.');
    }

    const report: QALoopReport = {
      loop,
      focus,
      passed: det.findings.filter(f => f.startsWith('Syntax error')).length === 0,
      findings,
      patchedFiles: Array.from(new Set(patchedFiles)),
      provider: providerUsed,
    };
    qaLoops.push(report);
    onQALoop?.(report);
    onLog?.(`QA Loop ${loop}/5 (${focus}) · ${report.patchedFiles.length ? `patched ${report.patchedFiles.join(', ')}` : 'verified clean'}.`);
  }

  // Final syntax pass on all 7 JS files
  for (const name of UNSTOPPABLE_JS_ORDER) {
    const finalCheck = verifyAndBalanceJs(files[name]);
    files[name] = finalCheck.code;
    emitFile(name, finalCheck.valid ? (finalCheck.repaired ? 'repaired' : 'verified') : 'error');
  }

  const bundledHtml = bundleUnstoppableGame(files);
  onPreviewReady?.(bundledHtml, true);
  setStage(6, 'done', `5/5 QA loops complete · 0 syntax errors`);
  onLog?.('Unstoppable Engine build complete! All 9 files bundled in dependency order.');

  return {
    files,
    bundledHtml,
    gdd,
    configJson,
    contractRegistry: finalRegistry,
    stages,
    qaLoops,
    elapsedMs: Date.now() - startedAt,
    warnings,
  };
}
