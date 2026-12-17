// ---------------------------------------------------------------------------
// Pre-Injected Preview Runtime Helpers & Watchdog
// - Live FPS & Physics Body Watchdog (pauses heavy loops <15 FPS for >2s or >500 bodies)
// - window.AssetHelper (createTree, createCar, createLowPolyTerrain, createCharacter, createTexture, setSkybox)
// - window.SoundHelper (play: 'laser' | 'explosion' | 'coin' | 'jump' | 'hit' | 'win')
// - window.EffectsHelper (addBloom, spawnParticles)
// - window.JuiceHelper (shake, hitStop, squash, floatingText)
// - window.ControlHelper (attachThirdPerson, attachFirstPerson with WASD, mouse look, mobile touch joystick)
// - window.GameHelper (setScore, setHealth, gameOver, showToast)
// - window.PeerHelper (PeerJS P2P WebRTC: host, join, sync at 60fps)
// - window.UIHelper (toast, modal, chart via Chart.js, exportCSV)
// - window.AppHelper (router with Back/Forward hash navigation, authModal via DataHelper)
// ---------------------------------------------------------------------------

import type { PromptAttachment } from '@/types';
import { GENRE_AND_FILE_HELPERS_SCRIPT } from './genreHelpersTemplate';
import { APP_ENGINE_HELPERS_SCRIPT } from './appHelpersTemplate';
import { THREE_CAPSULE_GEOMETRY_POLYFILL_SCRIPT } from './threeCapsulePolyfill';

export const THREEJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';
export const THREEJS_FALLBACK_CDN_URL = 'https://unpkg.com/three@0.128.0/build/three.min.js';
export const PEERJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
export const LUCIDE_CDN_URL = 'https://unpkg.com/lucide@latest';
export const SUPABASE_CDN_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
export const CHARTJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js';

export function buildThreeJsScriptTags(): string {
  return `<script src="${THREEJS_CDN_URL}" onerror="window.__threeJsFailed=true"></script>\n<script>/* __ENDLOCK_THREE_POLYFILL__ */if(!window.THREE){document.write('<scr'+'ipt src="${THREEJS_FALLBACK_CDN_URL}"><\\/scr'+'ipt>');}</script>\n<script>/* __ENDLOCK_THREE_POLYFILL__ */${THREE_CAPSULE_GEOMETRY_POLYFILL_SCRIPT}</script>\n`;
}

const SAFE_RUNTIME_SECRET_KEYS = new Set([
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'STRIPE_PAYMENT_LINK',
]);

export function buildPreviewRuntimeHelpersScript(
  appSecrets?: Record<string, string>,
  creatorFiles?: PromptAttachment[]
): string {
  const sanitizedSecrets: Record<string, string> = {};
  if (appSecrets && typeof appSecrets === 'object') {
    for (const [k, v] of Object.entries(appSecrets)) {
      const upper = k.trim().toUpperCase();
      if (SAFE_RUNTIME_SECRET_KEYS.has(upper) && typeof v === 'string' && v.trim()) {
        sanitizedSecrets[upper] = v.trim();
      }
    }
  }
  const serializedSecrets = JSON.stringify(sanitizedSecrets).replace(/</g, '\\u003c');
  const creatorFilesMap: Record<string, { name: string; kind: string; mimeType: string; sizeBytes?: number; dataUrl?: string; textContent?: string }> = {};
  if (Array.isArray(creatorFiles)) {
    for (const f of creatorFiles) {
      if (!f || !f.name) continue;
      creatorFilesMap[f.name] = {
        name: f.name,
        kind: f.kind,
        mimeType: f.mimeType,
        ...(typeof f.sizeBytes === 'number' ? { sizeBytes: f.sizeBytes } : {}),
        ...(f.dataUrl ? { dataUrl: f.dataUrl } : {}),
        ...(typeof f.textContent === 'string' ? { textContent: f.textContent } : {}),
      };
    }
  }
  const serializedCreatorFiles = JSON.stringify(creatorFilesMap).replace(/</g, '\\u003c');
  const apiBaseOrigin =
    typeof window !== 'undefined' &&
    window.location &&
    /^https?:/i.test(window.location.origin || '')
      ? window.location.origin
      : '';
  const serializedChatEndpoint = JSON.stringify(
    apiBaseOrigin ? `${apiBaseOrigin}/api/chat` : '/api/chat'
  ).replace(/</g, '\\u003c');

  return `<script src="${PEERJS_CDN_URL}"></script>
<script src="${LUCIDE_CDN_URL}"></script>
<script src="${SUPABASE_CDN_URL}"></script>
<script src="${CHARTJS_CDN_URL}"></script>
<script>(function(){
  if (!window.APP_SECRETS) {
    window.APP_SECRETS = ${serializedSecrets};
  }
  if (!window.CREATOR_FILES) {
    window.CREATOR_FILES = ${serializedCreatorFiles};
  }
  if (window.__ENDLOCK_RUNTIME_HELPERS_INSTALLED__) return;
  window.__ENDLOCK_RUNTIME_HELPERS_INSTALLED__ = true;

  // Safe isolated in-memory localStorage fallback for strict opaque-origin sandboxed iframes
  try {
    void window.localStorage;
  } catch (e) {
    try {
      var _memStore = Object.create(null);
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        value: {
          getItem: function(k) {
            var key = String(k);
            return Object.prototype.hasOwnProperty.call(_memStore, key) ? _memStore[key] : null;
          },
          setItem: function(k, v) { _memStore[String(k)] = String(v); },
          removeItem: function(k) { delete _memStore[String(k)]; },
          clear: function() { _memStore = Object.create(null); },
          key: function(i) {
            var keys = Object.keys(_memStore);
            return typeof keys[i] === 'string' ? keys[i] : null;
          },
          get length() { return Object.keys(_memStore).length; }
        }
      });
    } catch (defineErr) {}
  }

  // -------------------------------------------------------------------------
  // 1) Live FPS & Performance Watchdog
  // -------------------------------------------------------------------------
  var origRAF = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function(cb){ return setTimeout(function(){ cb(performance.now()); }, 16); };
  var origCAF = window.cancelAnimationFrame ? window.cancelAnimationFrame.bind(window) : clearTimeout;
  var watchdogPaused = false;
  var lagNotified = false;
  var queuedRafs = [];
  var lastUserRafAt = 0;
  var frameCounter = 0;
  var fpsSampleStart = performance.now();
  var lowFpsStartAt = 0;
  var currentFps = 60;

  function countActivePhysicsBodies() {
    try {
      if (typeof window.__ENDLOCK_ACTIVE_BODIES__ === 'number') {
        return window.__ENDLOCK_ACTIVE_BODIES__;
      }
      if (window.world && Array.isArray(window.world.bodies)) {
        return window.world.bodies.length;
      }
      if (window.Matter && window.Matter.Composite && window.engine && window.engine.world) {
        return window.Matter.Composite.allBodies(window.engine.world).length;
      }
      if (window.Phaser && Array.isArray(window.Phaser.GAMES) && window.Phaser.GAMES.length > 0) {
        var total = 0;
        for (var i = 0; i < window.Phaser.GAMES.length; i++) {
          var g = window.Phaser.GAMES[i];
          var scenes = g && g.scene && g.scene.scenes ? g.scene.scenes : [];
          for (var j = 0; j < scenes.length; j++) {
            var sc = scenes[j];
            if (sc && sc.physics && sc.physics.world && sc.physics.world.bodies) {
              total += sc.physics.world.bodies.size || sc.physics.world.bodies.entries ? sc.physics.world.bodies.size || 0 : 0;
            }
            if (sc && sc.matter && sc.matter.world && sc.matter.world.localWorld && Array.isArray(sc.matter.world.localWorld.bodies)) {
              total += sc.matter.world.localWorld.bodies.length;
            }
          }
        }
        return total;
      }
    } catch (e) {}
    return 0;
  }

  function triggerWatchdogPause(reason, fpsVal, bodyCount) {
    if (watchdogPaused) return;
    watchdogPaused = true;
    try {
      if (window.Phaser && Array.isArray(window.Phaser.GAMES)) {
        for (var i = 0; i < window.Phaser.GAMES.length; i++) {
          var g = window.Phaser.GAMES[i];
          if (g && g.loop && typeof g.loop.sleep === 'function') g.loop.sleep();
        }
      }
    } catch (e) {}
    if (!lagNotified) {
      lagNotified = true;
      try {
        window.parent.postMessage({
          __lagDetected: true,
          fps: Math.round(fpsVal),
          bodies: bodyCount,
          reason: reason
        }, '*');
      } catch (e) {}
    }
  }

  window.__ENDLOCK_RESUME_LOOP__ = function() {
    watchdogPaused = false;
    lagNotified = false;
    lowFpsStartAt = 0;
    fpsSampleStart = performance.now();
    frameCounter = 0;
    try {
      if (window.Phaser && Array.isArray(window.Phaser.GAMES)) {
        for (var i = 0; i < window.Phaser.GAMES.length; i++) {
          var g = window.Phaser.GAMES[i];
          if (g && g.loop && typeof g.loop.wake === 'function') g.loop.wake();
        }
      }
    } catch (e) {}
    var pending = queuedRafs.splice(0, queuedRafs.length);
    for (var j = 0; j < pending.length; j++) {
      if (typeof pending[j] === 'function') origRAF(pending[j]);
    }
  };

  window.addEventListener('message', function(ev) {
    if (ev && ev.data && ev.data.__resumeLoop) {
      window.__ENDLOCK_RESUME_LOOP__();
    }
  });

  var nextFakeRafId = 900000;
  var userRafCalls = 0;
  window.requestAnimationFrame = function(cb) {
    lastUserRafAt = performance.now();
    userRafCalls++;
    if (watchdogPaused) {
      queuedRafs.push(cb);
      return ++nextFakeRafId;
    }
    return origRAF(function(ts) {
      if (watchdogPaused) {
        queuedRafs.push(cb);
        return;
      }
      if (window.__ENDLOCK_HITSTOP_UNTIL__ && performance.now() < window.__ENDLOCK_HITSTOP_UNTIL__) {
        window.requestAnimationFrame(cb);
        return;
      }
      cb(ts);
    });
  };
  window.cancelAnimationFrame = function(id) {
    return origCAF(id);
  };

  function watchdogTick(now) {
    if (!watchdogPaused) {
      frameCounter++;
      var elapsed = now - fpsSampleStart;
      if (elapsed >= 450) {
        currentFps = (frameCounter * 1000) / elapsed;
        frameCounter = 0;
        fpsSampleStart = now;

        var isLoopActive = (now - lastUserRafAt) < 1200 && !document.hidden;
        var bodyCount = countActivePhysicsBodies();

        if (bodyCount > 500) {
          triggerWatchdogPause('Active physics bodies exceeded 500 (' + bodyCount + ').', currentFps, bodyCount);
        } else if (isLoopActive && currentFps < 15) {
          if (!lowFpsStartAt) {
            lowFpsStartAt = now;
          } else if (now - lowFpsStartAt > 2000) {
            triggerWatchdogPause('FPS stayed below 15 (' + Math.round(currentFps) + ' FPS) for over 2s.', currentFps, bodyCount);
          }
        } else {
          lowFpsStartAt = 0;
        }
      }
    }
    origRAF(watchdogTick);
  }
  origRAF(watchdogTick);

  // -------------------------------------------------------------------------
  // 2) window.AssetHelper (3D Procedural Meshes & Canvas Textures)
  // -------------------------------------------------------------------------
  function getT() { return window.THREE || null; }

  window.AssetHelper = {
    createTexture: function(typeOrOpts, colorA, colorB) {
      var opts = typeof typeOrOpts === 'string'
        ? { type: typeOrOpts, color1: colorA, color2: colorB }
        : (typeOrOpts || {});
      var type = (opts.type || 'grid').toLowerCase();
      var size = opts.size || 256;
      var c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      var ctx = c.getContext('2d');
      if (ctx) {
        if (type === 'checker' || type === 'chess') {
          var c1 = opts.color1 || '#e2e8f0';
          var c2 = opts.color2 || '#475569';
          var cells = 8, step = size / cells;
          for (var y = 0; y < cells; y++) {
            for (var x = 0; x < cells; x++) {
              ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
              ctx.fillRect(x * step, y * step, step, step);
            }
          }
        } else if (type === 'road' || type === 'asphalt') {
          ctx.fillStyle = opts.color1 || '#1e293b';
          ctx.fillRect(0, 0, size, size);
          ctx.fillStyle = opts.color2 || '#facc15';
          ctx.fillRect(size * 0.47, size * 0.1, size * 0.06, size * 0.35);
          ctx.fillRect(size * 0.47, size * 0.58, size * 0.06, size * 0.35);
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(0, 0, size * 0.04, size);
          ctx.fillRect(size * 0.96, 0, size * 0.04, size);
        } else if (type === 'grass' || type === 'terrain') {
          ctx.fillStyle = opts.color1 || '#22c55e';
          ctx.fillRect(0, 0, size, size);
          ctx.fillStyle = opts.color2 || '#16a34a';
          for (var i = 0; i < 160; i++) {
            var gx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
            var gy = (Math.sin(i * 78.233) * 43758.5453) % 1;
            ctx.fillRect(Math.abs(gx) * size, Math.abs(gy) * size, 4, 4);
          }
        } else if (type === 'wood') {
          ctx.fillStyle = opts.color1 || '#92400e';
          ctx.fillRect(0, 0, size, size);
          ctx.strokeStyle = opts.color2 || '#78350f';
          ctx.lineWidth = 3;
          for (var w = 0; w < 14; w++) {
            ctx.beginPath();
            ctx.moveTo(0, w * (size / 14));
            ctx.bezierCurveTo(size * 0.33, w * (size / 14) + 6, size * 0.66, w * (size / 14) - 6, size, w * (size / 14));
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = opts.color1 || '#0f172a';
          ctx.fillRect(0, 0, size, size);
          ctx.strokeStyle = opts.color2 || 'rgba(56,189,248,0.35)';
          ctx.lineWidth = 2;
          var gridStep = size / 8;
          for (var k = 0; k <= 8; k++) {
            ctx.beginPath(); ctx.moveTo(k * gridStep, 0); ctx.lineTo(k * gridStep, size); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, k * gridStep); ctx.lineTo(size, k * gridStep); ctx.stroke();
          }
        }
      }
      var T = getT();
      if (T && T.CanvasTexture) {
        var tex = new T.CanvasTexture(c);
        if (T.RepeatWrapping) {
          tex.wrapS = T.RepeatWrapping;
          tex.wrapT = T.RepeatWrapping;
        }
        tex.needsUpdate = true;
        return tex;
      }
      return c;
    },

    createTree: function(opts) {
      opts = opts || {};
      var T = getT();
      if (!T) return { position: { set: function(){} }, scale: { setScalar: function(){} } };
      var group = new T.Group();
      var trunkMat = new T.MeshStandardMaterial({ color: opts.trunkColor || 0x78350f, roughness: 0.9, flatShading: true });
      var leafMat = new T.MeshStandardMaterial({ color: opts.leafColor || 0x22c55e, roughness: 0.75, flatShading: true });
      var trunk = new T.Mesh(new T.CylinderGeometry(0.22, 0.35, 1.8, 7), trunkMat);
      trunk.position.y = 0.9;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      var cone1 = new T.Mesh(new T.ConeGeometry(1.35, 1.9, 7), leafMat);
      cone1.position.y = 2.2;
      cone1.castShadow = true;
      group.add(cone1);

      var cone2 = new T.Mesh(new T.ConeGeometry(1.0, 1.5, 7), leafMat);
      cone2.position.y = 3.2;
      cone2.castShadow = true;
      group.add(cone2);

      var cone3 = new T.Mesh(new T.ConeGeometry(0.65, 1.1, 7), leafMat);
      cone3.position.y = 4.0;
      cone3.castShadow = true;
      group.add(cone3);

      var s = typeof opts.scale === 'number' ? opts.scale : 1;
      group.scale.setScalar(s);
      if (typeof opts.x === 'number' || typeof opts.y === 'number' || typeof opts.z === 'number') {
        group.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
      }
      return group;
    },

    createCar: function(opts) {
      opts = opts || {};
      var T = getT();
      if (!T) return { position: { set: function(){} }, scale: { setScalar: function(){} } };
      var group = new T.Group();
      var bodyColor = opts.color || 0xef4444;
      var bodyMat = new T.MeshStandardMaterial({ color: bodyColor, metalness: 0.35, roughness: 0.35 });
      var glassMat = new T.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.15 });
      var wheelMat = new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
      var headlightMat = new T.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.9 });
      var taillightMat = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.8 });

      var chassis = new T.Mesh(new T.BoxGeometry(1.9, 0.55, 4.1), bodyMat);
      chassis.position.y = 0.52;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      group.add(chassis);

      var cabin = new T.Mesh(new T.BoxGeometry(1.55, 0.5, 2.05), glassMat);
      cabin.position.set(0, 1.0, -0.15);
      cabin.castShadow = true;
      group.add(cabin);

      var wheelGeo = new T.CylinderGeometry(0.36, 0.36, 0.28, 14);
      wheelGeo.rotateZ(Math.PI / 2);
      var wheelPositions = [[-0.95, 0.36, 1.25], [0.95, 0.36, 1.25], [-0.95, 0.36, -1.25], [0.95, 0.36, -1.25]];
      for (var i = 0; i < wheelPositions.length; i++) {
        var wp = wheelPositions[i];
        var w = new T.Mesh(wheelGeo, wheelMat);
        w.position.set(wp[0], wp[1], wp[2]);
        w.castShadow = true;
        group.add(w);
      }

      var hlL = new T.Mesh(new T.BoxGeometry(0.32, 0.16, 0.1), headlightMat);
      hlL.position.set(-0.6, 0.55, 2.06);
      var hlR = hlL.clone();
      hlR.position.x = 0.6;
      group.add(hlL, hlR);

      var tlL = new T.Mesh(new T.BoxGeometry(0.35, 0.16, 0.1), taillightMat);
      tlL.position.set(-0.6, 0.55, -2.06);
      var tlR = tlL.clone();
      tlR.position.x = 0.6;
      group.add(tlL, tlR);

      var s = typeof opts.scale === 'number' ? opts.scale : 1;
      group.scale.setScalar(s);
      if (typeof opts.x === 'number' || typeof opts.y === 'number' || typeof opts.z === 'number') {
        group.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
      }
      return group;
    },

    createLowPolyTerrain: function(opts) {
      opts = opts || {};
      var T = getT();
      if (!T) return { position: { set: function(){} } };
      var width = opts.width || 120;
      var depth = opts.depth || 120;
      var segs = opts.segments || 36;
      var hScale = typeof opts.heightScale === 'number' ? opts.heightScale : 2.8;
      var geo = new T.PlaneGeometry(width, depth, segs, segs);
      geo.rotateX(-Math.PI / 2);
      var pos = geo.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var vx = pos.getX(i);
        var vz = pos.getZ(i);
        var distFromCenter = Math.sqrt(vx * vx + vz * vz);
        var flatMask = Math.min(1, Math.max(0, (distFromCenter - 8) / 14));
        var h = (Math.sin(vx * 0.08) * Math.cos(vz * 0.08) + 0.5 * Math.sin((vx + vz) * 0.15)) * hScale * flatMask;
        pos.setY(i, h);
      }
      geo.computeVertexNormals();
      var mat = new T.MeshStandardMaterial({
        color: opts.color || 0x34d399,
        roughness: 0.9,
        flatShading: true
      });
      var mesh = new T.Mesh(geo, mat);
      mesh.receiveShadow = true;
      return mesh;
    },

    createArena: function(opts) {
      opts = opts || {};
      var T = getT();
      if (!T) return { position: { set: function(){} } };
      var group = new T.Group();
      group.name = opts.name || 'ArenaWorld';
      var size = typeof opts.size === 'number' ? opts.size : 140;
      var half = size * 0.5;
      var repeats = typeof opts.repeats === 'number' ? opts.repeats : 24;

      var tex = this.createTexture({
        type: opts.texture || 'grid',
        color1: opts.color1 || '#0f172a',
        color2: opts.color2 || 'rgba(56,189,248,0.42)'
      });
      if (tex && tex.repeat && typeof tex.repeat.set === 'function') {
        tex.repeat.set(repeats, repeats);
      }

      var floorGeo = new T.PlaneGeometry(size, size, 1, 1);
      floorGeo.rotateX(-Math.PI / 2);
      var floorMat = new T.MeshStandardMaterial({
        map: tex && tex.isTexture ? tex : null,
        color: tex && tex.isTexture ? 0xffffff : (opts.floorColor || 0x1e293b),
        roughness: 0.82,
        metalness: 0.12
      });
      var floor = new T.Mesh(floorGeo, floorMat);
      floor.name = 'ArenaFloor';
      floor.receiveShadow = true;
      group.add(floor);

      // Perimeter glowing landmarks / corner pylons for spatial depth & scale
      var pillarGeo = new T.BoxGeometry(2.6, 12, 2.6);
      var pillarMat = new T.MeshStandardMaterial({
        color: opts.pillarColor || 0x1e293b,
        emissive: opts.accentColor || 0x38bdf8,
        emissiveIntensity: 0.45,
        roughness: 0.4
      });
      var wallOffset = half - 2;
      var corners = [
        [-wallOffset, 6, -wallOffset],
        [wallOffset, 6, -wallOffset],
        [-wallOffset, 6, wallOffset],
        [wallOffset, 6, wallOffset],
        [0, 6, -wallOffset],
        [0, 6, wallOffset],
        [-wallOffset, 6, 0],
        [wallOffset, 6, 0]
      ];
      for (var c = 0; c < corners.length; c++) {
        var cp = corners[c];
        var pylon = new T.Mesh(pillarGeo, pillarMat);
        pylon.position.set(cp[0], cp[1], cp[2]);
        pylon.castShadow = true;
        pylon.receiveShadow = true;
        pylon.name = 'ArenaPylon_' + c;
        group.add(pylon);
      }

      // Low perimeter border curb
      var curbMat = new T.MeshStandardMaterial({
        color: opts.wallColor || 0x334155,
        emissive: opts.accentColor || 0x0ea5e9,
        emissiveIntensity: 0.2,
        roughness: 0.65
      });
      var nsWallGeo = new T.BoxGeometry(size, 1.8, 1.4);
      var ewWallGeo = new T.BoxGeometry(1.4, 1.8, size);
      var wallN = new T.Mesh(nsWallGeo, curbMat); wallN.position.set(0, 0.9, -half);
      var wallS = new T.Mesh(nsWallGeo, curbMat); wallS.position.set(0, 0.9, half);
      var wallE = new T.Mesh(ewWallGeo, curbMat); wallE.position.set(half, 0.9, 0);
      var wallW = new T.Mesh(ewWallGeo, curbMat); wallW.position.set(-half, 0.9, 0);
      group.add(wallN, wallS, wallE, wallW);

      return group;
    },

    createCharacter: function(opts) {
      opts = opts || {};
      var T = getT();
      if (!T) return { position: { set: function(){} }, userData: { limbs: {} } };
      var group = new T.Group();
      var bodyMat = new T.MeshStandardMaterial({ color: opts.color || 0x4f46e5, roughness: 0.55 });
      var headMat = new T.MeshStandardMaterial({ color: opts.headColor || 0xfde68a, roughness: 0.6 });
      var accentMat = new T.MeshStandardMaterial({ color: opts.accentColor || 0x22d3ee, emissive: opts.accentColor || 0x22d3ee, emissiveIntensity: 0.35 });
      var legMat = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

      var torso = new T.Mesh(new T.BoxGeometry(0.75, 0.9, 0.42), bodyMat);
      torso.position.y = 1.15;
      torso.castShadow = true;
      group.add(torso);

      var head = new T.Mesh(new T.BoxGeometry(0.52, 0.52, 0.52), headMat);
      head.position.y = 1.92;
      head.castShadow = true;
      group.add(head);

      var visor = new T.Mesh(new T.BoxGeometry(0.42, 0.14, 0.08), accentMat);
      visor.position.set(0, 1.95, 0.25);
      group.add(visor);

      var leftArm = new T.Mesh(new T.BoxGeometry(0.22, 0.72, 0.22), bodyMat);
      leftArm.position.set(-0.52, 1.15, 0);
      leftArm.castShadow = true;
      var rightArm = leftArm.clone();
      rightArm.position.x = 0.52;
      group.add(leftArm, rightArm);

      var leftLeg = new T.Mesh(new T.BoxGeometry(0.28, 0.7, 0.28), legMat);
      leftLeg.position.set(-0.2, 0.35, 0);
      leftLeg.castShadow = true;
      var rightLeg = leftLeg.clone();
      rightLeg.position.x = 0.2;
      group.add(leftLeg, rightLeg);

      group.userData.limbs = {
        head: head,
        torso: torso,
        leftArm: leftArm,
        rightArm: rightArm,
        leftLeg: leftLeg,
        rightLeg: rightLeg
      };

      var s = typeof opts.scale === 'number' ? opts.scale : 1;
      group.scale.setScalar(s);
      if (typeof opts.x === 'number' || typeof opts.y === 'number' || typeof opts.z === 'number') {
        group.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
      }
      return group;
    },

    animateCharacter: function(characterGroup, state, dt) {
      if (!characterGroup || !characterGroup.userData) return;
      var limbs = characterGroup.userData.limbs;
      if (!limbs) return;
      var stepDt = Math.min(0.05, Math.max(0.001, typeof dt === 'number' ? dt : 0.016));
      var t = (characterGroup.userData.__animTime || 0) + stepDt;
      characterGroup.userData.__animTime = t;
      var mode = String(state || 'idle').toLowerCase().trim();
      var lerpRate = 1 - Math.exp(-14 * stepDt);

      var laX = 0, raX = 0, llX = 0, rlX = 0, torsoX = 0, torsoY = 1.15, headY = 1.92;
      if (mode === 'walk' || mode === 'run') {
        var freq = mode === 'run' ? 12 : 7;
        var amp = mode === 'run' ? 0.85 : 0.5;
        var swing = Math.sin(t * freq) * amp;
        var bob = Math.abs(Math.cos(t * freq)) * (mode === 'run' ? 0.08 : 0.04);
        laX = swing;
        raX = -swing;
        llX = -swing * 1.05;
        rlX = swing * 1.05;
        torsoX = mode === 'run' ? 0.14 : 0.05;
        torsoY = 1.15 + bob;
        headY = 1.92 + bob;
      } else if (mode === 'attack' || mode === 'hit' || mode === 'punch') {
        laX = 0.45;
        raX = -1.45 + Math.sin(t * 16) * 0.35;
        llX = -0.35;
        rlX = 0.35;
        torsoX = 0.25;
      } else if (mode === 'jump' || mode === 'air') {
        laX = -2.15;
        raX = -2.15;
        llX = 0.45;
        rlX = -0.55;
        torsoX = -0.08;
      } else {
        var breath = Math.sin(t * 2.4) * 0.03;
        laX = Math.sin(t * 1.6) * 0.05;
        raX = -Math.sin(t * 1.6) * 0.05;
        torsoY = 1.15 + breath;
        headY = 1.92 + breath * 1.15;
      }

      if (limbs.leftArm && limbs.leftArm.rotation) limbs.leftArm.rotation.x += (laX - limbs.leftArm.rotation.x) * lerpRate;
      if (limbs.rightArm && limbs.rightArm.rotation) limbs.rightArm.rotation.x += (raX - limbs.rightArm.rotation.x) * lerpRate;
      if (limbs.leftLeg && limbs.leftLeg.rotation) limbs.leftLeg.rotation.x += (llX - limbs.leftLeg.rotation.x) * lerpRate;
      if (limbs.rightLeg && limbs.rightLeg.rotation) limbs.rightLeg.rotation.x += (rlX - limbs.rightLeg.rotation.x) * lerpRate;
      if (limbs.torso) {
        if (limbs.torso.rotation) limbs.torso.rotation.x += (torsoX - limbs.torso.rotation.x) * lerpRate;
        if (limbs.torso.position) limbs.torso.position.y += (torsoY - limbs.torso.position.y) * lerpRate;
      }
      if (limbs.head && limbs.head.position) {
        limbs.head.position.y += (headY - limbs.head.position.y) * lerpRate;
      }
    },

    setSkybox: function(presetOrScene, maybePreset, maybeOpts) {
      var T = getT();
      var scene = null;
      var preset = 'cyberpunk';
      var opts = {};
      if (presetOrScene && typeof presetOrScene === 'object' && presetOrScene.isScene) {
        scene = presetOrScene;
        if (typeof maybePreset === 'string') preset = maybePreset;
        else if (maybePreset && typeof maybePreset === 'object') opts = maybePreset;
        if (maybeOpts && typeof maybeOpts === 'object') opts = maybeOpts;
      } else if (typeof presetOrScene === 'string') {
        preset = presetOrScene;
        if (maybePreset && typeof maybePreset === 'object' && maybePreset.isScene) {
          scene = maybePreset;
          if (maybeOpts && typeof maybeOpts === 'object') opts = maybeOpts;
        } else if (maybePreset && typeof maybePreset === 'object') {
          opts = maybePreset;
        }
      } else if (presetOrScene && typeof presetOrScene === 'object') {
        opts = presetOrScene;
        if (typeof opts.preset === 'string') preset = opts.preset;
      }

      if (!scene && opts.scene && opts.scene.isScene) scene = opts.scene;
      if (!scene && window.scene && window.scene.isScene) scene = window.scene;
      if (!scene && window.__ENDLOCK_LAST_SCENE__ && window.__ENDLOCK_LAST_SCENE__.isScene) {
        scene = window.__ENDLOCK_LAST_SCENE__;
      }

      var key = String(preset || 'cyberpunk').toLowerCase().trim();
      var presets = {
        cyberpunk: {
          top: '#09041e', mid: '#3b0764', low: '#ec4899', horizon: '#06b6d4',
          fog: 0x1e103c, density: 0.0055, stars: true,
          hemiSky: 0x38bdf8, hemiGround: 0x3b0764, dir: 0xf472b6
        },
        sunset: {
          top: '#1e1b4b', mid: '#c2410c', low: '#f97316', horizon: '#fde047',
          fog: 0xf97316, density: 0.0042, stars: false,
          hemiSky: 0xfde68a, hemiGround: 0x451a03, dir: 0xfdba74
        },
        space: {
          top: '#020617', mid: '#0f172a', low: '#1e1b4b', horizon: '#312e81',
          fog: 0x030712, density: 0.0022, stars: true,
          hemiSky: 0x93c5fd, hemiGround: 0x0f172a, dir: 0xe0f2fe
        },
        desert: {
          top: '#0284c7', mid: '#38bdf8', low: '#bae6fd', horizon: '#fde68a',
          fog: 0xfde68a, density: 0.0038, stars: false,
          hemiSky: 0xfef3c7, hemiGround: 0x92400e, dir: 0xfef08a
        },
        forest: {
          top: '#0284c7', mid: '#7dd3fc', low: '#bbf7d0', horizon: '#a7f3d0',
          fog: 0xa7f3d0, density: 0.0046, stars: false,
          hemiSky: 0xdbeafe, hemiGround: 0x14532d, dir: 0xfef9c3
        }
      };
      var cfg = presets[key] || presets.cyberpunk;

      try {
        if (document.body) {
          document.body.style.background = 'linear-gradient(180deg,' + cfg.top + ' 0%,' + cfg.mid + ' 55%,' + cfg.horizon + ' 100%)';
        }
      } catch (e) {}

      function installRenderHook() {
        var ThreeRef = getT();
        if (!ThreeRef || !ThreeRef.WebGLRenderer || ThreeRef.WebGLRenderer.prototype.__endlockSkyboxHooked) return;
        ThreeRef.WebGLRenderer.prototype.__endlockSkyboxHooked = true;
        var origRender = ThreeRef.WebGLRenderer.prototype.render;
        ThreeRef.WebGLRenderer.prototype.render = function(scn, cam) {
          if (scn && scn.isScene) {
            window.__ENDLOCK_LAST_SCENE__ = scn;
            if (window.__ENDLOCK_PENDING_SKYBOX__) {
              var pending = window.__ENDLOCK_PENDING_SKYBOX__;
              window.__ENDLOCK_PENDING_SKYBOX__ = null;
              window.AssetHelper.setSkybox(scn, pending.preset, pending.opts);
            }
            if (cam && cam.position && scn.userData && scn.userData.__endlockSkyboxMesh) {
              scn.userData.__endlockSkyboxMesh.position.copy(cam.position);
            }
          }
          return origRender.apply(this, arguments);
        };
      }
      installRenderHook();

      if (!T || !scene) {
        window.__ENDLOCK_PENDING_SKYBOX__ = { preset: key, opts: opts };
        return null;
      }

      try {
        var c = document.createElement('canvas');
        c.width = 512;
        c.height = 256;
        var ctx = c.getContext('2d');
        if (ctx) {
          var grad = ctx.createLinearGradient(0, 0, 0, c.height);
          grad.addColorStop(0, cfg.top);
          grad.addColorStop(0.45, cfg.mid);
          grad.addColorStop(0.72, cfg.low);
          grad.addColorStop(1, cfg.horizon);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, c.width, c.height);

          if (cfg.stars) {
            for (var sIdx = 0; sIdx < 220; sIdx++) {
              var sx = Math.abs((Math.sin(sIdx * 12.9898) * 43758.5453) % 1) * c.width;
              var sy = Math.abs((Math.sin(sIdx * 78.233) * 43758.5453) % 1) * (c.height * 0.62);
              var sr = (sIdx % 5 === 0) ? 1.8 : 1.0;
              ctx.fillStyle = sIdx % 7 === 0 ? 'rgba(125,211,252,0.9)' : 'rgba(255,255,255,0.85)';
              ctx.fillRect(sx, sy, sr, sr);
            }
          }
        }

        var skyTex = new T.CanvasTexture(c);
        skyTex.needsUpdate = true;

        if (scene.userData && scene.userData.__endlockSkyboxMesh) {
          try { scene.remove(scene.userData.__endlockSkyboxMesh); } catch (e) {}
        }

        var radius = typeof opts.radius === 'number' ? opts.radius : 480;
        var skyGeo = new T.SphereGeometry(radius, 32, 20);
        var skyMat = new T.MeshBasicMaterial({
          map: skyTex,
          side: T.BackSide,
          depthWrite: false,
          fog: false
        });
        var skyMesh = new T.Mesh(skyGeo, skyMat);
        skyMesh.name = 'SkyboxDome';
        skyMesh.renderOrder = -10;
        scene.add(skyMesh);
        scene.userData.__endlockSkyboxMesh = skyMesh;
        scene.background = new T.Color(cfg.fog);

        var density = typeof opts.fogDensity === 'number' ? opts.fogDensity : cfg.density;
        scene.fog = new T.FogExp2(cfg.fog, density);

        if (!scene.userData.__endlockSkyboxLights) {
          scene.userData.__endlockSkyboxLights = true;
          var hemi = new T.HemisphereLight(cfg.hemiSky, cfg.hemiGround, 0.85);
          hemi.name = 'SkyboxHemiLight';
          scene.add(hemi);

          var hasDir = false;
          if (typeof scene.traverse === 'function') {
            scene.traverse(function(obj) {
              if (obj && obj.isDirectionalLight) hasDir = true;
            });
          }
          if (!hasDir) {
            var dirLight = new T.DirectionalLight(cfg.dir, 0.95);
            dirLight.position.set(28, 46, 24);
            dirLight.castShadow = true;
            dirLight.name = 'SkyboxSunLight';
            scene.add(dirLight);
          }
        }
        return skyMesh;
      } catch (e) {
        return null;
      }
    }
  };

  // -------------------------------------------------------------------------
  // 2b) window.SoundHelper (Zero-Asset Web Audio Synthesizer)
  // -------------------------------------------------------------------------
  window.SoundHelper = (function() {
    var _ctx = null;
    var _muted = false;

    function getCtx() {
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        if (!_ctx) _ctx = new Ctx();
        if (_ctx.state === 'suspended' && typeof _ctx.resume === 'function') {
          _ctx.resume().catch(function() {});
        }
        return _ctx;
      } catch (e) {
        return null;
      }
    }

    function unlockAudio() {
      getCtx();
    }
    try {
      window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
      window.addEventListener('keydown', unlockAudio, { once: true, passive: true });
    } catch (e) {}

    function playTone(ctx, type, startFreq, endFreq, duration, vol, delay) {
      var now = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
      if (endFreq && endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol || 0.16, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function playNoise(ctx, duration, filterFreq, vol) {
      var now = ctx.currentTime;
      var sampleRate = ctx.sampleRate || 44100;
      var length = Math.max(256, Math.floor(sampleRate * duration));
      var buffer = ctx.createBuffer(1, length, sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 1.4);
      }
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq || 900, now);
      filter.frequency.exponentialRampToValueAtTime(110, now + duration);
      var gain = ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    return {
      setMuted: function(muted) {
        _muted = Boolean(muted);
        return _muted;
      },
      isMuted: function() {
        return _muted;
      },
      play: function(name, opts) {
        if (_muted) return false;
        try {
          var ctx = getCtx();
          if (!ctx) return false;
          var key = String(name || 'coin').toLowerCase().trim();
          var vol = opts && typeof opts.volume === 'number' ? Math.max(0.01, Math.min(0.6, opts.volume)) : 0.18;

          if (key === 'laser' || key === 'shoot' || key === 'fire') {
            playTone(ctx, 'sawtooth', 920, 210, 0.13, vol * 0.8, 0);
            playTone(ctx, 'triangle', 680, 160, 0.11, vol * 0.6, 0.01);
          } else if (key === 'explosion' || key === 'boom' || key === 'blast') {
            playNoise(ctx, 0.42, 1100, vol * 1.35);
            playTone(ctx, 'sine', 120, 32, 0.36, vol * 1.1, 0);
          } else if (key === 'coin' || key === 'pickup' || key === 'collect') {
            playTone(ctx, 'sine', 987.77, 987.77, 0.08, vol * 0.85, 0);
            playTone(ctx, 'sine', 1318.51, 1318.51, 0.18, vol * 0.9, 0.075);
          } else if (key === 'jump' || key === 'hop' || key === 'boost') {
            playTone(ctx, 'triangle', 220, 620, 0.16, vol * 0.9, 0);
          } else if (key === 'hit' || key === 'damage' || key === 'hurt') {
            playTone(ctx, 'square', 175, 55, 0.12, vol * 0.85, 0);
            playNoise(ctx, 0.1, 700, vol * 0.7);
          } else if (key === 'win' || key === 'victory' || key === 'levelup') {
            playTone(ctx, 'triangle', 523.25, 523.25, 0.13, vol * 0.8, 0);
            playTone(ctx, 'triangle', 659.25, 659.25, 0.13, vol * 0.85, 0.1);
            playTone(ctx, 'triangle', 783.99, 783.99, 0.14, vol * 0.9, 0.2);
            playTone(ctx, 'sine', 1046.5, 1046.5, 0.3, vol, 0.3);
          } else {
            playTone(ctx, 'sine', 520, 680, 0.1, vol * 0.75, 0);
          }
          return true;
        } catch (e) {
          return false;
        }
      }
    };
  })();

  // -------------------------------------------------------------------------
  // 3) window.EffectsHelper (addBloom, spawnParticles)
  // -------------------------------------------------------------------------
  window.EffectsHelper = {
    addBloom: function(rendererOrScene, sceneOrOpts, camera, opts) {
      var T = getT();
      var renderer = rendererOrScene && rendererOrScene.domElement ? rendererOrScene : null;
      var scene = renderer ? sceneOrOpts : rendererOrScene;
      var cfg = opts || (!renderer ? sceneOrOpts : {}) || {};
      try {
        if (renderer && T) {
          if (T.ACESFilmicToneMapping) renderer.toneMapping = T.ACESFilmicToneMapping;
          renderer.toneMappingExposure = typeof cfg.exposure === 'number' ? cfg.exposure : 1.18;
        }
        if (scene && T && !scene.userData.__bloomLightAdded) {
          scene.userData.__bloomLightAdded = true;
          var hemi = new T.HemisphereLight(0xe0e7ff, 0x1e293b, 0.55);
          scene.add(hemi);
        }
      } catch (e) {}
      return {
        render: function() {
          if (renderer && scene && camera && typeof renderer.render === 'function') {
            renderer.render(scene, camera);
          }
        },
        setStrength: function() {},
        dispose: function() {}
      };
    },

    spawnParticles: function(sceneOrPos, posOrOpts, maybeOpts) {
      var T = getT();
      var isThreeScene = sceneOrPos && typeof sceneOrPos.add === 'function' && T;
      if (isThreeScene) {
        var scene = sceneOrPos;
        var pos = posOrOpts || { x: 0, y: 0, z: 0 };
        var opts = maybeOpts || {};
        var count = Math.min(40, opts.count || 16);
        var color = opts.color || 0x38bdf8;
        var speed = typeof opts.speed === 'number' ? opts.speed : 6;
        var size = typeof opts.size === 'number' ? opts.size : 0.16;
        var lifeMs = typeof opts.life === 'number' ? opts.life : 550;
        var gravity = typeof opts.gravity === 'number' ? opts.gravity : -12;

        var geo = new T.BoxGeometry(size, size, size);
        var mat = new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 1 });
        var particles = [];
        for (var i = 0; i < count; i++) {
          var m = new T.Mesh(geo, mat.clone());
          m.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
          var theta = Math.random() * Math.PI * 2;
          var phi = Math.random() * Math.PI;
          var spd = (0.35 + Math.random() * 0.85) * speed;
          particles.push({
            mesh: m,
            vx: Math.sin(phi) * Math.cos(theta) * spd,
            vy: Math.abs(Math.cos(phi)) * spd + 1.5,
            vz: Math.sin(phi) * Math.sin(theta) * spd
          });
          scene.add(m);
        }
        var start = performance.now();
        var lastT = start;
        function step(now) {
          var dt = Math.min(0.05, (now - lastT) / 1000);
          lastT = now;
          var age = now - start;
          var ratio = Math.min(1, age / lifeMs);
          for (var j = 0; j < particles.length; j++) {
            var p = particles[j];
            p.vy += gravity * dt;
            p.mesh.position.x += p.vx * dt;
            p.mesh.position.y += p.vy * dt;
            p.mesh.position.z += p.vz * dt;
            p.mesh.scale.setScalar(Math.max(0.01, 1 - ratio));
            if (p.mesh.material) p.mesh.material.opacity = 1 - ratio;
          }
          if (ratio < 1) {
            window.requestAnimationFrame(step);
          } else {
            for (var k = 0; k < particles.length; k++) {
              scene.remove(particles[k].mesh);
              if (particles[k].mesh.material) particles[k].mesh.material.dispose();
            }
            geo.dispose();
          }
        }
        window.requestAnimationFrame(step);
        return;
      }

      // 2D DOM / screen particle burst fallback
      var screenPos = (sceneOrPos && typeof sceneOrPos.x === 'number') ? sceneOrPos : (posOrOpts || { x: window.innerWidth / 2, y: window.innerHeight / 2 });
      var domOpts = (sceneOrPos && typeof sceneOrPos.x === 'number') ? (posOrOpts || {}) : (maybeOpts || {});
      var pCount = Math.min(28, domOpts.count || 12);
      var pColor = typeof domOpts.color === 'number' ? '#' + domOpts.color.toString(16).padStart(6, '0') : (domOpts.color || '#38bdf8');
      for (var d = 0; d < pCount; d++) {
        var dot = document.createElement('div');
        var ang = (Math.PI * 2 * d) / pCount + Math.random() * 0.4;
        var dist = 28 + Math.random() * 54;
        dot.style.cssText = 'position:fixed;left:' + (screenPos.x || 0) + 'px;top:' + (screenPos.y || 0) + 'px;width:6px;height:6px;border-radius:9999px;background:' + pColor + ';pointer-events:none;z-index:9999;transition:transform 420ms cubic-bezier(0.16,1,0.3,1),opacity 420ms ease;transform:translate(-50%,-50%) scale(1);opacity:1;';
        document.body.appendChild(dot);
        (function(el, dx, dy){
          origRAF(function(){
            el.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(0.2)';
            el.style.opacity = '0';
          });
          setTimeout(function(){ if (el.parentNode) el.parentNode.removeChild(el); }, 450);
        })(dot, Math.cos(ang) * dist, Math.sin(ang) * dist);
      }
    }
  };

  // -------------------------------------------------------------------------
  // 4) window.JuiceHelper (shake, hitStop, squash, floatingText)
  // -------------------------------------------------------------------------
  var activeShakeTimer = 0;
  window.JuiceHelper = {
    shake: function(intensity, durationMs, target) {
      var amt = typeof intensity === 'number' ? intensity : 8;
      var dur = typeof durationMs === 'number' ? durationMs : 220;
      if (target && target.position && typeof target.position.x === 'number') {
        var baseX = target.position.x;
        var baseY = target.position.y;
        var start = performance.now();
        function shakeObj(now) {
          var p = (now - start) / dur;
          if (p >= 1) {
            target.position.x = baseX;
            target.position.y = baseY;
            return;
          }
          var mag = amt * 0.03 * (1 - p);
          target.position.x = baseX + (Math.random() - 0.5) * 2 * mag;
          target.position.y = baseY + (Math.random() - 0.5) * 2 * mag;
          origRAF(shakeObj);
        }
        origRAF(shakeObj);
        return;
      }

      var el = document.querySelector('canvas') || document.getElementById('game-container') || document.body;
      if (!el) return;
      if (activeShakeTimer) clearTimeout(activeShakeTimer);
      var t0 = performance.now();
      function tickShake(now) {
        var progress = (now - t0) / dur;
        if (progress >= 1) {
          el.style.transform = '';
          return;
        }
        var fade = 1 - progress;
        var dx = (Math.random() - 0.5) * 2 * amt * fade;
        var dy = (Math.random() - 0.5) * 2 * amt * fade;
        el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
        origRAF(tickShake);
      }
      origRAF(tickShake);
    },

    hitStop: function(ms, onResume) {
      var dur = Math.max(16, Math.min(500, typeof ms === 'number' ? ms : 65));
      window.__ENDLOCK_HITSTOP_UNTIL__ = performance.now() + dur;
      if (typeof onResume === 'function') {
        setTimeout(onResume, dur);
      }
    },

    isFrozen: function() {
      return Boolean(window.__ENDLOCK_HITSTOP_UNTIL__ && performance.now() < window.__ENDLOCK_HITSTOP_UNTIL__);
    },

    squash: function(meshOrEl, opts) {
      if (!meshOrEl) return;
      opts = opts || {};
      var dur = opts.duration || 220;
      if (meshOrEl.scale && typeof meshOrEl.scale.set === 'function') {
        var origX = meshOrEl.scale.x || 1;
        var origY = meshOrEl.scale.y || 1;
        var origZ = meshOrEl.scale.z || 1;
        var t0 = performance.now();
        function anim3d(now) {
          var p = Math.min(1, (now - t0) / dur);
          var ease = Math.sin(p * Math.PI);
          meshOrEl.scale.set(
            origX * (1 + 0.28 * ease),
            origY * (1 - 0.28 * ease),
            origZ * (1 + 0.28 * ease)
          );
          if (p < 1) {
            origRAF(anim3d);
          } else {
            meshOrEl.scale.set(origX, origY, origZ);
          }
        }
        origRAF(anim3d);
      } else if (meshOrEl.style) {
        meshOrEl.style.transition = 'transform ' + dur + 'ms cubic-bezier(0.16, 1, 0.3, 1)';
        meshOrEl.style.transform = 'scale(1.22, 0.8)';
        setTimeout(function() {
          meshOrEl.style.transform = 'scale(1, 1)';
        }, Math.round(dur * 0.45));
      }
    },

    floatingText: function(text, pos, opts) {
      opts = opts || {};
      var sx = window.innerWidth * 0.5;
      var sy = window.innerHeight * 0.4;
      if (pos) {
        if (typeof pos.z === 'number' && opts.camera && typeof pos.clone === 'function') {
          var projected = pos.clone().project(opts.camera);
          sx = (projected.x * 0.5 + 0.5) * window.innerWidth;
          sy = (-projected.y * 0.5 + 0.5) * window.innerHeight;
        } else if (typeof pos.x === 'number' && typeof pos.y === 'number') {
          sx = pos.x;
          sy = pos.y;
        }
      }
      var el = document.createElement('div');
      el.textContent = String(text);
      el.style.cssText = [
        'position:fixed',
        'left:' + Math.round(sx) + 'px',
        'top:' + Math.round(sy) + 'px',
        'transform:translate(-50%,-50%) scale(0.9)',
        'pointer-events:none',
        'z-index:9998',
        'font-family:Inter,system-ui,sans-serif',
        'font-weight:800',
        'font-size:' + (opts.fontSize || '18px'),
        'color:' + (opts.color || '#fef08a'),
        'text-shadow:0 2px 10px rgba(0,0,0,0.65)',
        'transition:transform 680ms cubic-bezier(0.16,1,0.3,1),opacity 680ms ease',
        'opacity:1',
        'white-space:nowrap'
      ].join(';');
      document.body.appendChild(el);
      origRAF(function() {
        el.style.transform = 'translate(-50%, calc(-50% - 46px)) scale(1.08)';
        el.style.opacity = '0';
      });
      setTimeout(function() {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 720);
    }
  };

  // -------------------------------------------------------------------------
  // 5) window.ControlHelper (Smooth dt Velocity WASD + Orbit/Zoom + Chase Lerp + Touch)
  // -------------------------------------------------------------------------
  function createControllerBase(camera, target, mode, opts) {
    opts = opts || {};
    var keys = {};
    var yaw = typeof opts.yaw === 'number' ? opts.yaw : 0;
    var pitch = typeof opts.pitch === 'number' ? opts.pitch : (mode === 'third' ? 0.38 : 0);
    var speed = typeof opts.speed === 'number' ? opts.speed : 12;
    var accel = typeof opts.acceleration === 'number' ? opts.acceleration : 14;
    var distance = typeof opts.distance === 'number' ? opts.distance : 9.5;
    var targetDistance = distance;
    var minDistance = typeof opts.minDistance === 'number' ? opts.minDistance : 4;
    var maxDistance = typeof opts.maxDistance === 'number' ? opts.maxDistance : 26;
    var heightOffset = typeof opts.height === 'number' ? opts.height : (mode === 'third' ? 3.5 : 1.7);
    var lookAtHeight = typeof opts.lookAtHeight === 'number' ? opts.lookAtHeight : 1.1;
    var camSmooth = typeof opts.cameraSmooth === 'number' ? opts.cameraSmooth : 10;
    var sensitivity = typeof opts.sensitivity === 'number' ? opts.sensitivity : 0.0045;
    var orbitSpeed = typeof opts.orbitSpeed === 'number' ? opts.orbitSpeed : 2.1;
    var velX = 0, velZ = 0;
    var joyVec = { x: 0, y: 0 };
    var isDragging = false;
    var lastMouseX = 0, lastMouseY = 0;
    var destroyed = false;
    var manualUpdateUsed = false;

    function normalizeAngleDelta(a) {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    }

    function onKeyDown(e) {
      var activeTag = document.activeElement && document.activeElement.tagName ? String(document.activeElement.tagName).toUpperCase() : '';
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      var code = e.code || e.key;
      keys[code] = true;
      keys[String(e.key || '').toLowerCase()] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(code) !== -1) {
        e.preventDefault();
      }
    }
    function onKeyUp(e) {
      var code = e.code || e.key;
      keys[code] = false;
      keys[String(e.key || '').toLowerCase()] = false;
    }
    function onPointerDown(e) {
      if (window.__ENDLOCK_INSPECT_3D__) return;
      if (e.target && e.target.closest && e.target.closest('[data-endlock-joystick], button, input, select, a, [role="button"]')) return;
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    }
    function onPointerMove(e) {
      if (window.__ENDLOCK_INSPECT_3D__) return;
      if (document.pointerLockElement) {
        yaw -= (e.movementX || 0) * sensitivity;
        pitch = Math.max(-0.95, Math.min(1.25, pitch + (e.movementY || 0) * sensitivity * (mode === 'third' ? 1 : -1)));
        return;
      }
      if (!isDragging) return;
      var dx = e.clientX - lastMouseX;
      var dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      yaw -= dx * sensitivity;
      pitch = Math.max(-0.95, Math.min(1.25, pitch + dy * sensitivity * (mode === 'third' ? 1 : -1)));
    }
    function onPointerUp() {
      isDragging = false;
    }
    function onWheel(e) {
      if (window.__ENDLOCK_INSPECT_3D__ || mode !== 'third') return;
      targetDistance = Math.max(minDistance, Math.min(maxDistance, targetDistance + e.deltaY * 0.01));
    }
    function onContextMenu(e) {
      if (e.target && e.target.tagName === 'CANVAS') {
        e.preventDefault();
      }
    }

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('contextmenu', onContextMenu);

    // Mobile Touch Joystick (shown on touch devices or when opts.showJoystick !== false on touch)
    var joyRoot = null;
    var isTouchCapable = ('ontouchstart' in window) || (navigator && navigator.maxTouchPoints > 0);
    if (opts.showJoystick === true || (opts.showJoystick !== false && isTouchCapable)) {
      joyRoot = document.createElement('div');
      joyRoot.setAttribute('data-endlock-joystick', 'true');
      joyRoot.style.cssText = 'position:fixed;bottom:22px;left:22px;width:108px;height:108px;border-radius:9999px;background:rgba(15,23,42,0.45);border:1px solid rgba(255,255,255,0.25);backdrop-filter:blur(8px);z-index:50;touch-action:none;user-select:none;display:flex;align-items:center;justify-content:center;';
      var knob = document.createElement('div');
      knob.style.cssText = 'width:44px;height:44px;border-radius:9999px;background:rgba(99,102,241,0.85);border:2px solid rgba(255,255,255,0.6);box-shadow:0 4px 12px rgba(0,0,0,0.35);pointer-events:none;transform:translate(0px,0px);';
      joyRoot.appendChild(knob);

      var joyActive = false;
      function updateJoy(clientX, clientY) {
        var rect = joyRoot.getBoundingClientRect();
        var cx = rect.left + rect.width / 2;
        var cy = rect.top + rect.height / 2;
        var maxR = rect.width * 0.36;
        var dx = clientX - cx;
        var dy = clientY - cy;
        var len = Math.sqrt(dx * dx + dy * dy);
        if (len > maxR) {
          dx = (dx / len) * maxR;
          dy = (dy / len) * maxR;
        }
        knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
        joyVec.x = dx / maxR;
        joyVec.y = dy / maxR;
      }
      joyRoot.addEventListener('pointerdown', function(e) {
        e.stopPropagation();
        e.preventDefault();
        joyActive = true;
        updateJoy(e.clientX, e.clientY);
      });
      window.addEventListener('pointermove', function(e) {
        if (!joyActive) return;
        updateJoy(e.clientX, e.clientY);
      });
      function resetJoy() {
        joyActive = false;
        joyVec.x = 0;
        joyVec.y = 0;
        knob.style.transform = 'translate(0px,0px)';
      }
      window.addEventListener('pointerup', resetJoy);
      window.addEventListener('pointercancel', resetJoy);
      document.body.appendChild(joyRoot);
    }

    function getInput() {
      var forward = (keys['KeyW'] || keys['ArrowUp'] || keys['w'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] || keys['s'] ? 1 : 0) - joyVec.y;
      var right = (keys['KeyD'] || keys['ArrowRight'] || keys['d'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] || keys['a'] ? 1 : 0) + joyVec.x;
      var orbit = (keys['KeyQ'] || keys['q'] ? 1 : 0) - (keys['KeyE'] || keys['e'] ? 1 : 0);
      var jump = Boolean(keys['Space'] || keys[' ']);
      return {
        forward: Math.max(-1, Math.min(1, forward)),
        right: Math.max(-1, Math.min(1, right)),
        orbit: orbit,
        jump: jump,
        yaw: yaw,
        pitch: pitch
      };
    }

    function applyStep(dt) {
      if (destroyed) return;
      var clampedDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
      var inp = getInput();

      // Smooth Q / E keyboard camera orbit + mouse-wheel zoom damping
      if (inp.orbit !== 0) {
        yaw += inp.orbit * orbitSpeed * clampedDt;
      }
      distance += (targetDistance - distance) * (1 - Math.exp(-12 * clampedDt));

      var sinY = Math.sin(yaw);
      var cosY = Math.cos(yaw);
      var dirX = (-sinY * inp.forward + cosY * inp.right);
      var dirZ = (-cosY * inp.forward - sinY * inp.right);
      var mag = Math.sqrt(dirX * dirX + dirZ * dirZ);
      if (mag > 1) { dirX /= mag; dirZ /= mag; }

      // Smooth delta-time velocity + exponential acceleration/damping
      var targetVx = dirX * speed;
      var targetVz = dirZ * speed;
      var moveFactor = 1 - Math.exp(-accel * clampedDt);
      velX += (targetVx - velX) * moveFactor;
      velZ += (targetVz - velZ) * moveFactor;

      var anchor = target || camera;
      if (anchor && anchor.position) {
        anchor.position.x += velX * clampedDt;
        anchor.position.z += velZ * clampedDt;
        if (typeof opts.bounds === 'number' && opts.bounds > 0) {
          anchor.position.x = Math.max(-opts.bounds, Math.min(opts.bounds, anchor.position.x));
          anchor.position.z = Math.max(-opts.bounds, Math.min(opts.bounds, anchor.position.z));
        }
      }

      if (mode === 'third' && target && target.position && camera && camera.position) {
        var speedSq = velX * velX + velZ * velZ;
        if (speedSq > 0.15 && target.rotation) {
          var targetHeading = Math.atan2(velX, velZ);
          var diff = normalizeAngleDelta(targetHeading - target.rotation.y);
          target.rotation.y += diff * (1 - Math.exp(-12 * clampedDt));
        }
        var camX = target.position.x + Math.sin(yaw) * Math.cos(pitch) * distance;
        var camY = target.position.y + heightOffset + Math.sin(pitch) * distance * 0.65;
        var camZ = target.position.z + Math.cos(yaw) * Math.cos(pitch) * distance;
        var camLerp = 1 - Math.exp(-camSmooth * clampedDt);
        camera.position.x += (camX - camera.position.x) * camLerp;
        camera.position.y += (camY - camera.position.y) * camLerp;
        camera.position.z += (camZ - camera.position.z) * camLerp;
        if (typeof camera.lookAt === 'function') {
          camera.lookAt(target.position.x, target.position.y + lookAtHeight, target.position.z);
        }
      } else if (mode === 'first' && camera && camera.position) {
        if (target && target.position) {
          camera.position.set(target.position.x, target.position.y + heightOffset, target.position.z);
        }
        if (camera.rotation) {
          camera.rotation.order = 'YXZ';
          camera.rotation.y = yaw;
          camera.rotation.x = pitch;
        }
      }
    }

    var lastAutoT = performance.now();
    function autoTick(now) {
      if (destroyed) return;
      var dt = (now - lastAutoT) / 1000;
      lastAutoT = now;
      if (!manualUpdateUsed && !watchdogPaused) {
        applyStep(dt);
      }
      origRAF(autoTick);
    }
    if (opts.autoUpdate !== false) {
      origRAF(autoTick);
    }

    return {
      update: function(dt) {
        manualUpdateUsed = true;
        applyStep(dt);
      },
      getInput: getInput,
      getYaw: function() { return yaw; },
      getPitch: function() { return pitch; },
      getDistance: function() { return distance; },
      setZoom: function(nextDist) {
        if (typeof nextDist === 'number') {
          targetDistance = Math.max(minDistance, Math.min(maxDistance, nextDist));
        }
      },
      getVelocity: function() { return { x: velX, z: velZ }; },
      get isMoving() { return (velX * velX + velZ * velZ) > 0.25; },
      setPosition: function(x, y, z) {
        var anchor = target || camera;
        if (anchor && anchor.position) anchor.position.set(x, y, z);
      },
      destroy: function() {
        destroyed = true;
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('wheel', onWheel);
        window.removeEventListener('contextmenu', onContextMenu);
        if (joyRoot && joyRoot.parentNode) joyRoot.parentNode.removeChild(joyRoot);
      }
    };
  }

  window.ControlHelper = {
    attachThirdPerson: function(camera, targetMesh, opts) {
      if (camera && !camera.isCamera && targetMesh && targetMesh.isCamera) {
        var tmp = camera;
        camera = targetMesh;
        targetMesh = tmp;
      }
      return createControllerBase(camera, targetMesh, 'third', opts);
    },
    attachFirstPerson: function(camera, playerObj, opts) {
      if (camera && !camera.isCamera && playerObj && playerObj.isCamera) {
        var tmp = camera;
        camera = playerObj;
        playerObj = tmp;
      }
      return createControllerBase(camera, playerObj, 'first', opts);
    }
  };

  // -------------------------------------------------------------------------
  // 6) window.GameHelper (setScore, setHealth, gameOver, showToast)
  // -------------------------------------------------------------------------
  var hudRoot = null;
  var scoreValEl = null;
  var healthWrapEl = null;
  var healthBarEl = null;
  var healthTextEl = null;
  var currentScore = 0;

  window.__ENDLOCK_GET_METRICS__ = function() {
    return {
      fps: Math.round(currentFps),
      userRafCalls: userRafCalls,
      score: currentScore,
      watchdogPaused: watchdogPaused
    };
  };

  function ensureHud() {
    if (hudRoot) return;
    hudRoot = document.createElement('div');
    hudRoot.id = '__endlock_gamehelper_hud__';
    hudRoot.style.cssText = 'position:fixed;top:14px;left:14px;z-index:60;display:flex;flex-wrap:wrap;align-items:center;gap:10px;pointer-events:none;font-family:Inter,system-ui,sans-serif;';
    document.body.appendChild(hudRoot);
  }

  window.GameHelper = {
    setScore: function(val) {
      currentScore = Number(val) || 0;
      ensureHud();
      if (!scoreValEl) {
        var card = document.createElement('div');
        card.style.cssText = 'display:flex;align-items:center;gap:6px;padding:6px 12px;border-radius:9999px;background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.16);color:#f8fafc;font-size:13px;font-weight:700;backdrop-filter:blur(8px);box-shadow:0 4px 16px rgba(0,0,0,0.25);';
        var lbl = document.createElement('span');
        lbl.textContent = 'Score';
        lbl.style.color = '#94a3b8';
        scoreValEl = document.createElement('span');
        scoreValEl.style.fontVariantNumeric = 'tabular-nums';
        card.appendChild(lbl);
        card.appendChild(scoreValEl);
        hudRoot.appendChild(card);
      }
      scoreValEl.textContent = String(currentScore);
    },

    setHealth: function(hp, maxHp) {
      var maxVal = Math.max(1, Number(maxHp) || 100);
      var cur = Math.max(0, Math.min(maxVal, Number(hp) || 0));
      var pct = Math.round((cur / maxVal) * 100);
      ensureHud();
      if (!healthWrapEl) {
        healthWrapEl = document.createElement('div');
        healthWrapEl.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:9999px;background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.16);color:#f8fafc;font-size:12px;font-weight:700;backdrop-filter:blur(8px);box-shadow:0 4px 16px rgba(0,0,0,0.25);';
        var barOuter = document.createElement('div');
        barOuter.style.cssText = 'width:88px;height:8px;border-radius:9999px;background:rgba(255,255,255,0.15);overflow:hidden;';
        healthBarEl = document.createElement('div');
        healthBarEl.style.cssText = 'height:100%;width:100%;border-radius:9999px;transition:width 180ms ease,background-color 180ms ease;background:#10b981;';
        barOuter.appendChild(healthBarEl);
        healthTextEl = document.createElement('span');
        healthTextEl.style.fontVariantNumeric = 'tabular-nums';
        healthWrapEl.appendChild(barOuter);
        healthWrapEl.appendChild(healthTextEl);
        hudRoot.appendChild(healthWrapEl);
      }
      healthBarEl.style.width = pct + '%';
      healthBarEl.style.background = pct > 55 ? '#10b981' : pct > 25 ? '#f59e0b' : '#ef4444';
      healthTextEl.textContent = Math.round(cur) + ' / ' + Math.round(maxVal);
    },

    showToast: function(message, type, durationMs) {
      var dur = typeof durationMs === 'number' ? durationMs : 2600;
      var bg = type === 'error' ? 'rgba(220,38,38,0.92)' : type === 'success' ? 'rgba(5,150,105,0.92)' : 'rgba(15,23,42,0.88)';
      var toast = document.createElement('div');
      toast.textContent = String(message || '');
      toast.style.cssText = 'position:fixed;top:18px;left:50%;transform:translate(-50%,-10px);opacity:0;z-index:10000;padding:8px 16px;border-radius:9999px;background:' + bg + ';border:1px solid rgba(255,255,255,0.18);color:#fff;font-family:Inter,system-ui,sans-serif;font-size:12.5px;font-weight:600;backdrop-filter:blur(8px);box-shadow:0 10px 25px rgba(0,0,0,0.28);pointer-events:none;transition:transform 200ms ease,opacity 200ms ease;';
      document.body.appendChild(toast);
      origRAF(function() {
        toast.style.transform = 'translate(-50%,0)';
        toast.style.opacity = '1';
      });
      setTimeout(function() {
        toast.style.transform = 'translate(-50%,-8px)';
        toast.style.opacity = '0';
        setTimeout(function() {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 220);
      }, dur);
    },

    gameOver: function(opts) {
      opts = opts || {};
      var existing = document.getElementById('__endlock_gameover_modal__');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      var overlay = document.createElement('div');
      overlay.id = '__endlock_gameover_modal__';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:9995;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,0.72);backdrop-filter:blur(6px);padding:20px;font-family:Inter,system-ui,sans-serif;';
      var card = document.createElement('div');
      card.style.cssText = 'width:100%;max-width:340px;border-radius:20px;background:#0f172a;border:1px solid rgba(255,255,255,0.16);padding:26px;text-align:center;color:#f8fafc;box-shadow:0 24px 60px rgba(0,0,0,0.5);';
      var title = document.createElement('h2');
      title.textContent = opts.title || 'Game Over';
      title.style.cssText = 'margin:0 0 8px;font-size:24px;font-weight:800;';
      var sub = document.createElement('p');
      var displayScore = typeof opts.score === 'number' ? opts.score : currentScore;
      sub.textContent = opts.subtitle || ('Final Score: ' + displayScore);
      sub.style.cssText = 'margin:0 0 20px;font-size:14px;color:#cbd5e1;font-variant-numeric:tabular-nums;';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = opts.buttonText || 'Play Again';
      btn.style.cssText = 'width:100%;padding:12px 18px;border:0;border-radius:12px;background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#fff;font-size:14px;font-weight:700;cursor:pointer;';
      btn.onclick = function() {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (typeof opts.onRestart === 'function') {
          opts.onRestart();
        } else {
          window.location.reload();
        }
      };
      card.appendChild(title);
      card.appendChild(sub);
      card.appendChild(btn);
      overlay.appendChild(card);
      document.body.appendChild(overlay);
    },

    initMiniMap: function(opts) {
      opts = opts || {};
      var size = typeof opts.size === 'number' ? opts.size : 124;
      var existing = document.getElementById('__endlock_minimap_canvas__');
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
      var wrap = document.createElement('div');
      wrap.id = '__endlock_minimap_wrap__';
      wrap.style.cssText = 'position:fixed;top:16px;right:16px;z-index:55;width:' + size + 'px;height:' + size + 'px;border-radius:9999px;background:rgba(15,23,42,0.78);border:1.5px solid rgba(56,189,248,0.45);box-shadow:0 8px 24px rgba(2,6,23,0.45);backdrop-filter:blur(8px);pointer-events:none;overflow:hidden;';
      var canvas = document.createElement('canvas');
      canvas.id = '__endlock_minimap_canvas__';
      canvas.width = size;
      canvas.height = size;
      canvas.style.cssText = 'display:block;width:100%;height:100%;';
      wrap.appendChild(canvas);
      document.body.appendChild(wrap);
      return canvas;
    },

    updateMiniMap: function(playerObjOrPos, stateOpts) {
      stateOpts = stateOpts || {};
      var canvas = document.getElementById('__endlock_minimap_canvas__');
      if (!canvas) {
        canvas = this.initMiniMap(stateOpts);
      }
      var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
      if (!ctx) return;

      var w = canvas.width;
      var h = canvas.height;
      var cx = w * 0.5;
      var cy = h * 0.5;
      var radiusPx = w * 0.44;
      var radarRange = typeof stateOpts.range === 'number' ? stateOpts.range : 75;

      var pPos = playerObjOrPos && playerObjOrPos.position ? playerObjOrPos.position : (playerObjOrPos || { x: 0, z: 0 });
      var px = Number(pPos.x) || 0;
      var pz = Number(pPos.z) || 0;
      var playerYaw = typeof stateOpts.yaw === 'number'
        ? stateOpts.yaw
        : (playerObjOrPos && playerObjOrPos.rotation ? Number(playerObjOrPos.rotation.y) || 0 : 0);

      ctx.clearRect(0, 0, w, h);

      // Subtle radar rings & crosshair
      ctx.strokeStyle = 'rgba(56,189,248,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, radiusPx * 0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - radiusPx, cy); ctx.lineTo(cx + radiusPx, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - radiusPx); ctx.lineTo(cx, cy + radiusPx); ctx.stroke();

      function drawDots(list, color, dotSize) {
        if (!Array.isArray(list)) return;
        ctx.fillStyle = color;
        for (var i = 0; i < list.length; i++) {
          var item = list[i];
          if (!item) continue;
          var pos = item.position ? item.position : item;
          var dx = (Number(pos.x) || 0) - px;
          var dz = (Number(pos.z) || 0) - pz;
          var nx = (dx / radarRange) * radiusPx;
          var nz = (dz / radarRange) * radiusPx;
          var dist = Math.sqrt(nx * nx + nz * nz);
          if (dist > radiusPx - 3) {
            nx = (nx / dist) * (radiusPx - 3);
            nz = (nz / dist) * (radiusPx - 3);
          }
          ctx.beginPath();
          ctx.arc(cx + nx, cy + nz, dotSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawDots(stateOpts.landmarks, 'rgba(148,163,184,0.85)', 2.5);
      drawDots(stateOpts.pickups || stateOpts.coins || stateOpts.objectives, '#facc15', 3);
      drawDots(stateOpts.enemies || stateOpts.obstacles, '#fb7185', 3.5);

      // Player heading cone & center blip
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-playerYaw);
      ctx.fillStyle = 'rgba(56,189,248,0.25)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 18, -Math.PI * 0.72, -Math.PI * 0.28);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.5, 4.5);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4.5, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };

  // -------------------------------------------------------------------------
  // 7) window.PeerHelper (P2P WebRTC Multiplayer via PeerJS)
  // -------------------------------------------------------------------------
  var peerInstance = null;
  var peerConnections = [];
  var receiveCallbacks = [];
  var connectCallbacks = [];
  var disconnectCallbacks = [];
  var roomPillEl = null;
  var roomStatusEl = null;
  var lastSyncSentAt = 0;

  function ensurePeerJsLoaded() {
    if (window.Peer) return Promise.resolve(window.Peer);
    return new Promise(function(resolve, reject) {
      var existing = document.querySelector('script[src*="peerjs"]');
      if (existing) {
        var tries = 0;
        var poll = setInterval(function() {
          tries++;
          if (window.Peer) { clearInterval(poll); resolve(window.Peer); }
          else if (tries > 50) { clearInterval(poll); reject(new Error('PeerJS failed to initialize.')); }
        }, 100);
        return;
      }
      var s = document.createElement('script');
      s.src = '${PEERJS_CDN_URL}';
      s.onload = function() {
        if (window.Peer) resolve(window.Peer);
        else reject(new Error('PeerJS loaded without global Peer.'));
      };
      s.onerror = function() { reject(new Error('Could not load PeerJS library.')); };
      document.head.appendChild(s);
    });
  }

  function randomRoomCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    var out = '';
    for (var i = 0; i < 4; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  }

  function renderRoomPill(code, statusText) {
    if (!roomPillEl) {
      roomPillEl = document.createElement('div');
      roomPillEl.id = '__endlock_peer_room_pill__';
      roomPillEl.style.cssText = 'position:fixed;top:14px;right:14px;z-index:70;display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:9999px;background:rgba(15,23,42,0.86);border:1px solid rgba(99,102,241,0.55);color:#f8fafc;font-family:Inter,system-ui,sans-serif;font-size:12px;font-weight:700;backdrop-filter:blur(10px);box-shadow:0 8px 24px rgba(0,0,0,0.3);';
      var badge = document.createElement('span');
      badge.id = '__endlock_peer_code_text__';
      badge.style.cssText = 'letter-spacing:0.08em;color:#a5b4fc;font-variant-numeric:tabular-nums;';
      roomStatusEl = document.createElement('span');
      roomStatusEl.style.cssText = 'font-size:11px;font-weight:600;color:#cbd5e1;';
      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = 'Copy';
      copyBtn.style.cssText = 'padding:2px 8px;border-radius:9999px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#fff;font-size:10.5px;font-weight:700;cursor:pointer;';
      copyBtn.onclick = function() {
        var c = window.PeerHelper.roomCode || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(c).catch(function(){});
        }
        copyBtn.textContent = 'Copied!';
        setTimeout(function() { copyBtn.textContent = 'Copy'; }, 1500);
      };
      roomPillEl.appendChild(badge);
      roomPillEl.appendChild(roomStatusEl);
      roomPillEl.appendChild(copyBtn);
      document.body.appendChild(roomPillEl);
    }
    var codeSpan = document.getElementById('__endlock_peer_code_text__');
    if (codeSpan) codeSpan.textContent = 'ROOM: ' + code;
    if (roomStatusEl) roomStatusEl.textContent = statusText || '';
  }

  function wireDataConnection(conn) {
    if (!conn) return;
    if (peerConnections.indexOf(conn) === -1) {
      peerConnections.push(conn);
    }
    conn.on('open', function() {
      window.PeerHelper.isConnected = true;
      if (roomStatusEl) roomStatusEl.textContent = '• 2P Live';
      for (var i = 0; i < connectCallbacks.length; i++) {
        try { connectCallbacks[i](conn); } catch (e) {}
      }
    });
    conn.on('data', function(data) {
      for (var i = 0; i < receiveCallbacks.length; i++) {
        try { receiveCallbacks[i](data, conn); } catch (e) {}
      }
    });
    conn.on('close', function() {
      peerConnections = peerConnections.filter(function(c) { return c !== conn && c.open; });
      window.PeerHelper.isConnected = peerConnections.length > 0;
      if (!window.PeerHelper.isConnected && roomStatusEl) {
        roomStatusEl.textContent = '• Waiting...';
      }
      for (var i = 0; i < disconnectCallbacks.length; i++) {
        try { disconnectCallbacks[i](conn); } catch (e) {}
      }
    });
  }

  window.PeerHelper = {
    roomCode: '',
    role: 'none',
    isConnected: false,

    host: function() {
      return ensurePeerJsLoaded().then(function(PeerCtor) {
        if (peerInstance) {
          try { peerInstance.destroy(); } catch (e) {}
        }
        peerConnections = [];
        window.PeerHelper.isConnected = false;
        window.PeerHelper.role = 'host';

        return new Promise(function(resolve, reject) {
          var attempts = 0;
          function tryHost() {
            attempts++;
            var code = randomRoomCode();
            var peerId = 'endlock-p2p-' + code;
            var peer = new PeerCtor(peerId);
            peer.on('open', function() {
              peerInstance = peer;
              window.PeerHelper.roomCode = code;
              renderRoomPill(code, '• Waiting for P2...');
              peer.on('connection', function(conn) {
                wireDataConnection(conn);
              });
              resolve(code);
            });
            peer.on('error', function(err) {
              if (err && err.type === 'unavailable-id' && attempts < 5) {
                try { peer.destroy(); } catch (e) {}
                tryHost();
              } else {
                reject(err || new Error('Could not host multiplayer room.'));
              }
            });
          }
          tryHost();
        });
      });
    },

    join: function(code) {
      var cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (!cleanCode) return Promise.reject(new Error('Please enter a 4-letter room code.'));
      return ensurePeerJsLoaded().then(function(PeerCtor) {
        if (peerInstance) {
          try { peerInstance.destroy(); } catch (e) {}
        }
        peerConnections = [];
        window.PeerHelper.isConnected = false;
        window.PeerHelper.role = 'guest';
        window.PeerHelper.roomCode = cleanCode;

        return new Promise(function(resolve, reject) {
          var peer = new PeerCtor();
          peerInstance = peer;
          peer.on('open', function() {
            renderRoomPill(cleanCode, '• Connecting...');
            var conn = peer.connect('endlock-p2p-' + cleanCode, { reliable: false });
            wireDataConnection(conn);
            conn.on('open', function() {
              resolve(conn);
            });
            conn.on('error', function(err) {
              reject(err || new Error('Failed to join room ' + cleanCode));
            });
          });
          peer.on('error', function(err) {
            reject(err || new Error('Could not connect to room ' + cleanCode));
          });
        });
      });
    },

    onReceive: function(cb) {
      if (typeof cb === 'function' && receiveCallbacks.indexOf(cb) === -1) {
        receiveCallbacks.push(cb);
      }
    },

    onConnect: function(cb) {
      if (typeof cb === 'function' && connectCallbacks.indexOf(cb) === -1) {
        connectCallbacks.push(cb);
      }
    },

    onDisconnect: function(cb) {
      if (typeof cb === 'function' && disconnectCallbacks.indexOf(cb) === -1) {
        disconnectCallbacks.push(cb);
      }
    },

    sync: function(myData, onReceive) {
      if (typeof onReceive === 'function') {
        receiveCallbacks = [onReceive];
      }
      var now = performance.now();
      if (now - lastSyncSentAt < 16) return;
      lastSyncSentAt = now;
      if (myData === undefined) return;
      for (var i = 0; i < peerConnections.length; i++) {
        var conn = peerConnections[i];
        if (conn && conn.open) {
          try { conn.send(myData); } catch (e) {}
        }
      }
    },

    send: function(data) {
      for (var i = 0; i < peerConnections.length; i++) {
        var conn = peerConnections[i];
        if (conn && conn.open) {
          try { conn.send(data); } catch (e) {}
        }
      }
    },

    disconnect: function() {
      try { if (peerInstance) peerInstance.destroy(); } catch (e) {}
      peerInstance = null;
      peerConnections = [];
      window.PeerHelper.isConnected = false;
      window.PeerHelper.roomCode = '';
      if (roomPillEl && roomPillEl.parentNode) {
        roomPillEl.parentNode.removeChild(roomPillEl);
        roomPillEl = null;
        roomStatusEl = null;
      }
    }
  };

  // -------------------------------------------------------------------------
  // 8) Live window.GAME_CONFIG Sync (60fps Physics / Gameplay Sliders)
  // -------------------------------------------------------------------------
  var initialConfigBounds = {};
  var lastSentConfigSig = '';

  function computeConfigEntryMeta(key, val) {
    if (initialConfigBounds[key]) {
      return {
        key: key,
        value: val,
        min: initialConfigBounds[key].min,
        max: initialConfigBounds[key].max,
        step: initialConfigBounds[key].step
      };
    }
    var minVal = 0;
    var maxVal = 10;
    var stepVal = 0.1;
    if (val === 0) {
      minVal = -50;
      maxVal = 50;
      stepVal = 0.5;
    } else if (val > 0) {
      minVal = 0;
      if (val <= 1) {
        maxVal = Math.max(2, Number((val * 4).toFixed(2)));
        stepVal = 0.02;
      } else if (val <= 10) {
        maxVal = Math.max(10, Math.ceil(val * 3));
        stepVal = 0.1;
      } else {
        maxVal = Math.ceil(val * 3);
        stepVal = val >= 100 ? 5 : 1;
      }
    } else {
      var absV = Math.abs(val);
      minVal = -Math.ceil(absV * 3);
      maxVal = Math.ceil(absV * 3);
      stepVal = absV <= 1 ? 0.02 : absV <= 10 ? 0.1 : 1;
    }
    initialConfigBounds[key] = { min: minVal, max: maxVal, step: stepVal, defaultValue: val };
    return { key: key, value: val, min: minVal, max: maxVal, step: stepVal };
  }

  function collectGameConfigEntries() {
    var cfg = window.GAME_CONFIG;
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return [];
    var pairs = Object.entries(cfg);
    var out = [];
    for (var i = 0; i < pairs.length; i++) {
      var k = pairs[i][0];
      var v = pairs[i][1];
      if (typeof v === 'number' && isFinite(v)) {
        out.push(computeConfigEntryMeta(k, v));
      }
    }
    return out;
  }

  function broadcastGameConfig(force) {
    var entries = collectGameConfigEntries();
    if (entries.length === 0) return;
    var sig = entries.map(function(e) { return e.key + ':' + e.value; }).join('|');
    if (!force && sig === lastSentConfigSig) return;
    lastSentConfigSig = sig;
    try {
      window.parent.postMessage({ __gameConfig: entries }, '*');
    } catch (e) {}
  }

  var configPollTicks = 0;
  var configPollTimer = setInterval(function() {
    configPollTicks++;
    broadcastGameConfig(false);
    if (configPollTicks > 40) {
      clearInterval(configPollTimer);
    }
  }, 250);
  window.addEventListener('load', function() {
    setTimeout(function() { broadcastGameConfig(true); }, 120);
    setTimeout(function() { broadcastGameConfig(false); }, 600);
  });

  // -------------------------------------------------------------------------
  // 9) Visual Click-to-Edit (HTML Elements + 3D Meshes + 0-AI-Call Live Mutator)
  // -------------------------------------------------------------------------
  window.__ENDLOCK_INSPECT_3D__ = false;
  var lastThreeScene = null;
  var lastThreeCamera = null;
  var lastThreeRenderer = null;
  var threeHooked = false;
  var activeOutlineObj = null;
  var activeOutlineParent = null;
  var activeSelectedEl = null;
  var hoverOverlayEl = null;
  var selectedOverlayEl = null;
  var hoverLabelEl = null;

  function ensureVisualOverlayElements() {
    if (!document.body) return;
    if (!hoverOverlayEl) {
      hoverOverlayEl = document.createElement('div');
      hoverOverlayEl.setAttribute('data-endlock-inspector', 'true');
      hoverOverlayEl.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483644;border:2px dashed #06b6d4;background:rgba(6,182,212,0.08);border-radius:4px;display:none;transition:all 60ms ease-out;';
      hoverLabelEl = document.createElement('span');
      hoverLabelEl.setAttribute('data-endlock-inspector', 'true');
      hoverLabelEl.style.cssText = 'position:absolute;top:-20px;left:0;background:#0f172a;color:#67e8f9;font:600 10px/1.2 ui-sans-serif,system-ui,sans-serif;padding:2px 6px;border-radius:4px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);';
      hoverOverlayEl.appendChild(hoverLabelEl);
      document.body.appendChild(hoverOverlayEl);
    }
    if (!selectedOverlayEl) {
      selectedOverlayEl = document.createElement('div');
      selectedOverlayEl.setAttribute('data-endlock-inspector', 'true');
      selectedOverlayEl.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483643;border:2px solid #4f46e5;background:rgba(79,70,229,0.08);border-radius:4px;display:none;box-shadow:0 0 0 2px rgba(255,255,255,0.65);';
      document.body.appendChild(selectedOverlayEl);
    }
  }

  function positionOverlayBox(boxEl, targetEl, labelText) {
    if (!boxEl || !targetEl || !targetEl.getBoundingClientRect) return;
    var rect = targetEl.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      boxEl.style.display = 'none';
      return;
    }
    boxEl.style.display = 'block';
    boxEl.style.left = Math.max(0, rect.left) + 'px';
    boxEl.style.top = Math.max(0, rect.top) + 'px';
    boxEl.style.width = rect.width + 'px';
    boxEl.style.height = rect.height + 'px';
    if (boxEl === hoverOverlayEl && hoverLabelEl && labelText) {
      hoverLabelEl.textContent = labelText;
      hoverLabelEl.style.top = rect.top < 24 ? '2px' : '-20px';
    }
  }

  function hideVisualOverlays(clearSelectedRef) {
    if (hoverOverlayEl) hoverOverlayEl.style.display = 'none';
    if (selectedOverlayEl && clearSelectedRef) selectedOverlayEl.style.display = 'none';
    if (clearSelectedRef) activeSelectedEl = null;
  }

  function isInspectorNode(el) {
    if (!el || !el.getAttribute) return false;
    return el.getAttribute('data-endlock-inspector') === 'true' || Boolean(el.closest && el.closest('[data-endlock-inspector="true"]'));
  }

  function buildElementDescriptor(el) {
    if (!el || !el.tagName) return 'element';
    var tag = el.tagName.toLowerCase();
    var id = el.id ? '#' + String(el.id).trim() : '';
    var cls = '';
    if (!id && el.className && typeof el.className === 'string') {
      var parts = el.className.trim().split(' ').filter(function(c) {
        return c && c.indexOf('hover:') !== 0 && c.indexOf('focus:') !== 0 && c.indexOf('active:') !== 0 && c.indexOf('sm:') !== 0 && c.indexOf('md:') !== 0 && c.indexOf('lg:') !== 0 && c.indexOf('xl:') !== 0;
      }).slice(0, 2);
      if (parts.length > 0) cls = '.' + parts.join('.');
    }
    return tag + id + cls;
  }

  function rgbToHexColor(rawColor, fallbackHex) {
    if (!rawColor || typeof rawColor !== 'string') return fallbackHex;
    var trimmed = rawColor.trim();
    if (trimmed === 'transparent' || trimmed === 'rgba(0, 0, 0, 0)') return fallbackHex;
    if (trimmed.charAt(0) === '#' && (trimmed.length === 7 || trimmed.length === 4)) {
      if (trimmed.length === 4) {
        return ('#' + trimmed.charAt(1) + trimmed.charAt(1) + trimmed.charAt(2) + trimmed.charAt(2) + trimmed.charAt(3) + trimmed.charAt(3)).toLowerCase();
      }
      return trimmed.toLowerCase();
    }
    if (trimmed.toLowerCase().indexOf('rgb') !== 0) return fallbackHex;
    var parts = trimmed.replace(/[^0-9,]/g, '').split(',');
    if (parts.length < 3) return fallbackHex;
    var toHex = function(n) {
      var v = parseInt(n, 10);
      if (isNaN(v)) v = 0;
      var h = Math.max(0, Math.min(255, v)).toString(16);
      return h.length === 1 ? '0' + h : h;
    };
    return '#' + toHex(parts[0]) + toHex(parts[1]) + toHex(parts[2]);
  }

  function extractElementStyles(el) {
    var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    var hasChildElements = el.children && el.children.length > 0;
    var rawText = typeof el.innerText === 'string' ? el.innerText.trim() : '';
    var canEditText = !hasChildElements || (rawText.length > 0 && rawText.length <= 160 && el.children.length <= 2);
    return {
      text: canEditText ? rawText : '',
      hasDirectText: canEditText && rawText.length > 0,
      color: rgbToHexColor(cs ? cs.color : '', '#0f172a'),
      backgroundColor: rgbToHexColor(cs ? cs.backgroundColor : '', '#ffffff'),
      isTransparentBg: !cs || cs.backgroundColor === 'transparent' || cs.backgroundColor === 'rgba(0, 0, 0, 0)',
      padding: cs ? (cs.paddingTop || '0px') : '0px'
    };
  }

  function ensureThreeRenderHook() {
    var T = getT();
    if (!T || threeHooked || !T.WebGLRenderer || !T.WebGLRenderer.prototype) return;
    var origRender = T.WebGLRenderer.prototype.render;
    if (typeof origRender !== 'function') return;
    threeHooked = true;
    T.WebGLRenderer.prototype.render = function(scene, camera) {
      if (scene && scene.isScene) lastThreeScene = scene;
      if (camera && camera.isCamera) lastThreeCamera = camera;
      lastThreeRenderer = this;
      return origRender.apply(this, arguments);
    };
  }

  var threeHookTimer = setInterval(function() {
    ensureThreeRenderHook();
    if (threeHooked) clearInterval(threeHookTimer);
  }, 200);
  setTimeout(function() { clearInterval(threeHookTimer); }, 15000);

  function clearInspectorOutline() {
    if (activeOutlineObj && activeOutlineParent) {
      try { activeOutlineParent.remove(activeOutlineObj); } catch (e) {}
    }
    if (activeOutlineObj) {
      try {
        if (activeOutlineObj.geometry && activeOutlineObj.geometry.dispose) activeOutlineObj.geometry.dispose();
        if (activeOutlineObj.material && activeOutlineObj.material.dispose) activeOutlineObj.material.dispose();
      } catch (e) {}
    }
    activeOutlineObj = null;
    activeOutlineParent = null;
  }

  function resolveMeshDisplayName(mesh) {
    if (!mesh) return 'Mesh';
    var cur = mesh;
    while (cur) {
      if (cur.name && String(cur.name).trim()) {
        return String(cur.name).trim();
      }
      if (cur.userData && (cur.userData.name || cur.userData.label || cur.userData.type)) {
        return String(cur.userData.name || cur.userData.label || cur.userData.type).trim();
      }
      if (cur.isScene) break;
      cur = cur.parent;
    }
    var geoName = mesh.geometry && mesh.geometry.type
      ? String(mesh.geometry.type).replace(/BufferGeometry$|Geometry$/i, '')
      : '';
    return (geoName ? geoName + 'Mesh' : 'Mesh') + (typeof mesh.id === 'number' ? '_' + mesh.id : '');
  }

  function highlightPickedMesh(mesh) {
    var T = getT();
    if (!T || !mesh) return;
    clearInspectorOutline();
    try {
      if (mesh.geometry && T.WireframeGeometry && T.LineSegments && T.LineBasicMaterial) {
        var wireGeo = new T.WireframeGeometry(mesh.geometry);
        var wireMat = new T.LineBasicMaterial({
          color: 0x22d3ee,
          depthTest: false,
          transparent: true,
          opacity: 0.95
        });
        var wire = new T.LineSegments(wireGeo, wireMat);
        wire.renderOrder = 9999;
        wire.scale.setScalar(1.015);
        wire.userData.__endlockInspectorOverlay = true;
        mesh.add(wire);
        activeOutlineObj = wire;
        activeOutlineParent = mesh;
        return;
      }
      if (T.BoxHelper && lastThreeScene) {
        var helper = new T.BoxHelper(mesh, 0x22d3ee);
        helper.userData.__endlockInspectorOverlay = true;
        lastThreeScene.add(helper);
        activeOutlineObj = helper;
        activeOutlineParent = lastThreeScene;
      }
    } catch (e) {}
  }

  function handleInspectPointerBlock(e) {
    if (!window.__ENDLOCK_INSPECT_3D__) return;
    e.preventDefault();
    e.stopPropagation();
  }

  function handleInspectMouseMove(e) {
    if (!window.__ENDLOCK_INSPECT_3D__) return;
    ensureVisualOverlayElements();
    var target = document.elementFromPoint(e.clientX, e.clientY);
    if (!target || isInspectorNode(target) || target === document.documentElement || target === document.body) {
      if (hoverOverlayEl) hoverOverlayEl.style.display = 'none';
      return;
    }
    positionOverlayBox(hoverOverlayEl, target, buildElementDescriptor(target));
  }

  function handleInspectClick(e) {
    if (!window.__ENDLOCK_INSPECT_3D__) return;
    e.preventDefault();
    e.stopPropagation();
    ensureVisualOverlayElements();

    var clickedEl = document.elementFromPoint(e.clientX, e.clientY) || e.target;
    var isCanvasClick = Boolean(clickedEl && clickedEl.tagName && clickedEl.tagName.toUpperCase() === 'CANVAS');

    // Try 3D Mesh picking first when clicking a WebGL canvas
    if (isCanvasClick) {
      ensureThreeRenderHook();
      var T = getT();
      var scene = lastThreeScene || window.scene;
      var camera = lastThreeCamera || window.camera;
      if (T && T.Raycaster && T.Vector2 && scene && camera) {
        var canvasEl = clickedEl || (lastThreeRenderer && lastThreeRenderer.domElement);
        var rect = canvasEl ? canvasEl.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth || 1, height: window.innerHeight || 1 };
        if (rect.width && rect.height) {
          var ndc = new T.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
          );
          var raycaster = new T.Raycaster();
          raycaster.setFromCamera(ndc, camera);
          var hits = raycaster.intersectObjects(scene.children || [], true);
          var pickedMesh = null;
          for (var i = 0; i < hits.length; i++) {
            var obj = hits[i] && hits[i].object;
            if (!obj || !obj.isMesh || obj.visible === false) continue;
            if (obj.userData && obj.userData.__endlockInspectorOverlay) continue;
            pickedMesh = obj;
            break;
          }
          if (pickedMesh) {
            clearInspectorOutline();
            hideVisualOverlays(true);
            highlightPickedMesh(pickedMesh);
            var meshName = resolveMeshDisplayName(pickedMesh);
            try {
              window.parent.postMessage({
                __meshSelected: true,
                __elementSelected: true,
                kind: '3d',
                name: meshName,
                label: meshName
              }, '*');
            } catch (err) {}
            return;
          }
        }
      }
    }

    // Fallback/default: pick HTML element cleanly
    if (clickedEl && !isInspectorNode(clickedEl) && clickedEl !== document.documentElement) {
      clearInspectorOutline();
      activeSelectedEl = clickedEl;
      positionOverlayBox(selectedOverlayEl, clickedEl);
      var descriptor = buildElementDescriptor(clickedEl);
      var styles = extractElementStyles(clickedEl);
      try {
        window.parent.postMessage({
          __elementSelected: true,
          kind: 'html',
          selector: descriptor,
          label: descriptor,
          styles: styles
        }, '*');
      } catch (err) {}
    }
  }

  document.addEventListener('pointerdown', handleInspectPointerBlock, true);
  document.addEventListener('mousedown', handleInspectPointerBlock, true);
  document.addEventListener('mousemove', handleInspectMouseMove, true);
  document.addEventListener('click', handleInspectClick, true);
  window.addEventListener('scroll', function() {
    if (window.__ENDLOCK_INSPECT_3D__ && activeSelectedEl && selectedOverlayEl) {
      positionOverlayBox(selectedOverlayEl, activeSelectedEl);
    }
  }, true);

  // -------------------------------------------------------------------------
  // 10) Zero-Setup DataHelper (LocalDB + optional Supabase & Stripe Secrets)
  // -------------------------------------------------------------------------
  var dhSupaClient = null;
  var dhSupaUrl = '';
  var dhSupaKey = '';

  function resolveSupabaseCredentials() {
    var secrets = window.APP_SECRETS || {};
    var url = secrets.SUPABASE_URL || '';
    var key = secrets.SUPABASE_ANON_KEY || '';
    try {
      if (!url) url = localStorage.getItem('supabase_url') || localStorage.getItem('SUPABASE_URL') || '';
      if (!key) key = localStorage.getItem('supabase_anon_key') || localStorage.getItem('SUPABASE_ANON_KEY') || '';
    } catch (e) {}
    return { url: String(url || '').trim(), key: String(key || '').trim() };
  }

  function getDataHelperSupabase() {
    var creds = resolveSupabaseCredentials();
    if (!creds.url || !creds.key || !window.supabase || typeof window.supabase.createClient !== 'function') {
      return null;
    }
    if (!dhSupaClient || dhSupaUrl !== creds.url || dhSupaKey !== creds.key) {
      try {
        dhSupaClient = window.supabase.createClient(creds.url, creds.key);
        dhSupaUrl = creds.url;
        dhSupaKey = creds.key;
      } catch (e) {
        return null;
      }
    }
    return dhSupaClient;
  }

  function readLocalTable(table) {
    var storageKey = '__endlock_dh_' + String(table || 'items');
    try {
      var raw = localStorage.getItem(storageKey);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }

  function writeLocalTable(table, rows) {
    var storageKey = '__endlock_dh_' + String(table || 'items');
    try {
      localStorage.setItem(storageKey, JSON.stringify(rows));
    } catch (e) {}
    if (window.EndlockDB && typeof window.EndlockDB.set === 'function') {
      try {
        Promise.resolve(window.EndlockDB.set('dh_' + String(table || 'items'), rows)).catch(function(){});
      } catch (e) {}
    }
  }

  window.DataHelper = {
    getSupabaseClient: getDataHelperSupabase,
    isSupabaseConnected: function() {
      return Boolean(getDataHelperSupabase());
    },
    save: async function(table, item) {
      var tbl = String(table || 'items').trim() || 'items';
      var record = Object.assign({}, item || {});
      if (!record.id) {
        record.id = 'id_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      }
      if (!record.createdAt) {
        record.createdAt = new Date().toISOString();
      }
      var list = readLocalTable(tbl);
      var idx = list.findIndex(function(r) { return r && r.id === record.id; });
      if (idx >= 0) {
        list[idx] = Object.assign({}, list[idx], record);
      } else {
        list.unshift(record);
      }
      writeLocalTable(tbl, list);

      var client = getDataHelperSupabase();
      if (client) {
        try {
          var res = await client.from(tbl).upsert(record).select().single();
          if (res && !res.error && res.data) {
            return res.data;
          }
        } catch (e) {}
      }
      return record;
    },
    getAll: async function(table) {
      var tbl = String(table || 'items').trim() || 'items';
      var client = getDataHelperSupabase();
      if (client) {
        try {
          var res = await client.from(tbl).select('*');
          if (res && !res.error && Array.isArray(res.data)) {
            writeLocalTable(tbl, res.data);
            return res.data;
          }
        } catch (e) {}
      }
      var localRows = readLocalTable(tbl);
      if (window.EndlockDB && typeof window.EndlockDB.get === 'function') {
        try {
          var shared = await window.EndlockDB.get('dh_' + tbl);
          if (Array.isArray(shared) && shared.length > 0) {
            try { localStorage.setItem('__endlock_dh_' + tbl, JSON.stringify(shared)); } catch (e) {}
            return shared;
          }
        } catch (e) {}
      }
      return localRows;
    },
    remove: async function(table, id) {
      var tbl = String(table || 'items').trim() || 'items';
      var targetId = String(id || '');
      var next = readLocalTable(tbl).filter(function(r) { return !r || String(r.id) !== targetId; });
      writeLocalTable(tbl, next);

      var client = getDataHelperSupabase();
      if (client) {
        try {
          await client.from(tbl).delete().eq('id', targetId);
        } catch (e) {}
      }
      return true;
    },
    setUser: function(user) {
      try {
        if (!user) {
          localStorage.removeItem('__endlock_dh_user__');
          return null;
        }
        var cleanUser = typeof user === 'object' ? Object.assign({}, user) : { name: String(user) };
        if (!cleanUser.id) cleanUser.id = 'usr_' + Date.now();
        localStorage.setItem('__endlock_dh_user__', JSON.stringify(cleanUser));
        return cleanUser;
      } catch (e) {
        return user || null;
      }
    },
    getUser: function() {
      try {
        var raw = localStorage.getItem('__endlock_dh_user__');
        if (!raw) return null;
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    }
  };

  // -------------------------------------------------------------------------
  // 11) Zero-404 MediaHelper & Global Lucide Icon Auto-Hydration
  // -------------------------------------------------------------------------
  var MEDIA_GRADIENTS = [
    ['#4f46e5', '#06b6d4'],
    ['#7c3aed', '#ec4899'],
    ['#0f172a', '#2563eb'],
    ['#059669', '#0ea5e9'],
    ['#ea580c', '#db2777'],
    ['#312e81', '#0d9488']
  ];

  function hashKeyword(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h);
  }

  function escapeSvgText(str) {
    return String(str || '').replace(/[<>&"']/g, function(ch) {
      return ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch === '"' ? '&quot;' : '&#39;';
    });
  }

  function buildMediaFallbackSvgDataUri(keyword, width, height) {
    var w = Math.max(120, Number(width) || 800);
    var h = Math.max(80, Number(height) || 500);
    var cleanLabel = String(keyword || 'Visual Preview').trim().slice(0, 32) || 'Visual Preview';
    var pair = MEDIA_GRADIENTS[hashKeyword(cleanLabel) % MEDIA_GRADIENTS.length];
    var safeText = escapeSvgText(cleanLabel);
    var fontSize = Math.max(18, Math.min(36, Math.round(w * 0.042)));
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<defs>' +
      '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="' + pair[0] + '"/>' +
      '<stop offset="100%" stop-color="' + pair[1] + '"/>' +
      '</linearGradient>' +
      '</defs>' +
      '<rect width="' + w + '" height="' + h + '" fill="url(#g)"/>' +
      '<circle cx="' + Math.round(w * 0.82) + '" cy="' + Math.round(h * 0.22) + '" r="' + Math.round(Math.min(w, h) * 0.28) + '" fill="rgba(255,255,255,0.12)"/>' +
      '<circle cx="' + Math.round(w * 0.18) + '" cy="' + Math.round(h * 0.78) + '" r="' + Math.round(Math.min(w, h) * 0.22) + '" fill="rgba(255,255,255,0.09)"/>' +
      '<rect x="' + Math.round(w * 0.08) + '" y="' + Math.round(h * 0.72) + '" width="' + Math.round(w * 0.35) + '" height="4" rx="2" fill="rgba(255,255,255,0.35)"/>' +
      '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Inter,system-ui,sans-serif" font-weight="700" font-size="' + fontSize + '">' + safeText + '</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  window.MediaHelper = {
    svg: function(keyword, width, height) {
      return buildMediaFallbackSvgDataUri(keyword, width, height);
    },
    image: function(keyword, width, height) {
      var w = Math.max(120, Math.min(1600, Number(width) || 800));
      var h = Math.max(80, Math.min(1200, Number(height) || 500));
      var kw = String(keyword || 'modern design').trim() || 'modern design';
      return 'https://image.pollinations.ai/prompt/' + encodeURIComponent(kw + ', clean modern photography, high quality') + '?width=' + w + '&height=' + h + '&nologo=true';
    }
  };

  window.addEventListener('error', function(ev) {
    var target = ev && ev.target;
    if (!target || !target.tagName || target.tagName.toUpperCase() !== 'IMG') return;
    if (target.dataset && target.dataset.endlockFallbackApplied === '1') return;
    try {
      if (target.dataset) target.dataset.endlockFallbackApplied = '1';
      var kw = target.getAttribute('alt') || target.getAttribute('data-keyword') || 'Preview Image';
      var w = target.getAttribute('width') || target.clientWidth || 640;
      var h = target.getAttribute('height') || target.clientHeight || 400;
      target.src = buildMediaFallbackSvgDataUri(kw, w, h);
    } catch (e) {}
  }, true);

  function hydrateLucideIcons() {
    try {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hydrateLucideIcons);
  } else {
    hydrateLucideIcons();
  }
  setTimeout(hydrateLucideIcons, 350);

  // -------------------------------------------------------------------------
  // 12) Built-In window.EndlockAI.ask(prompt) Helper (via /api/chat)
  // -------------------------------------------------------------------------
  window.EndlockAI = {
    ask: async function(promptText, opts) {
      var cleanPrompt = String(promptText || '').trim();
      if (!cleanPrompt) throw new Error('Prompt cannot be empty.');
      var o = opts && typeof opts === 'object' ? opts : {};
      var msgs = [];
      if (o.system && typeof o.system === 'string') {
        msgs.push({ role: 'system', content: o.system });
      }
      msgs.push({ role: 'user', content: cleanPrompt });

      var chatUrl = ${serializedChatEndpoint};
      if (typeof window.location === 'object' && window.location.protocol === 'file:') {
        throw new Error('Built-in EndlockAI requires running over http/https with /api/chat.');
      }

      var res = await fetch(chatUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: msgs,
          max_tokens: typeof o.maxTokens === 'number' ? o.maxTokens : 1200,
          stream: false,
          purpose: 'app-helper'
        })
      });

      if (!res.ok) {
        var errTxt = '';
        try {
          var errJson = await res.json();
          errTxt = (errJson && (errJson.error || errJson.message)) || '';
        } catch (e) {}
        throw new Error(errTxt || ('EndlockAI request failed (HTTP ' + res.status + ').'));
      }

      var ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.indexOf('text/event-stream') !== -1 && res.body && res.body.getReader) {
        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var buffer = '';
        var assembled = '';
        while (true) {
          var step = await reader.read();
          if (step.done) break;
          buffer += decoder.decode(step.value, { stream: true });
          var lines = buffer.replace(/\\r/g, '').split('\\n');
          buffer = lines.pop() || '';
          for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (!line || line.indexOf(':') === 0) continue;
            if (line.indexOf('data:') === 0) {
              var payload = line.slice(5).trim();
              if (!payload || payload === '[DONE]') continue;
              try {
                var parsed = JSON.parse(payload);
                var delta = parsed && parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
                var msgC = parsed && parsed.choices && parsed.choices[0] && parsed.choices[0].message && parsed.choices[0].message.content;
                var piece = typeof delta === 'string' ? delta : typeof msgC === 'string' ? msgC : typeof parsed.text === 'string' ? parsed.text : typeof parsed.content === 'string' ? parsed.content : '';
                if (piece) assembled += piece;
              } catch (e) {}
            }
          }
        }
        return assembled.trim();
      }

      var data = await res.json();
      if (data && typeof data.content === 'string') return data.content.trim();
      if (data && data.choices && data.choices[0] && data.choices[0].message && typeof data.choices[0].message.content === 'string') {
        return data.choices[0].message.content.trim();
      }
      return '';
    }
  };

  // -------------------------------------------------------------------------
  // 13) Live Brand / Vibe Transformer (window.ColorHelper + CSS Tokens + Three.js Scene)
  // -------------------------------------------------------------------------
  var defaultPalette = {
    id: 'default',
    bg: '#0f172a',
    surface: '#1e293b',
    text: '#f8fafc',
    muted: '#94a3b8',
    accent: '#4f46e5',
    secondary: '#06b6d4',
    border: 'rgba(148, 163, 184, 0.22)',
    radius: '12px'
  };

  function isLightHex(hex) {
    if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return false;
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return ((r * 299) + (g * 587) + (b * 114)) / 1000 > 148;
  }

  function applyBrandVibeLive(vibe) {
    var styleId = '__endlock_vibe_style__';
    var existingStyle = document.getElementById(styleId);
    var scene = lastThreeScene || window.scene;
    var T = getT();

    if (!vibe) {
      if (existingStyle && existingStyle.parentNode) {
        existingStyle.parentNode.removeChild(existingStyle);
      }
      window.ColorHelper.palette = Object.assign({}, defaultPalette);
      window.ColorHelper.bg = defaultPalette.bg;
      window.ColorHelper.surface = defaultPalette.surface;
      window.ColorHelper.text = defaultPalette.text;
      window.ColorHelper.muted = defaultPalette.muted;
      window.ColorHelper.accent = defaultPalette.accent;
      window.ColorHelper.secondary = defaultPalette.secondary;
      window.ColorHelper.border = defaultPalette.border;

      if (scene && scene.userData && scene.userData.__endlockOrigVibe) {
        try {
          var orig = scene.userData.__endlockOrigVibe;
          scene.background = orig.background || null;
          scene.fog = orig.fog || null;
          if (orig.lights && Array.isArray(orig.lights)) {
            for (var li = 0; li < orig.lights.length; li++) {
              var rec = orig.lights[li];
              if (rec.light && rec.light.color && rec.colorHex !== undefined) {
                rec.light.color.setHex(rec.colorHex);
              }
            }
          }
        } catch (e) {}
      }
      try {
        window.dispatchEvent(new CustomEvent('endlock:vibechange', { detail: null }));
      } catch (e) {}
      return;
    }

    window.ColorHelper.palette = {
      id: vibe.id || 'custom',
      bg: vibe.bg,
      surface: vibe.surface,
      text: vibe.text,
      muted: vibe.muted,
      accent: vibe.accent,
      secondary: vibe.secondary,
      border: vibe.border,
      radius: vibe.radius || '12px'
    };
    window.ColorHelper.bg = vibe.bg;
    window.ColorHelper.surface = vibe.surface;
    window.ColorHelper.text = vibe.text;
    window.ColorHelper.muted = vibe.muted;
    window.ColorHelper.accent = vibe.accent;
    window.ColorHelper.secondary = vibe.secondary;
    window.ColorHelper.border = vibe.border;

    var hasCanvas = Boolean(document.querySelector('canvas'));
    var lightTheme = isLightHex(vibe.bg);
    var accentInk = isLightHex(vibe.accent) ? '#0f172a' : '#ffffff';

    var cssLines = [
      ':root {',
      '  --vibe-bg: ' + vibe.bg + ';',
      '  --vibe-surface: ' + vibe.surface + ';',
      '  --vibe-text: ' + vibe.text + ';',
      '  --vibe-muted: ' + vibe.muted + ';',
      '  --vibe-accent: ' + vibe.accent + ';',
      '  --vibe-secondary: ' + vibe.secondary + ';',
      '  --vibe-border: ' + vibe.border + ';',
      '  --vibe-radius: ' + (vibe.radius || '12px') + ';',
      '  --bg: ' + vibe.bg + ';',
      '  --bg-color: ' + vibe.bg + ';',
      '  --surface: ' + vibe.surface + ';',
      '  --card-bg: ' + vibe.surface + ';',
      '  --text: ' + vibe.text + ';',
      '  --text-color: ' + vibe.text + ';',
      '  --muted: ' + vibe.muted + ';',
      '  --accent: ' + vibe.accent + ';',
      '  --primary: ' + vibe.accent + ';',
      '  --secondary: ' + vibe.secondary + ';',
      '  --border: ' + vibe.border + ';',
      '  --radius: ' + (vibe.radius || '12px') + ';',
      '}',
      'html, body {',
      '  background-color: ' + vibe.bg + ' !important;',
      '  color: ' + vibe.text + ' !important;',
      '  transition: background-color 180ms ease, color 180ms ease;',
      '}',
      'a, [data-vibe-accent] { color: ' + vibe.accent + '; }',
      'input, select, textarea {',
      '  background-color: ' + vibe.surface + ' !important;',
      '  color: ' + vibe.text + ' !important;',
      '  border-color: ' + vibe.border + ' !important;',
      '  border-radius: ' + (vibe.radius || '12px') + ' !important;',
      '}'
    ];

    if (!hasCanvas) {
      cssLines.push(
        'header, nav, aside, footer, section, article, main, .card, [class*="bg-white"], [class*="bg-slate-"], [class*="bg-gray-"], [class*="bg-zinc-"], [class*="bg-neutral-"] {',
        '  background-color: ' + vibe.surface + ' !important;',
        '  color: ' + vibe.text + ' !important;',
        '  border-color: ' + vibe.border + ' !important;',
        '}',
        '[class*="rounded-"] {',
        '  border-radius: ' + (vibe.radius || '12px') + ' !important;',
        '}',
        '[class*="text-slate-"], [class*="text-gray-"], [class*="text-zinc-"] {',
        '  color: ' + (lightTheme ? vibe.text : vibe.text) + ' !important;',
        '}',
        'button[class*="bg-indigo-"], button[class*="bg-blue-"], button[class*="bg-violet-"], button[class*="bg-emerald-"], button[class*="bg-slate-9"], .btn-primary {',
        '  background: ' + vibe.accent + ' !important;',
        '  color: ' + accentInk + ' !important;',
        '  border-color: ' + vibe.accent + ' !important;',
        '}'
      );
    } else {
      cssLines.push(
        '.hud, .modal, .panel, [class*="backdrop-blur"] {',
        '  background-color: ' + vibe.surface + ' !important;',
        '  color: ' + vibe.text + ' !important;',
        '  border-color: ' + vibe.border + ' !important;',
        '  border-radius: ' + (vibe.radius || '12px') + ' !important;',
        '}'
      );
    }

    if (!existingStyle) {
      existingStyle = document.createElement('style');
      existingStyle.id = styleId;
      (document.head || document.documentElement).appendChild(existingStyle);
    }
    existingStyle.textContent = cssLines.join('\\n');

    if (scene && T) {
      try {
        if (!scene.userData.__endlockOrigVibe) {
          var capturedLights = [];
          if (typeof scene.traverse === 'function') {
            scene.traverse(function(obj) {
              if (obj && obj.isLight && obj.color && typeof obj.color.getHex === 'function') {
                capturedLights.push({ light: obj, colorHex: obj.color.getHex() });
              }
            });
          }
          scene.userData.__endlockOrigVibe = {
            background: scene.background ? scene.background.clone() : null,
            fog: scene.fog || null,
            lights: capturedLights
          };
        }
        if (typeof vibe.threeBg === 'number' && T.Color) {
          scene.background = new T.Color(vibe.threeBg);
        }
        if (typeof vibe.threeFog === 'number' && T.FogExp2) {
          scene.fog = new T.FogExp2(vibe.threeFog, typeof vibe.threeFogDensity === 'number' ? vibe.threeFogDensity : 0.015);
        }
        if (typeof vibe.threeLight === 'number' && typeof scene.traverse === 'function') {
          scene.traverse(function(obj) {
            if (obj && (obj.isDirectionalLight || obj.isPointLight || obj.isHemisphereLight || obj.isAmbientLight) && obj.color) {
              if (obj.isAmbientLight && typeof vibe.threeFog === 'number') {
                obj.color.setHex(vibe.threeFog).lerp(new T.Color(0xffffff), 0.45);
              } else {
                obj.color.setHex(vibe.threeLight);
              }
            }
          });
        }
      } catch (e) {}
    }

    try {
      window.dispatchEvent(new CustomEvent('endlock:vibechange', { detail: window.ColorHelper.palette }));
    } catch (e) {}
  }

  window.ColorHelper = {
    palette: Object.assign({}, defaultPalette),
    bg: defaultPalette.bg,
    surface: defaultPalette.surface,
    text: defaultPalette.text,
    muted: defaultPalette.muted,
    accent: defaultPalette.accent,
    secondary: defaultPalette.secondary,
    border: defaultPalette.border,
    get: function(role) {
      return window.ColorHelper.palette[role] || window.ColorHelper.palette.accent;
    },
    getTheme: function() {
      return Object.assign({}, window.ColorHelper.palette);
    },
    applyVibe: applyBrandVibeLive
  };

  // -------------------------------------------------------------------------
  // 14) window.UIHelper (toast, modal, chart via Chart.js, exportCSV)
  // -------------------------------------------------------------------------
  var uiToastWrap = null;
  var chartRegistry = {};
  var chartIdSeq = 0;

  function ensureToastContainer() {
    if (uiToastWrap && uiToastWrap.parentNode) return uiToastWrap;
    uiToastWrap = document.createElement('div');
    uiToastWrap.id = '__endlock_uihelper_toasts__';
    uiToastWrap.style.cssText = 'position:fixed;top:18px;right:18px;z-index:2147483640;display:flex;flex-direction:column;gap:8px;max-width:340px;pointer-events:none;font-family:Inter,system-ui,sans-serif;';
    (document.body || document.documentElement).appendChild(uiToastWrap);
    return uiToastWrap;
  }

  function ensureChartJsLoaded() {
    if (window.Chart) return Promise.resolve(window.Chart);
    return new Promise(function(resolve, reject) {
      var existing = document.querySelector('script[src*="chart.js"]');
      if (existing) {
        var tries = 0;
        var poll = setInterval(function() {
          tries++;
          if (window.Chart) { clearInterval(poll); resolve(window.Chart); }
          else if (tries > 60) { clearInterval(poll); reject(new Error('Chart.js failed to initialize.')); }
        }, 100);
        return;
      }
      var s = document.createElement('script');
      s.src = '${CHARTJS_CDN_URL}';
      s.onload = function() {
        if (window.Chart) resolve(window.Chart);
        else reject(new Error('Chart.js loaded without global Chart.'));
      };
      s.onerror = function() { reject(new Error('Could not load Chart.js.')); };
      document.head.appendChild(s);
    });
  }

  function escapeCsvCell(val) {
    var str = val === null || val === undefined ? '' : String(val);
    if (str.indexOf(',') !== -1 || str.indexOf('"') !== -1 || str.indexOf('\\n') !== -1 || str.indexOf('\\r') !== -1) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  window.UIHelper = {
    toast: function(msg, type, durationMs) {
      var wrap = ensureToastContainer();
      var kind = String(type || 'info').toLowerCase();
      var palette = kind === 'success'
        ? { bg: 'rgba(6, 78, 59, 0.94)', border: 'rgba(52, 211, 153, 0.45)', dot: '#34d399' }
        : kind === 'error'
        ? { bg: 'rgba(127, 29, 29, 0.94)', border: 'rgba(248, 113, 113, 0.45)', dot: '#f87171' }
        : kind === 'warning'
        ? { bg: 'rgba(120, 53, 15, 0.94)', border: 'rgba(251, 191, 36, 0.45)', dot: '#fbbf24' }
        : { bg: 'rgba(15, 23, 42, 0.94)', border: 'rgba(129, 140, 248, 0.42)', dot: '#818cf8' };

      var el = document.createElement('div');
      el.style.cssText = 'pointer-events:auto;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:' + palette.bg + ';border:1px solid ' + palette.border + ';color:#f8fafc;font-size:12.5px;font-weight:600;line-height:1.35;box-shadow:0 14px 32px rgba(2,6,23,0.35);backdrop-filter:blur(10px);transform:translateY(-8px);opacity:0;transition:transform 180ms ease,opacity 180ms ease;';
      var dot = document.createElement('span');
      dot.style.cssText = 'width:8px;height:8px;border-radius:9999px;flex-shrink:0;background:' + palette.dot + ';';
      var text = document.createElement('span');
      text.textContent = String(msg || '');
      el.appendChild(dot);
      el.appendChild(text);
      wrap.appendChild(el);
      origRAF(function() {
        el.style.transform = 'translateY(0)';
        el.style.opacity = '1';
      });
      var dur = typeof durationMs === 'number' ? durationMs : 3000;
      setTimeout(function() {
        el.style.transform = 'translateY(-6px)';
        el.style.opacity = '0';
        setTimeout(function() {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, 200);
      }, dur);
      return el;
    },

    modal: function(opts) {
      opts = opts || {};
      var existing = document.getElementById('__endlock_uihelper_modal__');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

      var overlay = document.createElement('div');
      overlay.id = '__endlock_uihelper_modal__';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483635;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(2,6,23,0.68);backdrop-filter:blur(6px);font-family:Inter,system-ui,sans-serif;';

      var card = document.createElement('div');
      card.style.cssText = 'width:100%;max-width:440px;border-radius:20px;background:#0f172a;border:1px solid rgba(255,255,255,0.12);color:#f8fafc;padding:24px;box-shadow:0 24px 64px rgba(0,0,0,0.55);';

      var header = document.createElement('div');
      header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;';
      var titleEl = document.createElement('h3');
      titleEl.textContent = String(opts.title || 'Dialog');
      titleEl.style.cssText = 'margin:0;font-size:17px;font-weight:700;letter-spacing:-0.01em;color:#f8fafc;';
      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = '×';
      closeBtn.setAttribute('aria-label', 'Close');
      closeBtn.style.cssText = 'width:28px;height:28px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.05);color:#cbd5e1;font-size:18px;line-height:1;cursor:pointer;';
      header.appendChild(titleEl);
      header.appendChild(closeBtn);
      card.appendChild(header);

      var body = document.createElement('div');
      body.style.cssText = 'font-size:13.5px;line-height:1.55;color:#cbd5e1;margin-bottom:20px;';
      if (opts.content instanceof Node) {
        body.appendChild(opts.content);
      } else if (typeof opts.content === 'string') {
        if (/<[a-z][\\s\\S]*>/i.test(opts.content)) {
          body.innerHTML = opts.content;
        } else {
          body.textContent = opts.content;
        }
      }
      card.appendChild(body);

      var footer = document.createElement('div');
      footer.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:10px;';

      function closeModal() {
        document.removeEventListener('keydown', onEsc);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }
      function onEsc(e) {
        if (e.key === 'Escape') closeModal();
      }

      if (opts.showCancel !== false) {
        var cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = opts.cancelText || 'Cancel';
        cancelBtn.style.cssText = 'padding:9px 16px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.06);color:#e2e8f0;font-size:12.5px;font-weight:600;cursor:pointer;';
        cancelBtn.onclick = function() {
          if (typeof opts.onCancel === 'function') opts.onCancel();
          closeModal();
        };
        footer.appendChild(cancelBtn);
      }

      var confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.textContent = opts.confirmText || (typeof opts.onConfirm === 'function' ? 'Confirm' : 'Done');
      confirmBtn.style.cssText = 'padding:9px 18px;border-radius:10px;border:0;background:linear-gradient(135deg,#6366f1,#4f46e5);color:#ffffff;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 6px 18px rgba(79,70,229,0.35);';
      confirmBtn.onclick = function() {
        if (typeof opts.onConfirm === 'function') {
          try {
            var res = opts.onConfirm(body, closeModal);
            if (res && typeof res.then === 'function') {
              confirmBtn.disabled = true;
              res.then(function(keepOpen) {
                confirmBtn.disabled = false;
                if (keepOpen !== false) closeModal();
              }).catch(function() {
                confirmBtn.disabled = false;
              });
              return;
            }
            if (res === false) return;
          } catch (e) {
            return;
          }
        }
        closeModal();
      };
      footer.appendChild(confirmBtn);
      card.appendChild(footer);

      overlay.appendChild(card);
      closeBtn.onclick = closeModal;
      overlay.addEventListener('click', function(e) {
        if (e.target === overlay) closeModal();
      });
      document.addEventListener('keydown', onEsc);
      (document.body || document.documentElement).appendChild(overlay);
      return { close: closeModal, el: overlay, body: body };
    },

    chart: function(canvasIdOrEl, cfg) {
      cfg = cfg || {};
      var canvas = typeof canvasIdOrEl === 'string' ? document.getElementById(canvasIdOrEl) : canvasIdOrEl;
      if (!canvas || typeof canvas.getContext !== 'function') return null;

      var regKey = canvas.id || canvas.getAttribute('data-endlock-chart-id');
      if (!regKey) {
        regKey = 'chart_' + (++chartIdSeq);
        canvas.setAttribute('data-endlock-chart-id', regKey);
      }
      if (chartRegistry[regKey] && typeof chartRegistry[regKey].destroy === 'function') {
        try { chartRegistry[regKey].destroy(); } catch (e) {}
        delete chartRegistry[regKey];
      }

      var palette = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
      var chartType = cfg.type || 'line';
      var chartLabels = cfg.labels || (cfg.data && cfg.data.labels) || [];
      var chartDatasets = [];

      if (cfg.data && Array.isArray(cfg.data.datasets)) {
        chartDatasets = cfg.data.datasets;
      } else if (Array.isArray(cfg.datasets)) {
        chartDatasets = cfg.datasets;
      } else {
        var seriesData = Array.isArray(cfg.data) ? cfg.data : [];
        var accent = cfg.color || palette[0];
        var isMultiColor = chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea';
        chartDatasets = [{
          label: cfg.label || 'Value',
          data: seriesData,
          backgroundColor: isMultiColor
            ? seriesData.map(function(_, idx) { return palette[idx % palette.length]; })
            : chartType === 'bar'
            ? accent
            : 'rgba(99, 102, 241, 0.16)',
          borderColor: isMultiColor ? 'rgba(15, 23, 42, 0.6)' : accent,
          borderWidth: 2,
          tension: 0.35,
          fill: chartType === 'line'
        }];
      }

      var isDark = document.documentElement.classList.contains('dark') ||
        (window.getComputedStyle && isLightHex(rgbToHexColor(window.getComputedStyle(document.body || document.documentElement).backgroundColor, '#0f172a')) === false);
      var tickColor = isDark ? '#94a3b8' : '#64748b';
      var gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
      var isPieLike = chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea';

      var mergedOptions = Object.assign({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: tickColor, font: { family: 'Inter, system-ui, sans-serif', size: 11 } }
          }
        },
        scales: isPieLike ? undefined : {
          x: {
            ticks: { color: tickColor },
            grid: { color: gridColor }
          },
          y: {
            ticks: { color: tickColor },
            grid: { color: gridColor }
          }
        }
      }, cfg.options || {});

      var chartConfig = {
        type: chartType,
        data: { labels: chartLabels, datasets: chartDatasets },
        options: mergedOptions
      };

      if (window.Chart) {
        try {
          var inst = new window.Chart(canvas.getContext('2d'), chartConfig);
          chartRegistry[regKey] = inst;
          return inst;
        } catch (e) {
          return null;
        }
      }

      ensureChartJsLoaded().then(function(ChartCtor) {
        try {
          if (chartRegistry[regKey] && typeof chartRegistry[regKey].destroy === 'function') {
            chartRegistry[regKey].destroy();
          }
          chartRegistry[regKey] = new ChartCtor(canvas.getContext('2d'), chartConfig);
        } catch (e) {}
      }).catch(function() {});
      return null;
    },

    exportCSV: function(filename, rows) {
      var list = Array.isArray(rows) ? rows : [];
      var safeName = String(filename || 'export.csv').trim() || 'export.csv';
      if (!/\\.csv$/i.test(safeName)) safeName += '.csv';
      var lines = [];

      if (list.length > 0 && Array.isArray(list[0])) {
        for (var i = 0; i < list.length; i++) {
          lines.push(list[i].map(escapeCsvCell).join(','));
        }
      } else if (list.length > 0 && typeof list[0] === 'object' && list[0] !== null) {
        var headers = [];
        var seen = {};
        for (var r = 0; r < list.length; r++) {
          var rowObj = list[r];
          if (rowObj && typeof rowObj === 'object') {
            var keys = Object.keys(rowObj);
            for (var k = 0; k < keys.length; k++) {
              if (!seen[keys[k]]) {
                seen[keys[k]] = true;
                headers.push(keys[k]);
              }
            }
          }
        }
        lines.push(headers.map(escapeCsvCell).join(','));
        for (var j = 0; j < list.length; j++) {
          var item = list[j] || {};
          lines.push(headers.map(function(h) { return escapeCsvCell(item[h]); }).join(','));
        }
      } else {
        lines.push('No data');
      }

      var csvContent = '\\uFEFF' + lines.join('\\n');
      var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = safeName;
      a.style.display = 'none';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      setTimeout(function() {
        if (a.parentNode) a.parentNode.removeChild(a);
        try { URL.revokeObjectURL(url); } catch (e) {}
      }, 250);
      return true;
    }
  };

  // -------------------------------------------------------------------------
  // 15) window.AppHelper (Hash Client Router & Auth Modal persisted via DataHelper)
  // -------------------------------------------------------------------------
  var activeRouterCleanup = null;

  function normalizeRoutePath(rawHashOrPath) {
    var clean = String(rawHashOrPath || '').replace(/^#/, '').trim();
    var qIdx = clean.indexOf('?');
    var pathPart = qIdx >= 0 ? clean.slice(0, qIdx) : clean;
    if (!pathPart) return '/';
    if (pathPart.charAt(0) !== '/') pathPart = '/' + pathPart;
    if (pathPart.length > 1 && pathPart.charAt(pathPart.length - 1) === '/') {
      pathPart = pathPart.slice(0, -1);
    }
    return pathPart;
  }

  function parseRouteQuery(rawHashOrPath) {
    var str = String(rawHashOrPath || '');
    var qIdx = str.indexOf('?');
    var out = {};
    if (qIdx < 0) return out;
    var pairs = str.slice(qIdx + 1).split('&');
    for (var i = 0; i < pairs.length; i++) {
      var eq = pairs[i].indexOf('=');
      if (eq > 0) {
        out[decodeURIComponent(pairs[i].slice(0, eq))] = decodeURIComponent(pairs[i].slice(eq + 1));
      }
    }
    return out;
  }

  window.AppHelper = {
    getRoute: function() {
      return normalizeRoutePath(window.location.hash || '/');
    },

    navigate: function(path) {
      var target = normalizeRoutePath(path);
      var raw = String(path || '');
      var qIdx = raw.indexOf('?');
      var nextHash = '#' + target + (qIdx >= 0 ? raw.slice(qIdx) : '');
      if (window.location.hash === nextHash) {
        try { window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) {}
      } else {
        window.location.hash = nextHash;
      }
      return target;
    },

    router: function(routesMap, opts) {
      if (typeof activeRouterCleanup === 'function') {
        activeRouterCleanup();
      }
      routesMap = routesMap || {};
      opts = opts || {};

      function updateNavLinkStates(currentPath) {
        var links = document.querySelectorAll('[data-route], a[href^="#/"]');
        for (var i = 0; i < links.length; i++) {
          var link = links[i];
          var rawTarget = link.getAttribute('data-route') || link.getAttribute('href') || '';
          var normalized = normalizeRoutePath(rawTarget);
          var isMatch = normalized === currentPath;
          link.setAttribute('data-active', isMatch ? 'true' : 'false');
          if (isMatch) {
            link.setAttribute('aria-current', 'page');
          } else {
            link.removeAttribute('aria-current');
          }
        }
      }

      function renderRoute() {
        var rawHash = window.location.hash || '#/';
        var path = normalizeRoutePath(rawHash);
        var query = parseRouteQuery(rawHash);
        var handler = routesMap[path] || routesMap[path.slice(1)] || routesMap['*'] || routesMap['/'];
        updateNavLinkStates(path);
        if (typeof handler === 'function') {
          var result = handler({ path: path, query: query, navigate: window.AppHelper.navigate });
          var mountEl = opts.container
            ? (typeof opts.container === 'string' ? document.querySelector(opts.container) : opts.container)
            : document.querySelector('[data-router-outlet], #app-view, #router-view');
          if (mountEl) {
            if (typeof result === 'string') {
              mountEl.innerHTML = result;
              hydrateLucideIcons();
            } else if (result instanceof Node) {
              mountEl.innerHTML = '';
              mountEl.appendChild(result);
              hydrateLucideIcons();
            }
          }
        }
      }

      function onDocClick(e) {
        var el = e.target && e.target.closest ? e.target.closest('[data-route]') : null;
        if (!el) return;
        e.preventDefault();
        window.AppHelper.navigate(el.getAttribute('data-route') || '/');
      }

      window.addEventListener('hashchange', renderRoute);
      document.addEventListener('click', onDocClick);

      if (!window.location.hash) {
        try {
          window.history.replaceState(null, '', '#/');
        } catch (e) {
          window.location.hash = '#/';
        }
      }
      renderRoute();

      var cleanup = function() {
        window.removeEventListener('hashchange', renderRoute);
        document.removeEventListener('click', onDocClick);
      };
      activeRouterCleanup = cleanup;

      return {
        navigate: window.AppHelper.navigate,
        back: function() { window.history.back(); },
        forward: function() { window.history.forward(); },
        getRoute: window.AppHelper.getRoute,
        refresh: renderRoute,
        destroy: cleanup
      };
    },

    getUser: function() {
      return window.DataHelper && typeof window.DataHelper.getUser === 'function'
        ? window.DataHelper.getUser()
        : null;
    },

    logout: function(onLogout) {
      if (window.DataHelper && typeof window.DataHelper.setUser === 'function') {
        window.DataHelper.setUser(null);
      }
      window.UIHelper.toast('Signed out successfully', 'info');
      if (typeof onLogout === 'function') onLogout();
    },

    authModal: function(onLoginOrOpts, maybeOpts) {
      var opts = typeof onLoginOrOpts === 'object' && onLoginOrOpts !== null
        ? onLoginOrOpts
        : Object.assign({}, maybeOpts || {}, { onLogin: typeof onLoginOrOpts === 'function' ? onLoginOrOpts : (maybeOpts && maybeOpts.onLogin) });

      var existing = document.getElementById('__endlock_apphelper_auth__');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

      var mode = opts.mode === 'signup' ? 'signup' : 'signin';

      var overlay = document.createElement('div');
      overlay.id = '__endlock_apphelper_auth__';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483636;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(2,6,23,0.72);backdrop-filter:blur(8px);font-family:Inter,system-ui,sans-serif;';

      var card = document.createElement('div');
      card.style.cssText = 'width:100%;max-width:400px;border-radius:22px;background:#0f172a;border:1px solid rgba(255,255,255,0.12);color:#f8fafc;padding:26px;box-shadow:0 25px 70px rgba(0,0,0,0.55);';

      var topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px;';
      var headText = document.createElement('div');
      var titleEl = document.createElement('h3');
      titleEl.textContent = opts.title || 'Welcome Back';
      titleEl.style.cssText = 'margin:0;font-size:19px;font-weight:800;letter-spacing:-0.02em;color:#f8fafc;';
      var subEl = document.createElement('p');
      subEl.textContent = opts.subtitle || 'Sign in or create an account to save your workspace.';
      subEl.style.cssText = 'margin:4px 0 0;font-size:12.5px;color:#94a3b8;';
      headText.appendChild(titleEl);
      headText.appendChild(subEl);

      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = '×';
      closeBtn.style.cssText = 'width:28px;height:28px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.05);color:#cbd5e1;font-size:18px;cursor:pointer;flex-shrink:0;';
      topRow.appendChild(headText);
      topRow.appendChild(closeBtn);
      card.appendChild(topRow);

      var tabsWrap = document.createElement('div');
      tabsWrap.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border-radius:12px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);margin-bottom:16px;';
      var signInTab = document.createElement('button');
      signInTab.type = 'button';
      signInTab.textContent = 'Sign In';
      var signUpTab = document.createElement('button');
      signUpTab.type = 'button';
      signUpTab.textContent = 'Sign Up';
      tabsWrap.appendChild(signInTab);
      tabsWrap.appendChild(signUpTab);
      card.appendChild(tabsWrap);

      var form = document.createElement('form');
      form.style.cssText = 'display:flex;flex-direction:column;gap:12px;';

      var nameWrap = document.createElement('div');
      var nameLbl = document.createElement('label');
      nameLbl.textContent = 'Full Name';
      nameLbl.style.cssText = 'display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#cbd5e1;';
      var nameInp = document.createElement('input');
      nameInp.type = 'text';
      nameInp.placeholder = 'Alex Morgan';
      nameInp.style.cssText = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:13px;outline:none;';
      nameWrap.appendChild(nameLbl);
      nameWrap.appendChild(nameInp);

      var emailWrap = document.createElement('div');
      var emailLbl = document.createElement('label');
      emailLbl.textContent = 'Email Address';
      emailLbl.style.cssText = 'display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#cbd5e1;';
      var emailInp = document.createElement('input');
      emailInp.type = 'email';
      emailInp.required = true;
      emailInp.placeholder = 'alex@company.com';
      emailInp.style.cssText = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:13px;outline:none;';
      emailWrap.appendChild(emailLbl);
      emailWrap.appendChild(emailInp);

      var passWrap = document.createElement('div');
      var passLbl = document.createElement('label');
      passLbl.textContent = 'Password';
      passLbl.style.cssText = 'display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#cbd5e1;';
      var passInp = document.createElement('input');
      passInp.type = 'password';
      passInp.required = true;
      passInp.placeholder = '••••••••';
      passInp.style.cssText = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:13px;outline:none;';
      passWrap.appendChild(passLbl);
      passWrap.appendChild(passInp);

      var errEl = document.createElement('div');
      errEl.style.cssText = 'display:none;font-size:12px;font-weight:600;color:#fca5a5;background:rgba(127,29,29,0.4);border:1px solid rgba(248,113,113,0.35);padding:8px 10px;border-radius:8px;';

      var submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.style.cssText = 'margin-top:4px;width:100%;padding:11px 16px;border-radius:12px;border:0;background:linear-gradient(135deg,#6366f1,#4f46e5);color:#ffffff;font-size:13.5px;font-weight:700;cursor:pointer;box-shadow:0 8px 22px rgba(79,70,229,0.35);';

      form.appendChild(nameWrap);
      form.appendChild(emailWrap);
      form.appendChild(passWrap);
      form.appendChild(errEl);
      form.appendChild(submitBtn);
      card.appendChild(form);

      function syncModeUI() {
        var isUp = mode === 'signup';
        signInTab.style.cssText = 'padding:8px;border-radius:9px;border:0;font-size:12.5px;font-weight:700;cursor:pointer;' + (!isUp ? 'background:#4f46e5;color:#ffffff;' : 'background:transparent;color:#94a3b8;');
        signUpTab.style.cssText = 'padding:8px;border-radius:9px;border:0;font-size:12.5px;font-weight:700;cursor:pointer;' + (isUp ? 'background:#4f46e5;color:#ffffff;' : 'background:transparent;color:#94a3b8;');
        nameWrap.style.display = isUp ? 'block' : 'none';
        titleEl.textContent = opts.title || (isUp ? 'Create Account' : 'Welcome Back');
        submitBtn.textContent = isUp ? 'Create Account' : 'Sign In';
        errEl.style.display = 'none';
      }

      signInTab.onclick = function() { mode = 'signin'; syncModeUI(); };
      signUpTab.onclick = function() { mode = 'signup'; syncModeUI(); };
      syncModeUI();

      function closeAuthModal() {
        document.removeEventListener('keydown', onEscAuth);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }
      function onEscAuth(e) {
        if (e.key === 'Escape') closeAuthModal();
      }

      form.onsubmit = function(e) {
        e.preventDefault();
        var emailVal = String(emailInp.value || '').trim().toLowerCase();
        var passVal = String(passInp.value || '').trim();
        var nameVal = String(nameInp.value || '').trim();
        if (!emailVal || emailVal.indexOf('@') === -1) {
          errEl.textContent = 'Please enter a valid email address.';
          errEl.style.display = 'block';
          return;
        }
        if (passVal.length < 4) {
          errEl.textContent = 'Password must be at least 4 characters.';
          errEl.style.display = 'block';
          return;
        }
        var fallbackName = emailVal.split('@')[0].replace(/[._-]+/g, ' ').replace(/\\b\\w/g, function(c) { return c.toUpperCase(); });
        var userObj = {
          id: 'usr_' + Date.now(),
          name: (mode === 'signup' && nameVal) ? nameVal : fallbackName,
          email: emailVal,
          role: 'Member',
          signedInAt: new Date().toISOString()
        };
        if (window.DataHelper && typeof window.DataHelper.setUser === 'function') {
          userObj = window.DataHelper.setUser(userObj) || userObj;
        }
        window.UIHelper.toast('Welcome, ' + userObj.name + '!', 'success');
        closeAuthModal();
        if (typeof opts.onLogin === 'function') {
          opts.onLogin(userObj);
        }
      };

      closeBtn.onclick = closeAuthModal;
      overlay.addEventListener('click', function(e) {
        if (e.target === overlay) closeAuthModal();
      });
      document.addEventListener('keydown', onEscAuth);
      overlay.appendChild(card);
      (document.body || document.documentElement).appendChild(overlay);
      setTimeout(function() {
        if (mode === 'signup') nameInp.focus();
        else emailInp.focus();
      }, 20);
      return { close: closeAuthModal };
    }
  };

  // -------------------------------------------------------------------------
  // 12) window.StoryHelper (Bottom RPG / Visual Novel Dialogue + Branching Choices)
  // -------------------------------------------------------------------------
  var storyTypingTimer = 0;
  var storyBoxEl = null;

  function closeStoryDialogue() {
    if (storyTypingTimer) {
      clearInterval(storyTypingTimer);
      storyTypingTimer = 0;
    }
    if (storyBoxEl && storyBoxEl.parentNode) {
      storyBoxEl.parentNode.removeChild(storyBoxEl);
    }
    storyBoxEl = null;
  }

  window.StoryHelper = {
    close: closeStoryDialogue,
    hide: closeStoryDialogue,
    say: function(optsOrSpeaker, maybeText, maybeChoices, maybeOnChoice) {
      var opts = (optsOrSpeaker && typeof optsOrSpeaker === 'object')
        ? optsOrSpeaker
        : {
            speaker: optsOrSpeaker,
            text: maybeText,
            choices: maybeChoices,
            onChoice: maybeOnChoice
          };
      closeStoryDialogue();

      var speakerText = String(opts.speaker || 'Narrator');
      var fullText = String(opts.text || '');
      var choices = Array.isArray(opts.choices) ? opts.choices : [];
      var speedMs = typeof opts.speed === 'number' ? Math.max(8, opts.speed) : 22;

      var wrap = document.createElement('div');
      wrap.id = '__endlock_story_dialogue__';
      wrap.setAttribute('role', 'dialog');
      wrap.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);width:min(700px,calc(100vw - 28px));z-index:9990;background:rgba(15,23,42,0.92);border:1px solid rgba(56,189,248,0.42);border-radius:18px;padding:16px 20px;color:#f8fafc;font-family:Inter,Cairo,system-ui,sans-serif;box-shadow:0 20px 50px rgba(2,6,23,0.68);backdrop-filter:blur(12px);user-select:none;';

      var topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;';

      var speakerBadge = document.createElement('span');
      speakerBadge.textContent = speakerText;
      speakerBadge.style.cssText = 'display:inline-flex;align-items:center;padding:4px 12px;border-radius:9999px;background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#ffffff;font-size:11.5px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;box-shadow:0 4px 12px rgba(79,70,229,0.35);';

      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.innerHTML = '&times;';
      closeBtn.setAttribute('aria-label', 'Close dialogue');
      closeBtn.style.cssText = 'border:0;background:rgba(255,255,255,0.08);color:#cbd5e1;width:26px;height:26px;border-radius:9999px;font-size:16px;line-height:1;cursor:pointer;';
      closeBtn.onclick = function(ev) {
        ev.stopPropagation();
        closeStoryDialogue();
      };

      topRow.appendChild(speakerBadge);
      topRow.appendChild(closeBtn);
      wrap.appendChild(topRow);

      var textEl = document.createElement('p');
      textEl.style.cssText = 'margin:0;font-size:15px;line-height:1.58;color:#e2e8f0;min-height:46px;white-space:pre-wrap;cursor:pointer;';
      wrap.appendChild(textEl);

      var choicesRow = document.createElement('div');
      choicesRow.style.cssText = 'display:none;flex-wrap:wrap;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.12);';
      wrap.appendChild(choicesRow);

      var revealed = false;
      function finishReveal() {
        if (revealed) return;
        revealed = true;
        if (storyTypingTimer) {
          clearInterval(storyTypingTimer);
          storyTypingTimer = 0;
        }
        textEl.textContent = fullText;
        choicesRow.style.display = 'flex';
      }

      if (choices.length > 0) {
        for (var i = 0; i < choices.length; i++) {
          (function(rawChoice, idx) {
            var label = (rawChoice && typeof rawChoice === 'object')
              ? String(rawChoice.label || rawChoice.text || rawChoice.value || ('Choice ' + (idx + 1)))
              : String(rawChoice);
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = label;
            btn.style.cssText = 'padding:8px 14px;border-radius:10px;border:1px solid rgba(56,189,248,0.45);background:rgba(30,41,59,0.9);color:#f8fafc;font-size:12.5px;font-weight:700;cursor:pointer;transition:transform 120ms ease,background-color 120ms ease;';
            btn.onmouseenter = function() { btn.style.background = 'rgba(79,70,229,0.75)'; };
            btn.onmouseleave = function() { btn.style.background = 'rgba(30,41,59,0.9)'; };
            btn.onclick = function(ev) {
              ev.stopPropagation();
              var val = (rawChoice && typeof rawChoice === 'object' && 'value' in rawChoice) ? rawChoice.value : rawChoice;
              closeStoryDialogue();
              if (typeof opts.onChoice === 'function') {
                opts.onChoice(val, idx, rawChoice);
              }
            };
            choicesRow.appendChild(btn);
          })(choices[i], i);
        }
      } else {
        var contBtn = document.createElement('button');
        contBtn.type = 'button';
        contBtn.textContent = opts.continueText || 'Continue →';
        contBtn.style.cssText = 'margin-left:auto;padding:7px 15px;border-radius:10px;border:0;background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#ffffff;font-size:12.5px;font-weight:700;cursor:pointer;';
        contBtn.onclick = function(ev) {
          ev.stopPropagation();
          closeStoryDialogue();
          if (typeof opts.onChoice === 'function') {
            opts.onChoice(null, 0);
          } else if (typeof opts.onComplete === 'function') {
            opts.onComplete();
          }
        };
        choicesRow.appendChild(contBtn);
      }

      wrap.onclick = function() {
        if (!revealed) {
          finishReveal();
        }
      };

      (document.body || document.documentElement).appendChild(wrap);
      storyBoxEl = wrap;

      var charIndex = 0;
      if (!fullText) {
        finishReveal();
      } else {
        storyTypingTimer = setInterval(function() {
          charIndex++;
          textEl.textContent = fullText.slice(0, charIndex);
          if (charIndex % 4 === 1 && fullText.charAt(charIndex - 1).trim()) {
            try {
              if (window.SoundHelper && typeof window.SoundHelper.play === 'function') {
                window.SoundHelper.play('coin', { volume: 0.03 });
              }
            } catch (e) {}
          }
          if (charIndex >= fullText.length) {
            finishReveal();
          }
        }, speedMs);
      }

      return {
        close: closeStoryDialogue,
        skip: finishReveal
      };
    }
  };

  // -------------------------------------------------------------------------
  // 12b) window.GameMaster (Live AI Game Master / Chaos Director)
  // -------------------------------------------------------------------------
  window.GameMaster = (function() {
    var gmTimer = 0;
    var gmBannerTimer = 0;
    var gmToggleEl = null;
    var gmBannerEl = null;
    var gmEnabled = false;
    var gmInFlight = false;
    var gmEventCount = 0;
    var gmLastFallbackIdx = -1;
    var gmOpts = {};
    var gmManualStats = {};
    var gmRestoreTimers = [];
    var gmSavedConfig = {};

    var FALLBACK_TWISTS = [
      { type: 'LOW_GRAVITY', title: 'Low Gravity Anomaly', message: 'Gravity weakens — soar higher on every leap!', durationSec: 8 },
      { type: 'SPEED_SURGE', title: 'Hyper Speed Surge', message: 'Adrenaline overdrive! Movement speed boosted.', durationSec: 7 },
      { type: 'SHIELD_DROP', title: 'Aegis Shield Drop', message: 'Emergency energy barrier online — press the advantage!', durationSec: 8 },
      { type: 'BOSS_TAUNT', title: 'Rival Broadcast', message: '"Impressive reflex. Let us see how you handle the next wave."', durationSec: 6 },
      { type: 'TRIVIA_TWIST', title: 'Director Challenge', message: 'Bonus pulse: keep moving without stopping for 5 seconds!', durationSec: 7 },
      { type: 'NPC_WHISPER', title: 'Scout Transmission', message: '"Stay sharp near the edges — momentum wins close rounds."', durationSec: 6 }
    ];

    var ACCENT_BY_TYPE = {
      LOW_GRAVITY: '#38bdf8',
      SPEED_SURGE: '#f59e0b',
      SHIELD_DROP: '#10b981',
      BOSS_TAUNT: '#f43f5e',
      TRIVIA_TWIST: '#a855f7',
      NPC_WHISPER: '#6366f1'
    };

    function clearConfigRestores() {
      for (var i = 0; i < gmRestoreTimers.length; i++) {
        clearTimeout(gmRestoreTimers[i]);
      }
      gmRestoreTimers = [];
      if (window.GAME_CONFIG && typeof window.GAME_CONFIG === 'object') {
        var keys = Object.keys(gmSavedConfig);
        for (var j = 0; j < keys.length; j++) {
          window.GAME_CONFIG[keys[j]] = gmSavedConfig[keys[j]];
        }
      }
      gmSavedConfig = {};
    }

    function applyConfigMod(key, multiplier, durationSec) {
      if (gmOpts.autoApplyConfig === false) return;
      var cfg = window.GAME_CONFIG;
      if (!cfg || typeof cfg !== 'object' || typeof cfg[key] !== 'number' || !isFinite(cfg[key])) return;
      if (!(key in gmSavedConfig)) {
        gmSavedConfig[key] = cfg[key];
      }
      var base = gmSavedConfig[key];
      cfg[key] = Number((base * multiplier).toFixed(3));
      var tid = setTimeout(function() {
        if (window.GAME_CONFIG && key in gmSavedConfig) {
          window.GAME_CONFIG[key] = gmSavedConfig[key];
          delete gmSavedConfig[key];
        }
      }, Math.max(3, Math.min(14, durationSec || 8)) * 1000);
      gmRestoreTimers.push(tid);
    }

    function updateToggleAppearance() {
      if (!gmToggleEl) return;
      var hasMiniMap = Boolean(document.getElementById('__endlock_minimap_wrap__'));
      gmToggleEl.style.right = hasMiniMap ? '152px' : '14px';
      gmToggleEl.textContent = gmEnabled ? '🎭 AI Director: ON' : '🎭 AI Director: OFF';
      gmToggleEl.setAttribute('aria-pressed', gmEnabled ? 'true' : 'false');
      gmToggleEl.style.background = gmEnabled ? 'rgba(30,27,75,0.92)' : 'rgba(15,23,42,0.82)';
      gmToggleEl.style.borderColor = gmEnabled ? 'rgba(129,140,248,0.65)' : 'rgba(148,163,184,0.28)';
      gmToggleEl.style.color = gmEnabled ? '#e0e7ff' : '#cbd5e1';
    }

    function ensureTogglePill() {
      if (gmOpts.showToggle === false) return;
      if (gmToggleEl && gmToggleEl.parentNode) {
        updateToggleAppearance();
        return;
      }
      var old = document.getElementById('__endlock_gm_toggle__');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var btn = document.createElement('button');
      btn.id = '__endlock_gm_toggle__';
      btn.type = 'button';
      btn.setAttribute('data-endlock-ui', 'gamemaster');
      btn.style.cssText = 'position:fixed;top:14px;right:14px;z-index:9945;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:9999px;border:1px solid rgba(129,140,248,0.65);font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;font-size:11.5px;font-weight:700;letter-spacing:0.01em;cursor:pointer;box-shadow:0 8px 24px rgba(2,6,23,0.42);transition:background-color 160ms ease,border-color 160ms ease,transform 120ms ease;pointer-events:auto;user-select:none;';
      btn.addEventListener('click', function(ev) {
        ev.stopPropagation();
        setEnabled(!gmEnabled);
      });
      (document.body || document.documentElement).appendChild(btn);
      gmToggleEl = btn;
      updateToggleAppearance();
    }

    function showBanner(twist) {
      if (!twist) return;
      if (gmBannerTimer) {
        clearTimeout(gmBannerTimer);
        gmBannerTimer = 0;
      }
      if (gmBannerEl && gmBannerEl.parentNode) {
        gmBannerEl.parentNode.removeChild(gmBannerEl);
      }
      var accent = ACCENT_BY_TYPE[twist.type] || '#6366f1';
      var banner = document.createElement('div');
      banner.id = '__endlock_gm_banner__';
      banner.setAttribute('data-endlock-ui', 'gamemaster');
      banner.setAttribute('role', 'status');
      banner.style.cssText = 'position:fixed;top:62px;left:50%;transform:translate(-50%,-10px);opacity:0;z-index:9946;width:min(420px,calc(100vw - 28px));border-radius:14px;background:rgba(9,13,26,0.95);border:1px solid ' + accent + ';box-shadow:0 18px 42px rgba(2,6,23,0.65);overflow:hidden;pointer-events:none;font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;transition:opacity 240ms ease,transform 240ms ease;';

      var inner = document.createElement('div');
      inner.style.cssText = 'padding:11px 16px 10px;';

      var kicker = document.createElement('div');
      kicker.textContent = '🎭 AI DIRECTOR · ' + String(twist.type || 'EVENT').replace(/_/g, ' ');
      kicker.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:0.08em;color:' + accent + ';margin-bottom:2px;';

      var titleEl = document.createElement('div');
      titleEl.textContent = String(twist.title || 'Dynamic Twist');
      titleEl.style.cssText = 'font-size:15px;font-weight:800;color:#f8fafc;line-height:1.25;';

      var msgEl = document.createElement('div');
      msgEl.textContent = String(twist.message || '');
      msgEl.style.cssText = 'margin-top:3px;font-size:12.5px;font-weight:500;color:#cbd5e1;line-height:1.4;';

      var barTrack = document.createElement('div');
      barTrack.style.cssText = 'height:3px;width:100%;background:rgba(255,255,255,0.08);';
      var barFill = document.createElement('div');
      barFill.style.cssText = 'height:100%;width:100%;background:' + accent + ';transition:width 4400ms linear;';
      barTrack.appendChild(barFill);

      inner.appendChild(kicker);
      inner.appendChild(titleEl);
      if (msgEl.textContent) inner.appendChild(msgEl);
      banner.appendChild(inner);
      banner.appendChild(barTrack);
      (document.body || document.documentElement).appendChild(banner);
      gmBannerEl = banner;

      origRAF(function() {
        if (!gmBannerEl) return;
        gmBannerEl.style.opacity = '1';
        gmBannerEl.style.transform = 'translate(-50%,0)';
        origRAF(function() {
          barFill.style.width = '0%';
        });
      });

      gmBannerTimer = setTimeout(function() {
        if (!gmBannerEl) return;
        gmBannerEl.style.opacity = '0';
        gmBannerEl.style.transform = 'translate(-50%,-8px)';
        var targetEl = gmBannerEl;
        setTimeout(function() {
          if (targetEl && targetEl.parentNode) targetEl.parentNode.removeChild(targetEl);
          if (gmBannerEl === targetEl) gmBannerEl = null;
        }, 260);
      }, 4500);
    }

    function pickFallbackTwist() {
      var idx = Math.floor(Math.random() * FALLBACK_TWISTS.length);
      if (idx === gmLastFallbackIdx) {
        idx = (idx + 1) % FALLBACK_TWISTS.length;
      }
      gmLastFallbackIdx = idx;
      var base = FALLBACK_TWISTS[idx];
      return {
        type: base.type,
        title: base.title,
        message: base.message,
        durationSec: base.durationSec,
        source: 'fallback'
      };
    }

    function collectStats() {
      var stats = {
        score: currentScore,
        wave: (window.GAME_CONFIG && typeof window.GAME_CONFIG.wave === 'number') ? window.GAME_CONFIG.wave : 1,
        eventCount: gmEventCount
      };
      try {
        var keys = Object.keys(gmManualStats);
        for (var i = 0; i < keys.length; i++) stats[keys[i]] = gmManualStats[keys[i]];
        if (typeof gmOpts.getStats === 'function') {
          var custom = gmOpts.getStats();
          if (custom && typeof custom === 'object') {
            var ck = Object.keys(custom);
            for (var j = 0; j < ck.length; j++) stats[ck[j]] = custom[ck[j]];
          }
        }
      } catch (e) {}
      return stats;
    }

    function parseAiTwist(rawText) {
      if (!rawText || typeof rawText !== 'string') return null;
      var start = rawText.indexOf('{');
      var end = rawText.lastIndexOf('}');
      if (start === -1 || end <= start) return null;
      try {
        var obj = JSON.parse(rawText.slice(start, end + 1));
        var allowed = ['LOW_GRAVITY', 'SPEED_SURGE', 'SHIELD_DROP', 'BOSS_TAUNT', 'TRIVIA_TWIST', 'NPC_WHISPER'];
        var type = String(obj.type || '').toUpperCase().trim();
        if (allowed.indexOf(type) === -1) type = allowed[Math.floor(Math.random() * allowed.length)];
        var title = String(obj.title || '').trim().slice(0, 44);
        var message = String(obj.message || '').trim().slice(0, 120);
        if (!title || !message) return null;
        var dur = Number(obj.durationSec);
        return {
          type: type,
          title: title,
          message: message,
          durationSec: isFinite(dur) ? Math.max(4, Math.min(12, Math.round(dur))) : 8,
          source: 'ai'
        };
      } catch (e) {
        return null;
      }
    }

    function dispatchTwist(twist) {
      if (!twist) return;
      gmEventCount++;
      if (twist.type === 'LOW_GRAVITY') applyConfigMod('gravity', 0.55, twist.durationSec);
      else if (twist.type === 'SPEED_SURGE') applyConfigMod('speed', 1.35, twist.durationSec);
      showBanner(twist);
      try {
        if (window.SoundHelper && typeof window.SoundHelper.play === 'function') {
          window.SoundHelper.play('win');
        }
      } catch (e) {}
      try {
        if (typeof gmOpts.onTwist === 'function') {
          gmOpts.onTwist(twist);
        }
      } catch (e) {}
    }

    function triggerNow() {
      if (gmInFlight) return Promise.resolve(null);
      gmInFlight = true;
      updateToggleAppearance();
      var stats = collectStats();
      var promptText = 'Current game stats: ' + JSON.stringify(stats) +
        (gmOpts.genre ? ' | Genre: ' + String(gmOpts.genre).slice(0, 40) : '') +
        (gmOpts.gameTitle ? ' | Title: ' + String(gmOpts.gameTitle).slice(0, 50) : '') +
        '. Generate ONE exciting, family-friendly mid-game twist as strict JSON ONLY: {"type":"LOW_GRAVITY|SPEED_SURGE|SHIELD_DROP|BOSS_TAUNT|TRIVIA_TWIST|NPC_WHISPER","title":"2-4 words","message":"one punchy sentence under 100 chars","durationSec":8}.';

      var useAi = window.EndlockAI && typeof window.EndlockAI.ask === 'function' &&
        !(typeof window.location === 'object' && window.location.protocol === 'file:');

      var fetchPromise = useAi
        ? Promise.race([
            window.EndlockAI.ask(promptText, {
              system: 'You are a witty live arcade Game Master. Return valid minified JSON only, zero markdown fences, zero prose.',
              maxTokens: 140
            }),
            new Promise(function(_, reject) { setTimeout(function() { reject(new Error('timeout')); }, 5500); })
          ])
        : Promise.reject(new Error('offline'));

      return fetchPromise.then(function(raw) {
        gmInFlight = false;
        var twist = parseAiTwist(raw) || pickFallbackTwist();
        if (gmEnabled || gmOpts._manualTrigger) {
          dispatchTwist(twist);
        }
        return twist;
      }).catch(function() {
        gmInFlight = false;
        var fallback = pickFallbackTwist();
        if (gmEnabled || gmOpts._manualTrigger) {
          dispatchTwist(fallback);
        }
        return fallback;
      });
    }

    function scheduleLoop() {
      if (gmTimer) {
        clearInterval(gmTimer);
        gmTimer = 0;
      }
      if (!gmEnabled) return;
      var intervalMs = typeof gmOpts.intervalMs === 'number' ? Math.max(5000, gmOpts.intervalMs) : 15000;
      gmTimer = setInterval(function() {
        if (!gmEnabled || watchdogPaused || document.hidden || gmInFlight) return;
        triggerNow();
      }, intervalMs);
    }

    function setEnabled(next) {
      gmEnabled = Boolean(next);
      updateToggleAppearance();
      if (gmEnabled) {
        scheduleLoop();
      } else {
        if (gmTimer) {
          clearInterval(gmTimer);
          gmTimer = 0;
        }
        clearConfigRestores();
      }
    }

    function destroy() {
      gmEnabled = false;
      gmInFlight = false;
      if (gmTimer) { clearInterval(gmTimer); gmTimer = 0; }
      if (gmBannerTimer) { clearTimeout(gmBannerTimer); gmBannerTimer = 0; }
      clearConfigRestores();
      if (gmToggleEl && gmToggleEl.parentNode) gmToggleEl.parentNode.removeChild(gmToggleEl);
      if (gmBannerEl && gmBannerEl.parentNode) gmBannerEl.parentNode.removeChild(gmBannerEl);
      gmToggleEl = null;
      gmBannerEl = null;
    }

    return {
      init: function(optsOrFn) {
        destroy();
        gmOpts = typeof optsOrFn === 'function' ? { onTwist: optsOrFn } : (optsOrFn && typeof optsOrFn === 'object' ? Object.assign({}, optsOrFn) : {});
        gmEventCount = 0;
        gmEnabled = gmOpts.enabled !== false;
        if (document.body) {
          ensureTogglePill();
        } else {
          window.addEventListener('DOMContentLoaded', ensureTogglePill, { once: true });
        }
        if (gmEnabled) scheduleLoop();
        return {
          setEnabled: setEnabled,
          isEnabled: function() { return gmEnabled; },
          triggerNow: function() {
            gmOpts._manualTrigger = true;
            return triggerNow().finally(function() { gmOpts._manualTrigger = false; });
          },
          destroy: destroy
        };
      },
      setEnabled: setEnabled,
      isEnabled: function() { return gmEnabled; },
      setStats: function(patch) {
        if (patch && typeof patch === 'object') {
          Object.assign(gmManualStats, patch);
        }
      },
      triggerNow: function() {
        gmOpts._manualTrigger = true;
        return triggerNow().finally(function() { gmOpts._manualTrigger = false; });
      },
      showBanner: showBanner,
      destroy: destroy
    };
  })();

  // -------------------------------------------------------------------------
  // 12c) Autonomous 8-Second AI Playtest Bot (triggered by PreviewFrame)
  // -------------------------------------------------------------------------
  var activePlaytestStop = null;

  function startAutonomousPlaytest(runId, durationMs) {
    if (typeof activePlaytestStop === 'function') {
      try { activePlaytestStop(false); } catch (e) {}
    }
    var totalMs = typeof durationMs === 'number' && durationMs >= 2000 ? Math.min(15000, durationMs) : 8000;
    var startedAt = performance.now();
    var startRafCalls = userRafCalls;
    var rafFrames = 0;
    var stopped = false;
    var heldKeys = {};
    var capturedErrors = [];
    var stepTimer = 0;
    var endTimer = 0;
    var recheckStartTimer = 0;
    var postStartScoreTimer = 0;

    function pushErr(msg) {
      var clean = String(msg || '').trim();
      if (!clean) return;
      if (clean.indexOf('cdn.tailwindcss.com should not be used') !== -1) return;
      if (capturedErrors.indexOf(clean) === -1 && capturedErrors.length < 20) {
        capturedErrors.push(clean.slice(0, 300));
      }
    }

    function onBotError(ev) {
      if (ev && ev.message) pushErr(ev.message);
    }
    function onBotRejection(ev) {
      var r = ev && ev.reason;
      pushErr(r && r.message ? r.message : String(r || 'Unhandled rejection'));
    }
    window.addEventListener('error', onBotError);
    window.addEventListener('unhandledrejection', onBotRejection);

    function emitProgress(action) {
      try {
        window.parent.postMessage({
          __aiPlaytestProgress: true,
          runId: runId,
          elapsedMs: Math.round(performance.now() - startedAt),
          totalMs: totalMs,
          action: action
        }, '*');
      } catch (e) {}
    }

    function isVisibleEl(el) {
      if (!el || !el.getBoundingClientRect) return false;
      var style = window.getComputedStyle(el);
      if (!style || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
      var r = el.getBoundingClientRect();
      return r.width > 4 && r.height > 4;
    }

    function findPrimaryCanvas() {
      var canvases = document.querySelectorAll('canvas');
      var best = null;
      var bestArea = 0;
      for (var i = 0; i < canvases.length; i++) {
        var c = canvases[i];
        if (c.id === '__endlock_minimap_canvas__') continue;
        var r = c.getBoundingClientRect();
        var area = Math.max(c.width * c.height, r.width * r.height);
        if (area > bestArea && (r.width >= 32 || c.width >= 32) && (r.height >= 32 || c.height >= 32)) {
          bestArea = area;
          best = c;
        }
      }
      return best;
    }

    function sampleCanvasSignature() {
      var c = findPrimaryCanvas();
      if (!c) return null;
      try {
        var probe = document.createElement('canvas');
        probe.width = 16;
        probe.height = 16;
        var pctx = probe.getContext('2d');
        if (!pctx) return null;
        pctx.drawImage(c, 0, 0, 16, 16);
        var data = pctx.getImageData(0, 0, 16, 16).data;
        var sig = '';
        for (var i = 0; i < data.length; i += 32) {
          sig += data[i] + ',' + data[i + 1] + ',' + data[i + 2] + ';';
        }
        return sig;
      } catch (e) {
        return null;
      }
    }

    function readScoreSnapshot() {
      var parts = ['gh:' + currentScore];
      try {
        var matchHud = document.getElementById('__endlock_match_hud__');
        if (matchHud) parts.push('mh:' + (matchHud.textContent || '').trim());
        var nodes = document.querySelectorAll('[id*="score" i],[class*="score" i],[id*="point" i],[id*="coin" i],[id*="kill" i],[id*="wave" i],[id*="level" i],[data-score]');
        for (var i = 0; i < Math.min(nodes.length, 16); i++) {
          var n = nodes[i];
          if (n.closest && n.closest('[data-endlock-ui="gamemaster"]')) continue;
          var txt = (n.textContent || '').replace(/\\s+/g, ' ').trim();
          if (txt && txt.length <= 48) parts.push(txt);
        }
        if (typeof window.score === 'number') parts.push('ws:' + window.score);
      } catch (e) {}
      return parts.join('|');
    }

    function sendKey(type, code, key) {
      try {
        var ev = new KeyboardEvent(type, { code: code, key: key, bubbles: true, cancelable: true });
        window.dispatchEvent(ev);
        document.dispatchEvent(ev);
        var target = document.activeElement || findPrimaryCanvas() || document.body;
        if (target && target !== window && target !== document) target.dispatchEvent(ev);
      } catch (e) {}
    }

    function pressKey(code, key) {
      if (heldKeys[code]) return;
      heldKeys[code] = key;
      sendKey('keydown', code, key);
    }

    function releaseKey(code) {
      if (!heldKeys[code]) return;
      var k = heldKeys[code];
      delete heldKeys[code];
      sendKey('keyup', code, k);
    }

    function releaseAllKeys() {
      var codes = Object.keys(heldKeys);
      for (var i = 0; i < codes.length; i++) releaseKey(codes[i]);
    }

    function clickElement(el) {
      if (!el) return;
      try {
        var r = el.getBoundingClientRect();
        var cx = r.left + r.width * 0.5;
        var cy = r.top + r.height * 0.5;
        el.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx, clientY: cy, bubbles: true, cancelable: true, button: 0 }));
        el.dispatchEvent(new MouseEvent('mousedown', { clientX: cx, clientY: cy, bubbles: true, cancelable: true, button: 0 }));
        el.dispatchEvent(new PointerEvent('pointerup', { clientX: cx, clientY: cy, bubbles: true, cancelable: true, button: 0 }));
        el.dispatchEvent(new MouseEvent('mouseup', { clientX: cx, clientY: cy, bubbles: true, cancelable: true, button: 0 }));
        if (typeof el.click === 'function') el.click();
      } catch (e) {}
    }

    function tryClickStartButton() {
      var startRegex = /^(?:(?:start|play|play now|start game|begin|continue|launch|kick off|new game|play again|retry|go|enter)\\b|ابدا|ابدأ|العب)/i;
      var candidates = document.querySelectorAll('button, [role="button"], a');
      var best = null;
      var bestArea = 0;
      for (var i = 0; i < candidates.length; i++) {
        var el = candidates[i];
        if (el.id === '__endlock_gm_toggle__' || (el.closest && el.closest('[data-endlock-ui="gamemaster"]'))) continue;
        if (!isVisibleEl(el)) continue;
        var txt = (el.textContent || '').replace(/\\s+/g, ' ').trim();
        if (txt && txt.length <= 36 && startRegex.test(txt)) {
          var r = el.getBoundingClientRect();
          var area = r.width * r.height;
          if (area > bestArea) {
            bestArea = area;
            best = el;
          }
        }
      }
      if (best) {
        clickElement(best);
        return true;
      }
      return false;
    }

    function countOverflowElements() {
      var vw = window.innerWidth || document.documentElement.clientWidth || 0;
      if (!vw) return 0;
      var count = 0;
      try {
        var all = document.querySelectorAll('body *');
        var limit = Math.min(all.length, 400);
        for (var i = 0; i < limit; i++) {
          var el = all[i];
          var tag = (el.tagName || '').toUpperCase();
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'META' || tag === 'BR' || tag === 'OPTION' || tag === 'CANVAS' || tag === 'SVG' || tag === 'PATH') continue;
          if (el.closest && el.closest('[data-endlock-ui="gamemaster"]')) continue;
          if (!isVisibleEl(el)) continue;
          var r = el.getBoundingClientRect();
          if (r.right <= vw + 2 && r.left >= -2) continue;
          // Ignore elements properly clipped by a scrollable/hidden ancestor
          var clipped = false;
          var p = el.parentElement;
          while (p && p !== document.body && p !== document.documentElement) {
            var ps = window.getComputedStyle(p);
            if (ps && (ps.overflowX === 'hidden' || ps.overflowX === 'auto' || ps.overflowX === 'scroll' || ps.overflowX === 'clip')) {
              clipped = true;
              break;
            }
            p = p.parentElement;
          }
          if (!clipped) count++;
        }
      } catch (e) {}
      return count;
    }

    var initialScoreSnap = readScoreSnapshot();
    var postStartScoreSnap = initialScoreSnap;
    var initialCanvasSig = sampleCanvasSignature();
    var canvasPixelsChanged = false;
    var scoreChanged = false;

    function countFrame() {
      if (stopped) return;
      rafFrames++;
      origRAF(countFrame);
    }
    origRAF(countFrame);

    emitProgress('Clicking Start / Play…');
    try { window.focus(); } catch (e) {}
    var clickedStart = tryClickStartButton();
    var primaryCanvas = findPrimaryCanvas();
    if (primaryCanvas) {
      try { primaryCanvas.focus(); } catch (e) {}
      if (!clickedStart) clickElement(primaryCanvas);
    }
    if (!clickedStart) {
      sendKey('keydown', 'Enter', 'Enter');
      setTimeout(function() { if (!stopped) sendKey('keyup', 'Enter', 'Enter'); }, 80);
    }

    recheckStartTimer = setTimeout(function() {
      if (!stopped) {
        tryClickStartButton();
        postStartScoreSnap = readScoreSnapshot();
      }
    }, 1100);

    postStartScoreTimer = setTimeout(function() {
      if (!stopped) {
        var nowSnap = readScoreSnapshot();
        if (nowSnap !== initialScoreSnap) scoreChanged = true;
        var sig = sampleCanvasSignature();
        if (initialCanvasSig && sig && sig !== initialCanvasSig) canvasPixelsChanged = true;
      }
    }, 600);

    var patterns = [
      { keys: [['KeyW', 'w'], ['ArrowUp', 'ArrowUp']], label: 'Testing forward movement…' },
      { keys: [['KeyD', 'd'], ['ArrowRight', 'ArrowRight']], label: 'Testing strafe / steer right…' },
      { keys: [['KeyW', 'w'], ['KeyD', 'd']], label: 'Testing diagonal movement…' },
      { keys: [['KeyA', 'a'], ['ArrowLeft', 'ArrowLeft']], label: 'Testing strafe / steer left…' },
      { keys: [['KeyS', 's'], ['ArrowDown', 'ArrowDown']], label: 'Testing reverse movement…' },
      { keys: [['KeyW', 'w'], ['KeyA', 'a']], label: 'Testing maneuver & action…' }
    ];
    var stepIdx = 0;

    function runStep() {
      if (stopped) return;
      releaseAllKeys();
      var pat = patterns[stepIdx % patterns.length];
      for (var i = 0; i < pat.keys.length; i++) {
        pressKey(pat.keys[i][0], pat.keys[i][1]);
      }
      if (stepIdx % 2 === 1) {
        pressKey('Space', ' ');
        setTimeout(function() { if (!stopped) releaseKey('Space'); }, 140);
      }

      var c = findPrimaryCanvas() || document.body;
      if (c && c.getBoundingClientRect) {
        var r = c.getBoundingClientRect();
        var angle = stepIdx * 0.9;
        var mx = r.left + r.width * (0.5 + Math.cos(angle) * 0.24);
        var my = r.top + r.height * (0.5 + Math.sin(angle) * 0.18);
        try {
          c.dispatchEvent(new PointerEvent('pointermove', { clientX: mx, clientY: my, bubbles: true }));
          c.dispatchEvent(new MouseEvent('mousemove', { clientX: mx, clientY: my, bubbles: true }));
          if (stepIdx % 3 === 0) {
            c.dispatchEvent(new PointerEvent('pointerdown', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
            c.dispatchEvent(new MouseEvent('mousedown', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
            setTimeout(function() {
              if (stopped) return;
              try {
                c.dispatchEvent(new PointerEvent('pointerup', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
                c.dispatchEvent(new MouseEvent('mouseup', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
                c.dispatchEvent(new MouseEvent('click', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
              } catch (e) {}
            }, 90);
          }
        } catch (e) {}
      }

      var curSnap = readScoreSnapshot();
      if (curSnap !== initialScoreSnap || curSnap !== postStartScoreSnap) {
        scoreChanged = true;
      }
      if (!canvasPixelsChanged) {
        var curSig = sampleCanvasSignature();
        if (initialCanvasSig && curSig && curSig !== initialCanvasSig) {
          canvasPixelsChanged = true;
        }
      }

      emitProgress(pat.label);
      stepIdx++;
      stepTimer = setTimeout(runStep, 420);
    }

    stepTimer = setTimeout(runStep, 350);

    function finish(shouldReport) {
      if (stopped) return;
      stopped = true;
      activePlaytestStop = null;
      if (stepTimer) clearTimeout(stepTimer);
      if (endTimer) clearTimeout(endTimer);
      if (recheckStartTimer) clearTimeout(recheckStartTimer);
      if (postStartScoreTimer) clearTimeout(postStartScoreTimer);
      releaseAllKeys();
      window.removeEventListener('error', onBotError);
      window.removeEventListener('unhandledrejection', onBotRejection);
      if (!shouldReport) return;

      var elapsedMs = Math.max(250, performance.now() - startedAt);
      var avgFps = Math.max(0, Math.round((rafFrames * 1000) / elapsedMs));
      var rafDelta = userRafCalls - startRafCalls;
      var hasCanvas = Boolean(findPrimaryCanvas());
      var canvasActive = hasCanvas && (canvasPixelsChanged || rafDelta >= 12);
      var finalSnap = readScoreSnapshot();
      if (finalSnap !== initialScoreSnap || finalSnap !== postStartScoreSnap) scoreChanged = true;
      var overflowElements = countOverflowElements();

      try {
        window.parent.postMessage({
          __aiPlaytestResult: true,
          runId: runId,
          report: {
            duration: '8s',
            avgFps: avgFps,
            scoreChanged: scoreChanged,
            canvasActive: canvasActive,
            overflowElements: overflowElements,
            runtimeErrors: capturedErrors
          }
        }, '*');
      } catch (e) {}
    }

    activePlaytestStop = finish;
    endTimer = setTimeout(function() { finish(true); }, totalMs);
  }

${GENRE_AND_FILE_HELPERS_SCRIPT}
${APP_ENGINE_HELPERS_SCRIPT}

  window.addEventListener('message', function(ev) {
    if (!ev || !ev.data || typeof ev.data !== 'object') return;
    if (ev.data.__runAiPlaytest) {
      startAutonomousPlaytest(ev.data.runId || String(Date.now()), ev.data.durationMs || 8000);
    }
    if (ev.data.__stopAiPlaytest && typeof activePlaytestStop === 'function') {
      activePlaytestStop(false);
    }
    if (typeof ev.data.__toggleGameMaster === 'boolean' && window.GameMaster) {
      window.GameMaster.setEnabled(ev.data.__toggleGameMaster);
    }
    if ('__setBrandVibe' in ev.data) {
      applyBrandVibeLive(ev.data.__setBrandVibe || null);
    }
    if (ev.data.__setGameConfig) {
      var cfg = window.GAME_CONFIG;
      var k = ev.data.key;
      var num = Number(ev.data.value);
      if (cfg && typeof cfg === 'object' && k && isFinite(num)) {
        cfg[k] = num;
      }
    }
    if (ev.data.__resetGameConfig) {
      var cfgObj = window.GAME_CONFIG;
      if (cfgObj && typeof cfgObj === 'object') {
        var keys = Object.keys(initialConfigBounds);
        for (var i = 0; i < keys.length; i++) {
          var key = keys[i];
          if (typeof initialConfigBounds[key].defaultValue === 'number') {
            cfgObj[key] = initialConfigBounds[key].defaultValue;
          }
        }
        broadcastGameConfig(true);
      }
    }
    if (ev.data.__requestGameConfig) {
      broadcastGameConfig(true);
    }
    if (typeof ev.data.__setInspect3D === 'boolean') {
      window.__ENDLOCK_INSPECT_3D__ = ev.data.__setInspect3D;
      document.documentElement.style.cursor = ev.data.__setInspect3D ? 'crosshair' : '';
      if (document.body) document.body.style.cursor = ev.data.__setInspect3D ? 'crosshair' : '';
      if (!ev.data.__setInspect3D) {
        clearInspectorOutline();
        hideVisualOverlays(true);
      }
    }
    if (ev.data.__updateSelectedElement && activeSelectedEl) {
      try {
        if (typeof ev.data.text === 'string') {
          if (activeSelectedEl.children.length === 0) {
            activeSelectedEl.textContent = ev.data.text;
          } else {
            activeSelectedEl.innerText = ev.data.text;
          }
        }
        if (typeof ev.data.color === 'string' && ev.data.color.trim()) {
          activeSelectedEl.style.color = ev.data.color.trim();
        }
        if (typeof ev.data.backgroundColor === 'string' && ev.data.backgroundColor.trim()) {
          activeSelectedEl.style.backgroundColor = ev.data.backgroundColor.trim();
        }
        if (typeof ev.data.padding === 'string' && ev.data.padding.trim()) {
          activeSelectedEl.style.padding = ev.data.padding.trim();
        }
        if (selectedOverlayEl && window.__ENDLOCK_INSPECT_3D__) {
          positionOverlayBox(selectedOverlayEl, activeSelectedEl);
        }
      } catch (e) {}
    }
  });
})();</script>`;
}
