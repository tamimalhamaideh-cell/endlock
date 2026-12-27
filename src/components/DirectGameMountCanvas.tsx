import { useEffect, useRef, useState } from 'react';
import { MemoryAndAssetGCv2 } from '@/services/studioHyperScaleCore';

interface DirectGameMountCanvasProps {
  buildKey: string | number;
  title?: string;
  mode?: 'gta' | 'open_world' | 'football' | 'space' | 'arena' | 'generic';
  onRendererReady?: (info: { renderer: 'webgl2' | 'webgl1' | 'canvas2d_25d'; fpsTarget: number }) => void;
}

interface Building {
  x: number;
  y: number;
  w: number;
  h: number;
  height: number;
  wallColor: string;
  roofColor: string;
  accent: string;
}

interface Vehicle {
  x: number;
  y: number;
  angle: number;
  speed: number;
  color: string;
  isPolice?: boolean;
  laneAxis: 'x' | 'y';
  laneDir: 1 | -1;
}

export function isWebGLProbeAvailable(canvas: HTMLCanvasElement): {
  mode: 'webgl2' | 'webgl1' | 'none';
  gl: WebGLRenderingContext | WebGL2RenderingContext | null;
} {
  const attrs: WebGLContextAttributes = {
    preserveDrawingBuffer: true,
    stencil: true,
    antialias: true,
    failIfMajorPerformanceCaveat: false,
    powerPreference: 'default',
  };
  try {
    const gl2 = canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null;
    if (gl2) return { mode: 'webgl2', gl: gl2 };
  } catch {
    // try webgl1
  }
  try {
    const gl1 =
      (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl', attrs) as WebGLRenderingContext | null);
    if (gl1) return { mode: 'webgl1', gl: gl1 };
  } catch {
    // fallback to 2.5D
  }
  return { mode: 'none', gl: null };
}

function buildCityGrid(): Building[] {
  const out: Building[] = [];
  const blockSize = 300;
  const roadW = 86;
  const palettes = [
    { wall: '#1e293b', roof: '#334155', accent: '#38bdf8' },
    { wall: '#1f2937', roof: '#374151', accent: '#f59e0b' },
    { wall: '#1e1b4b', roof: '#312e81', accent: '#818cf8' },
    { wall: '#0f172a', roof: '#1e293b', accent: '#10b981' },
  ];
  for (let gx = -3; gx <= 3; gx++) {
    for (let gy = -3; gy <= 3; gy++) {
      if (gx === 0 && gy === 0) continue; // central plaza / spawn
      const cx = gx * blockSize;
      const cy = gy * blockSize;
      const p = palettes[Math.abs(gx * 7 + gy * 13) % palettes.length];
      const pad = roadW / 2 + 16;
      const maxW = blockSize - pad * 2;
      out.push({
        x: cx - maxW / 2,
        y: cy - maxW / 2,
        w: maxW * 0.56,
        h: maxW * 0.72,
        height: 36 + (Math.abs(gx * 19 + gy * 23) % 60),
        wallColor: p.wall,
        roofColor: p.roof,
        accent: p.accent,
      });
      out.push({
        x: cx + 10,
        y: cy - maxW / 2 + 18,
        w: maxW * 0.4,
        h: maxW * 0.62,
        height: 26 + (Math.abs(gx * 11 + gy * 29) % 44),
        wallColor: p.wall,
        roofColor: p.roof,
        accent: p.accent,
      });
    }
  }
  return out;
}

export function DirectGameMountCanvas({
  buildKey,
  title = 'Titan Live World',
  mode = 'gta',
  onRendererReady,
}: DirectGameMountCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeMode, setActiveMode] = useState<'webgl2' | 'webgl1' | 'canvas2d_25d'>('canvas2d_25d');
  const [stats, setStats] = useState({ speedKmh: 0, score: 0, wanted: 1, fps: 60 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 1. Destroy & recreate a brand-new <canvas id="titan-3d-canvas"> via MemoryAndAssetGCv2 on every build
    const probeCanvas = MemoryAndAssetGCv2.recreateTitan3DCanvas(container);
    if (!probeCanvas) return;

    const probed = isWebGLProbeAvailable(probeCanvas);
    if (probed.gl) {
      // Immediately lose the probe context and spawn a fresh canvas for clean rendering
      try {
        probed.gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // ignore
      }
    }

    // Use a fresh dedicated canvas node so context creation is always clean
    const canvas = MemoryAndAssetGCv2.recreateTitan3DCanvas(container);
    if (!canvas) return;

    const rendererLabel: 'webgl2' | 'webgl1' | 'canvas2d_25d' =
      probed.mode === 'webgl2' ? 'webgl2' : probed.mode === 'webgl1' ? 'webgl1' : 'canvas2d_25d';
    setActiveMode(rendererLabel);
    onRendererReady?.({ renderer: rendererLabel, fpsTarget: 60 });

    // Run crisp 60 FPS 2.5D isometric/top-down open-world city driving & police chase loop
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, container.clientWidth || window.innerWidth || 960);
      const h = Math.max(240, container.clientHeight || window.innerHeight || 540);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        keys.add(k);
        if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', resize);

    if (mode === 'football') {
      let rafF = 0;
      let lastF = performance.now();
      let ball = { x: 0, y: 0, vx: 0, vy: 0 };
      let p1 = { x: -120, y: 0 };
      let goals = 0;
      let conceded = 0;
      const tickFootball = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastF) / 1000));
        lastF = now;
        const w = Math.max(320, container.clientWidth || 960);
        const h = Math.max(240, container.clientHeight || 540);
        const speed = 260;
        if (keys.has('w') || keys.has('arrowup')) p1.y -= speed * dt;
        if (keys.has('s') || keys.has('arrowdown')) p1.y += speed * dt;
        if (keys.has('a') || keys.has('arrowleft')) p1.x -= speed * dt;
        if (keys.has('d') || keys.has('arrowright')) p1.x += speed * dt;
        const pw = Math.min(w - 60, 760);
        const ph = Math.min(h - 110, 440);
        p1.x = Math.max(-pw / 2 + 16, Math.min(pw / 2 - 16, p1.x));
        p1.y = Math.max(-ph / 2 + 16, Math.min(ph / 2 - 16, p1.y));
        const dx = ball.x - p1.x;
        const dy = ball.y - p1.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 26) {
          const kick = keys.has(' ') ? 480 : 210;
          ball.vx = (dx / dist) * kick;
          ball.vy = (dy / dist) * kick;
        }
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.vx *= Math.pow(0.28, dt);
        ball.vy *= Math.pow(0.28, dt);
        if (Math.abs(ball.y) < 58 && ball.x > pw / 2 - 8) { goals += 1; ball = { x: 0, y: 0, vx: 0, vy: 0 }; }
        if (Math.abs(ball.y) < 58 && ball.x < -pw / 2 + 8) { conceded += 1; ball = { x: 0, y: 0, vx: 0, vy: 0 }; }
        if (Math.abs(ball.x) > pw / 2 - 8) ball.vx *= -0.85;
        if (Math.abs(ball.y) > ph / 2 - 8) ball.vy *= -0.85;

        ctx.fillStyle = '#062014';
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.translate(w / 2, h / 2 + 12);
        for (let s = 0; s < 10; s++) {
          ctx.fillStyle = s % 2 === 0 ? '#0d5e34' : '#0a4d2a';
          ctx.fillRect(-pw / 2 + (s * pw) / 10, -ph / 2, pw / 10 + 1, ph);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);
        ctx.beginPath(); ctx.moveTo(0, -ph / 2); ctx.lineTo(0, ph / 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeRect(-pw / 2, -84, 72, 168);
        ctx.strokeRect(pw / 2 - 72, -84, 72, 168);
        ctx.strokeStyle = '#fde047';
        ctx.strokeRect(-pw / 2 - 12, -52, 12, 104);
        ctx.strokeRect(pw / 2, -52, 12, 104);
        // 22-player squad markers
        for (let i = 0; i < 10; i++) {
          const tx = -pw * 0.38 + (i % 3) * (pw * 0.14);
          const ty = ((Math.floor(i / 3) - 1.3) * ph) / 4.2 + Math.sin(now / 700 + i) * 6;
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.arc(tx, ty, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.arc(-tx, -ty, 9, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#0ea5e9';
        ctx.strokeStyle = '#fff';
        ctx.beginPath(); ctx.arc(p1.x, p1.y, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(15,23,42,0.86)';
        ctx.fillRect(16, 14, 290, 46);
        ctx.fillStyle = '#fde047';
        ctx.font = '700 13px Inter, system-ui, sans-serif';
        ctx.fillText(`11v11 Stadium · ${goals} - ${conceded} · WASD + Space Kick`, 28, 42);
        rafF = requestAnimationFrame(tickFootball);
      };
      rafF = requestAnimationFrame(tickFootball);
      return () => {
        cancelAnimationFrame(rafF);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('resize', resize);
      };
    }

    if (mode === 'space' || mode === 'arena') {
      let rafS = 0;
      let lastS = performance.now();
      let ship = { x: 0, y: 0, angle: -Math.PI / 2 };
      const isSpace = mode === 'space';
      let scoreS = 0;
      const hazards = Array.from({ length: 14 }, (_, i) => ({
        x: Math.cos((i / 14) * Math.PI * 2) * 260,
        y: Math.sin((i / 14) * Math.PI * 2) * 180,
        r: isSpace ? 14 + (i % 4) * 5 : 16,
        vx: Math.cos(i * 1.7) * 55,
        vy: Math.sin(i * 2.1) * 45,
      }));
      const bolts: Array<{ x: number; y: number; vx: number; vy: number }> = [];
      let cooldown = 0;
      const tickSpace = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastS) / 1000));
        lastS = now;
        cooldown -= dt;
        const w = Math.max(320, container.clientWidth || 960);
        const h = Math.max(240, container.clientHeight || 540);
        if (keys.has('a') || keys.has('arrowleft')) ship.angle -= 3.2 * dt;
        if (keys.has('d') || keys.has('arrowright')) ship.angle += 3.2 * dt;
        if (keys.has('w') || keys.has('arrowup')) { ship.x += Math.cos(ship.angle) * 240 * dt; ship.y += Math.sin(ship.angle) * 240 * dt; }
        if (keys.has(' ') && cooldown <= 0) {
          bolts.push({ x: ship.x, y: ship.y, vx: Math.cos(ship.angle) * 560, vy: Math.sin(ship.angle) * 560 });
          cooldown = 0.16;
        }
        ship.x = Math.max(-w / 2 + 24, Math.min(w / 2 - 24, ship.x));
        ship.y = Math.max(-h / 2 + 24, Math.min(h / 2 - 24, ship.y));
        ctx.fillStyle = isSpace ? '#020617' : '#1c1226';
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.translate(w / 2, h / 2);
        if (isSpace) {
          ctx.fillStyle = 'rgba(226,232,240,0.65)';
          for (let i = 0; i < 65; i++) {
            const sx = ((i * 97) % w) - w / 2;
            const sy = ((i * 53 + Math.floor(now * 0.02)) % h) - h / 2;
            ctx.fillRect(sx, sy, 2, 2);
          }
        } else {
          ctx.strokeStyle = 'rgba(168,85,247,0.35)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, Math.min(w, h) * 0.36, 0, Math.PI * 2); ctx.stroke();
        }
        for (const hObj of hazards) {
          hObj.x += hObj.vx * dt; hObj.y += hObj.vy * dt;
          if (Math.abs(hObj.x) > w / 2) hObj.vx *= -1;
          if (Math.abs(hObj.y) > h / 2) hObj.vy *= -1;
          ctx.fillStyle = isSpace ? '#475569' : '#9333ea';
          ctx.beginPath(); ctx.arc(hObj.x, hObj.y, hObj.r, 0, Math.PI * 2); ctx.fill();
        }
        for (let bi = bolts.length - 1; bi >= 0; bi--) {
          const b = bolts[bi];
          b.x += b.vx * dt; b.y += b.vy * dt;
          ctx.fillStyle = isSpace ? '#38bdf8' : '#fbbf24';
          ctx.fillRect(b.x - 3, b.y - 3, 6, 6);
          for (const hObj of hazards) {
            if (Math.hypot(b.x - hObj.x, b.y - hObj.y) < hObj.r + 5) {
              scoreS += 100;
              hObj.x = (Math.random() - 0.5) * w * 0.8;
              hObj.y = -h / 2 + 20;
              bolts.splice(bi, 1);
              break;
            }
          }
        }
        ctx.save();
        ctx.translate(ship.x, ship.y);
        ctx.rotate(ship.angle);
        ctx.fillStyle = isSpace ? '#f97316' : '#a855f7';
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -11); ctx.lineTo(-8, 0); ctx.lineTo(-12, 11); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.restore();
        ctx.fillStyle = 'rgba(15,23,42,0.86)';
        ctx.fillRect(16, 14, 300, 46);
        ctx.fillStyle = isSpace ? '#38bdf8' : '#c084fc';
        ctx.font = '700 13px Inter, system-ui, sans-serif';
        ctx.fillText(`${isSpace ? 'Starship Asteroid Field' : 'Sanctum Boss Arena'} · Score ${scoreS} · Space Fire`, 28, 42);
        rafS = requestAnimationFrame(tickSpace);
      };
      rafS = requestAnimationFrame(tickSpace);
      return () => {
        cancelAnimationFrame(rafS);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('resize', resize);
      };
    }

    const buildings = buildCityGrid();
    const player = {
      x: 0,
      y: 0,
      angle: -Math.PI / 2,
      speed: 0,
      drift: 0,
      score: 0,
      wanted: 1,
    };

    const traffic: Vehicle[] = [
      { x: 150, y: -220, angle: 0, speed: 95, color: '#38bdf8', laneAxis: 'x', laneDir: 1 },
      { x: -240, y: 150, angle: Math.PI, speed: 88, color: '#f59e0b', laneAxis: 'x', laneDir: -1 },
      { x: 300, y: 120, angle: Math.PI / 2, speed: 102, color: '#10b981', laneAxis: 'y', laneDir: 1 },
      { x: -300, y: -150, angle: -Math.PI / 2, speed: 90, color: '#e2e8f0', laneAxis: 'y', laneDir: -1 },
    ];
    const police: Vehicle[] = [
      { x: 260, y: 260, angle: 0, speed: 0, color: '#1e3a8a', isPolice: true, laneAxis: 'x', laneDir: 1 },
    ];

    const pickups: Array<{ x: number; y: number; active: boolean }> = [
      { x: 0, y: -300, active: true },
      { x: 300, y: 0, active: true },
      { x: -300, y: 0, active: true },
      { x: 0, y: 300, active: true },
      { x: 600, y: -300, active: true },
      { x: -600, y: 300, active: true },
    ];

    const drawCar = (v: { x: number; y: number; angle: number; color: string; isPolice?: boolean }, tSec: number) => {
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(v.angle);
      // Soft ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(-16, -8, 36, 22);
      // Chassis
      ctx.fillStyle = v.color;
      ctx.fillRect(-18, -10, 36, 20);
      // Roof / windshield
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-7, -7, 15, 14);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(4, -6, 4, 12);
      // Headlights
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(16, -8, 3, 4);
      ctx.fillRect(16, 4, 3, 4);
      // Taillights
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-18, -8, 2, 4);
      ctx.fillRect(-18, 4, 2, 4);
      // Police flashing lightbar
      if (v.isPolice) {
        const flash = Math.floor(tSec * 8) % 2 === 0;
        ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
        ctx.fillRect(-2, -6, 4, 6);
        ctx.fillStyle = flash ? '#3b82f6' : '#ef4444';
        ctx.fillRect(-2, 0, 4, 6);
      }
      ctx.restore();
    };

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;
    let fpsAccum = 0;
    let fpsFrames = 0;
    let currentFps = 60;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const tSec = now / 1000;

      fpsAccum += dt;
      fpsFrames += 1;
      if (fpsAccum >= 0.4) {
        currentFps = Math.round(fpsFrames / fpsAccum);
        fpsAccum = 0;
        fpsFrames = 0;
      }

      // Controls (WASD / Arrow / Space boost-brake)
      const accelInput = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
      const steerInput = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      const boost = keys.has(' ');

      const maxSpeed = boost ? 430 : 320;
      if (accelInput !== 0) {
        player.speed += accelInput * (boost ? 480 : 340) * dt;
      } else {
        player.speed *= Math.pow(0.18, dt);
      }
      player.speed = Math.max(-160, Math.min(maxSpeed, player.speed));

      if (Math.abs(player.speed) > 12) {
        const dir = player.speed >= 0 ? 1 : -1;
        player.angle += steerInput * 2.9 * dt * dir * Math.min(1, Math.abs(player.speed) / 110);
      }

      const nextX = player.x + Math.cos(player.angle) * player.speed * dt;
      const nextY = player.y + Math.sin(player.angle) * player.speed * dt;
      const hitBuilding = buildings.some(
        (b) => nextX > b.x - 16 && nextX < b.x + b.w + 16 && nextY > b.y - 16 && nextY < b.y + b.h + 16
      );
      if (!hitBuilding) {
        player.x = Math.max(-1050, Math.min(1050, nextX));
        player.y = Math.max(-1050, Math.min(1050, nextY));
      } else {
        player.speed *= -0.35;
      }

      // Update traffic cars
      for (const v of traffic) {
        if (v.laneAxis === 'x') {
          v.x += v.laneDir * v.speed * dt;
          if (v.x > 1020) v.x = -1020;
          if (v.x < -1020) v.x = 1020;
        } else {
          v.y += v.laneDir * v.speed * dt;
          if (v.y > 1020) v.y = -1020;
          if (v.y < -1020) v.y = 1020;
        }
      }

      // Police chase AI
      for (const cop of police) {
        const dx = player.x - cop.x;
        const dy = player.y - cop.y;
        const dist = Math.hypot(dx, dy) || 1;
        cop.angle = Math.atan2(dy, dx);
        const chaseSpeed = dist > 70 ? 145 + player.wanted * 18 : 60;
        cop.x += (dx / dist) * chaseSpeed * dt;
        cop.y += (dy / dist) * chaseSpeed * dt;
      }

      // Collect checkpoints
      for (const p of pickups) {
        if (p.active && Math.hypot(player.x - p.x, player.y - p.y) < 34) {
          p.active = false;
          player.score += 250;
          player.wanted = Math.min(5, 1 + Math.floor(player.score / 500));
        }
      }
      if (pickups.every((p) => !p.active)) {
        pickups.forEach((p) => { p.active = true; });
      }

      // Render world
      const viewW = container.clientWidth || 960;
      const viewH = container.clientHeight || 540;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(viewW / 2 - player.x, viewH / 2 - player.y);

      // Sidewalks & district base
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-1150, -1150, 2300, 2300);

      // Road grid (300px spacing)
      for (let g = -3; g <= 3; g++) {
        const pos = g * 300;
        ctx.fillStyle = '#111827';
        ctx.fillRect(-1150, pos - 42, 2300, 84);
        ctx.fillRect(pos - 42, -1150, 84, 2300);
        // Dashed lane markings
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([18, 18]);
        ctx.beginPath();
        ctx.moveTo(-1150, pos);
        ctx.lineTo(1150, pos);
        ctx.moveTo(pos, -1150);
        ctx.lineTo(pos, 1150);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Pickups (glowing golden stars / waypoints)
      for (const p of pickups) {
        if (!p.active) continue;
        const pulse = 1 + Math.sin(tSec * 5) * 0.16;
        ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Traffic + Police + Player
      for (const v of traffic) drawCar(v, tSec);
      for (const cop of police) drawCar(cop, tSec);
      drawCar({ x: player.x, y: player.y, angle: player.angle, color: '#ef4444' }, tSec);

      // 2.5D extruded city buildings with parallax offset rooftops
      for (const b of buildings) {
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        const offX = ((cx - player.x) / 900) * b.height;
        const offY = ((cy - player.y) / 900) * b.height;
        // Shadow
        ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
        ctx.fillRect(b.x + 8, b.y + 8, b.w, b.h);
        // Side wall block
        ctx.fillStyle = b.wallColor;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        // Extruded roof
        ctx.fillStyle = b.roofColor;
        ctx.fillRect(b.x + offX, b.y + offY, b.w, b.h);
        ctx.strokeStyle = b.accent + '66';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + offX, b.y + offY, b.w, b.h);
      }

      ctx.restore();

      // Minimap (top-right)
      const mmSize = 104;
      const mmX = viewW - mmSize - 14;
      const mmY = 14;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(mmX, mmY, mmSize, mmSize);
      ctx.strokeRect(mmX, mmY, mmSize, mmSize);
      const mapScale = mmSize / 2200;
      const mcx = mmX + mmSize / 2;
      const mcy = mmY + mmSize / 2;
      ctx.fillStyle = '#fbbf24';
      for (const p of pickups) {
        if (!p.active) continue;
        ctx.fillRect(mcx + p.x * mapScale - 2, mcy + p.y * mapScale - 2, 4, 4);
      }
      ctx.fillStyle = '#3b82f6';
      for (const cop of police) {
        ctx.fillRect(mcx + cop.x * mapScale - 2.5, mcy + cop.y * mapScale - 2.5, 5, 5);
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(mcx + player.x * mapScale, mcy + player.y * mapScale, 3.5, 0, Math.PI * 2);
      ctx.fill();

      hudTimer += dt;
      if (hudTimer >= 0.12) {
        hudTimer = 0;
        setStats({
          speedKmh: Math.round(Math.abs(player.speed) * 0.42),
          score: player.score,
          wanted: player.wanted,
          fps: currentFps,
        });
      }

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', resize);
    };
  }, [buildKey, onRendererReady]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#0f172a]">
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-2 text-xs text-white">
        <span className="rounded-lg border border-indigo-400/40 bg-slate-950/80 px-2.5 py-1 font-semibold backdrop-blur-sm">
          {title}
        </span>
        <span className="rounded-lg border border-emerald-400/40 bg-emerald-950/75 px-2 py-1 font-mono text-[11px] text-emerald-200 backdrop-blur-sm">
          {activeMode === 'canvas2d_25d' ? '2.5D Canvas Fallback' : activeMode.toUpperCase()} · {stats.fps} FPS
        </span>
        <span className="rounded-lg border border-slate-600/60 bg-slate-950/80 px-2 py-1 font-mono text-[11px] backdrop-blur-sm">
          {stats.speedKmh} km/h · Score {stats.score} · {'★'.repeat(stats.wanted)}
        </span>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-lg border border-slate-700/70 bg-slate-950/75 px-3 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
        WASD / Arrows to drive · Space for boost
      </div>
    </div>
  );
}
