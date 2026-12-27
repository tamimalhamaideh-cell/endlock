import type { VirtualFiles } from '@/types';
import { bundleVirtualFiles } from '@/utils/virtualBundler';

export const DEMO_SHOWREEL_PROMPT =
  'Interactive 3D Orbital Lab & Live Telemetry HUD (Showreel Demo)';

export const DEMO_SHOWREEL_FILES: VirtualFiles = {
  'index.html': `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Orbital Pulse 3D — Live Studio Showreel</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
      rel="stylesheet"
    />
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body class="bg-slate-950 text-slate-100 antialiased overflow-hidden">
    <div id="scene-container" class="fixed inset-0 z-0"></div>

    <!-- Top Glassmorphic Telemetry HUD -->
    <header class="fixed top-4 left-4 right-4 z-10 flex flex-wrap items-center justify-between gap-4 pointer-events-none">
      <div
        id="hud-brand-card"
        class="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/75 px-5 py-3 shadow-2xl backdrop-blur-md"
      >
        <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 font-extrabold text-sm">
          3D
        </div>
        <div>
          <h1 id="hud-title" class="text-sm font-bold tracking-tight text-white">
            Orbital Pulse Showcase
          </h1>
          <p id="hud-subtitle" class="text-xs text-slate-400">
            Test Tweak Physics, Vibe Themes &amp; Visual Click-to-Edit
          </p>
        </div>
      </div>

      <div class="pointer-events-auto flex items-center gap-3">
        <div
          id="hud-stats-card"
          class="flex items-center gap-5 rounded-2xl border border-white/10 bg-slate-900/75 px-5 py-3 shadow-2xl backdrop-blur-md tabular-nums"
        >
          <div>
            <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Orbits</div>
            <div id="stat-orbits" class="text-base font-extrabold text-cyan-300">0</div>
          </div>
          <div class="h-7 w-px bg-white/10"></div>
          <div>
            <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Energy</div>
            <div id="stat-energy" class="text-base font-extrabold text-emerald-300">98%</div>
          </div>
        </div>
      </div>
    </header>

    <!-- Bottom Interactive Action Bar + Mini Chart Card -->
    <section class="fixed bottom-5 left-5 right-5 z-10 flex flex-wrap items-end justify-between gap-4 pointer-events-none">
      <div
        id="hud-telemetry-card"
        class="pointer-events-auto hidden sm:block w-72 rounded-2xl border border-white/10 bg-slate-900/80 p-4 shadow-2xl backdrop-blur-md"
      >
        <div class="mb-2 flex items-center justify-between">
          <span class="text-xs font-bold tracking-tight text-slate-200">Core Resonance</span>
          <span class="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 border border-emerald-400/20">
            60 FPS LIVE
          </span>
        </div>
        <div class="h-20 w-full">
          <canvas id="telemetry-chart"></canvas>
        </div>
      </div>

      <div
        id="hud-controls-card"
        class="pointer-events-auto ml-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-white/10 bg-slate-900/80 p-3 shadow-2xl backdrop-blur-md"
      >
        <button
          id="btn-pulse"
          type="button"
          class="rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:brightness-110 active:scale-95"
        >
          Trigger Energy Pulse
        </button>
        <button
          id="btn-report"
          type="button"
          class="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition-all hover:bg-white/10 active:scale-95"
        >
          Telemetry Modal
        </button>
        <button
          id="btn-export"
          type="button"
          class="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition-all hover:bg-white/10 active:scale-95"
        >
          Export CSV
        </button>
      </div>
    </section>

    <script src="app.js" defer></script>
  </body>
</html>`,

  'styles.css': `:root {
  --endlock-bg: #020617;
  --endlock-surface: rgba(15, 23, 42, 0.78);
  --endlock-primary: #6366f1;
  --endlock-secondary: #22d3ee;
  --endlock-accent: #10b981;
}

html,
body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
  background: var(--endlock-bg);
}

canvas {
  display: block;
}`,

  'app.js': `// [SECTION: Game Config & State]
window.GAME_CONFIG = {
  orbitSpeed: 1.4,
  hoverHeight: 1.2,
  pulseRate: 2.2,
  glowIntensity: 1.6,
  cameraDistance: 11,
};

document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('scene-container');
  const orbitsEl = document.getElementById('stat-orbits');
  const energyEl = document.getElementById('stat-energy');

  if (!container || typeof THREE === 'undefined') {
    return;
  }

  window.THREE = THREE;

  // [SECTION: Three.js Scene & Named Inspectable Meshes]
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020617');
  scene.fog = new THREE.FogExp2('#020617', 0.032);

  const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    180
  );
  camera.position.set(0, 4.5, window.GAME_CONFIG.cameraDistance);
  camera.lookAt(0, 0.8, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  const ambientLight = new THREE.AmbientLight('#94a3b8', 0.9);
  scene.add(ambientLight);

  const keyLight = new THREE.PointLight('#6366f1', 3.2, 45);
  keyLight.position.set(6, 9, 6);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight('#22d3ee', 2.6, 45);
  rimLight.position.set(-7, 5, -6);
  scene.add(rimLight);

  const grid = new THREE.GridHelper(32, 32, '#334155', '#1e293b');
  grid.name = 'LabGrid';
  grid.position.y = -1.6;
  scene.add(grid);

  const coreGeo = new THREE.OctahedronGeometry(1.35, 1);
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#6366f1',
    emissive: '#312e81',
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.7,
  });
  const crystalCore = new THREE.Mesh(coreGeo, coreMat);
  crystalCore.name = 'CrystalCore';
  scene.add(crystalCore);

  const ringGeo = new THREE.TorusGeometry(2.8, 0.09, 16, 80);
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#0891b2',
    emissiveIntensity: 0.8,
    roughness: 0.25,
    metalness: 0.8,
  });
  const neonRing = new THREE.Mesh(ringGeo, ringMat);
  neonRing.name = 'NeonRing';
  neonRing.rotation.x = Math.PI * 0.36;
  scene.add(neonRing);

  const scoutGeo = new THREE.ConeGeometry(0.48, 1.35, 6);
  const scoutMat = new THREE.MeshStandardMaterial({
    color: '#10b981',
    emissive: '#047857',
    emissiveIntensity: 0.7,
    roughness: 0.3,
    metalness: 0.6,
  });
  const hoverScout = new THREE.Mesh(scoutGeo, scoutMat);
  hoverScout.name = 'HoverScout';
  hoverScout.rotation.z = -Math.PI * 0.5;
  scene.add(hoverScout);

  const beaconGroup = new THREE.Group();
  beaconGroup.name = 'BeaconArray';
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#b45309',
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  for (let i = 0; i < 4; i++) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.45), beaconMat);
    pillar.name = 'BeaconPillar_' + (i + 1);
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    pillar.position.set(Math.cos(angle) * 5.2, -0.5, Math.sin(angle) * 5.2);
    beaconGroup.add(pillar);
  }
  scene.add(beaconGroup);

  // Subtle starfield
  const starCount = 260;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 48;
    starPositions[i * 3 + 1] = Math.random() * 20 - 1;
    starPositions[i * 3 + 2] = (Math.random() - 0.5) * 48;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: '#cbd5e1', size: 0.14, transparent: true, opacity: 0.8 })
  );
  stars.name = 'Starfield';
  scene.add(stars);

  window.__ENDLOCK_SCENE__ = scene;
  window.__ENDLOCK_CAMERA__ = camera;
  window.__ENDLOCK_RENDERER__ = renderer;

  // [SECTION: Telemetry Chart via UIHelper]
  if (window.UIHelper?.chart) {
    window.UIHelper.chart('telemetry-chart', {
      type: 'line',
      label: 'Resonance',
      labels: ['T-5', 'T-4', 'T-3', 'T-2', 'T-1', 'Now'],
      data: [64, 72, 69, 84, 91, 98],
      color: '#22d3ee',
    });
  }

  // [SECTION: Interactive Controls & Vibe Listener]
  let pointerX = 0;
  let pointerY = 0;
  window.addEventListener('pointermove', (e) => {
    pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  });

  window.addEventListener('endlock:vibechange', (e) => {
    const palette = e?.detail?.palette;
    if (!palette) return;
    if (palette.bg) {
      scene.background = new THREE.Color(palette.bg);
      scene.fog = new THREE.FogExp2(palette.bg, 0.032);
    }
    if (palette.primary) {
      keyLight.color = new THREE.Color(palette.primary);
      coreMat.color = new THREE.Color(palette.primary);
    }
    if (palette.secondary) {
      rimLight.color = new THREE.Color(palette.secondary);
      ringMat.color = new THREE.Color(palette.secondary);
    }
    if (palette.accent) {
      scoutMat.color = new THREE.Color(palette.accent);
    }
  });

  let energyBoost = 0;
  document.getElementById('btn-pulse')?.addEventListener('click', () => {
    energyBoost = 1;
    window.JuiceHelper?.shake?.(5);
    window.EffectsHelper?.spawnParticles?.(scene, crystalCore.position, {
      color: '#22d3ee',
      count: 28,
      speed: 0.28,
    });
    window.UIHelper?.toast?.('Energy pulse triggered across CrystalCore!', 'success');
  });

  document.getElementById('btn-report')?.addEventListener('click', () => {
    window.UIHelper?.modal?.({
      title: 'Live Studio Showreel Inspector',
      content:
        'Try opening <strong>Tweak Physics</strong> for live 60fps sliders, switching <strong>Vibe Themes</strong> to restyle Three.js lights, or enabling <strong>Visual Edit</strong> to click CrystalCore or any HUD card.',
      confirmLabel: 'Got It',
      cancelLabel: 'Close',
    });
  });

  document.getElementById('btn-export')?.addEventListener('click', () => {
    window.UIHelper?.exportCSV?.('orbital-telemetry.csv', [
      {
        Timestamp: new Date().toISOString(),
        OrbitSpeed: window.GAME_CONFIG.orbitSpeed,
        HoverHeight: window.GAME_CONFIG.hoverHeight,
        PulseRate: window.GAME_CONFIG.pulseRate,
        GlowIntensity: window.GAME_CONFIG.glowIntensity,
      },
    ]);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // [SECTION: 60fps Animation Loop Reading window.GAME_CONFIG Live]
  let elapsed = 0;
  let lastTime = performance.now();
  let orbitCounter = 0;
  let prevAngle = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    const cfg = window.GAME_CONFIG || {};
    const speed = Number(cfg.orbitSpeed) || 1.4;
    const hoverH = Number(cfg.hoverHeight) || 1.2;
    const pulse = Number(cfg.pulseRate) || 2.2;
    const glow = Number(cfg.glowIntensity) || 1.6;
    const camDist = Number(cfg.cameraDistance) || 11;

    energyBoost = Math.max(0, energyBoost - dt * 1.4);

    const pulseScale = 1 + Math.sin(elapsed * pulse) * 0.08 + energyBoost * 0.25;
    crystalCore.scale.setScalar(pulseScale);
    crystalCore.position.y = hoverH + Math.sin(elapsed * 1.7) * 0.25;
    crystalCore.rotation.y += dt * 0.85 * speed;
    crystalCore.rotation.x += dt * 0.35;

    coreMat.emissiveIntensity = 0.4 * glow + energyBoost * 1.4;
    ringMat.emissiveIntensity = 0.45 * glow;
    keyLight.intensity = 2.1 * glow;
    rimLight.intensity = 1.7 * glow;

    neonRing.position.y = crystalCore.position.y;
    neonRing.rotation.z -= dt * 0.9 * speed;

    const orbitAngle = elapsed * speed * 1.25;
    if (Math.floor(orbitAngle / (Math.PI * 2)) > Math.floor(prevAngle / (Math.PI * 2))) {
      orbitCounter += 1;
      if (orbitsEl) orbitsEl.textContent = String(orbitCounter);
    }
    prevAngle = orbitAngle;

    hoverScout.position.set(
      Math.cos(orbitAngle) * 3.4,
      hoverH + Math.sin(elapsed * 2.6) * 0.45,
      Math.sin(orbitAngle) * 3.4
    );
    hoverScout.rotation.y = -orbitAngle;

    if (energyEl) {
      const pct = Math.min(100, Math.round(92 + Math.sin(elapsed * pulse) * 5 + energyBoost * 8));
      energyEl.textContent = pct + '%';
    }

    camera.position.x += (pointerX * 2.2 - camera.position.x) * 0.06;
    camera.position.y += (4.5 - pointerY * 1.4 - camera.position.y) * 0.06;
    camera.position.z += (camDist - camera.position.z) * 0.08;
    camera.lookAt(0, hoverH * 0.7, 0);

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
});`,
};

export const DEMO_SHOWREEL_BUNDLED_HTML = bundleVirtualFiles(DEMO_SHOWREEL_FILES, 'game');
