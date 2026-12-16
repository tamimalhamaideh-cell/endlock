// ---------------------------------------------------------------------------
// Universal 9-Genre Game Engine Helpers + Creator FileHelper (Pre-Injected)
// Runs inside buildPreviewRuntimeHelpersScript() IIFE with access to:
//   origRAF, getT(), SoundHelper, EffectsHelper, JuiceHelper, AssetHelper, GameHelper, StoryHelper
// ---------------------------------------------------------------------------

export const GENRE_AND_FILE_HELPERS_SCRIPT = `
  // -------------------------------------------------------------------------
  // 13) window.FileHelper (Reads window.CREATOR_FILES attached by the creator)
  // -------------------------------------------------------------------------
  var fileBlobUrlCache = Object.create(null);

  function getCreatorFileList() {
    var src = window.CREATOR_FILES;
    if (Array.isArray(src)) return src;
    if (src && typeof src === 'object') {
      var out = [];
      var keys = Object.keys(src);
      for (var i = 0; i < keys.length; i++) {
        var entry = src[keys[i]];
        if (entry && entry.name && out.indexOf(entry) === -1) out.push(entry);
      }
      return out;
    }
    return [];
  }

  function findCreatorFile(nameOrHint) {
    var list = getCreatorFileList();
    if (!list.length) return null;
    if (!nameOrHint) return list[0];
    var target = String(nameOrHint).trim();
    var lower = target.toLowerCase();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].name === target) return list[i];
    }
    for (var j = 0; j < list.length; j++) {
      if (list[j] && String(list[j].name || '').toLowerCase() === lower) return list[j];
    }
    for (var k = 0; k < list.length; k++) {
      if (list[k] && String(list[k].name || '').toLowerCase().indexOf(lower) !== -1) return list[k];
    }
    return null;
  }

  function dataUrlToBlob(dataUrl, fallbackMime) {
    try {
      var parts = String(dataUrl).split(',');
      if (parts.length < 2) return null;
      var meta = parts[0];
      var mimeMatch = meta.match(/data:([^;]+)/i);
      var mime = (mimeMatch && mimeMatch[1]) || fallbackMime || 'application/octet-stream';
      var isBase64 = /;base64/i.test(meta);
      var raw = isBase64 ? atob(parts[1]) : decodeURIComponent(parts[1]);
      var len = raw.length;
      var bytes = new Uint8Array(len);
      for (var i = 0; i < len; i++) {
        bytes[i] = raw.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    } catch (e) {
      return null;
    }
  }

  window.FileHelper = {
    list: function() {
      var list = getCreatorFileList();
      var meta = [];
      for (var i = 0; i < list.length; i++) {
        var f = list[i];
        if (!f) continue;
        meta.push({
          name: f.name,
          kind: f.kind || 'binary',
          mimeType: f.mimeType || 'application/octet-stream',
          sizeBytes: f.sizeBytes || 0
        });
      }
      return meta;
    },
    has: function(name) {
      return Boolean(findCreatorFile(name));
    },
    get: function(name) {
      return findCreatorFile(name);
    },
    getUrl: function(name) {
      var f = findCreatorFile(name);
      if (!f) return '';
      var key = String(f.name || name);
      if (fileBlobUrlCache[key]) return fileBlobUrlCache[key];
      try {
        if (f.dataUrl) {
          var blob = dataUrlToBlob(f.dataUrl, f.mimeType);
          if (blob && window.URL && typeof URL.createObjectURL === 'function') {
            var u = URL.createObjectURL(blob);
            fileBlobUrlCache[key] = u;
            return u;
          }
          return f.dataUrl;
        }
        if (typeof f.textContent === 'string' && window.URL && typeof URL.createObjectURL === 'function') {
          var tBlob = new Blob([f.textContent], { type: f.mimeType || 'text/plain' });
          var tu = URL.createObjectURL(tBlob);
          fileBlobUrlCache[key] = tu;
          return tu;
        }
      } catch (e) {}
      return f.dataUrl || '';
    },
    readText: function(name) {
      var f = findCreatorFile(name);
      if (!f) return '';
      if (typeof f.textContent === 'string') return f.textContent;
      if (f.dataUrl && String(f.dataUrl).indexOf('data:') === 0) {
        try {
          var parts = f.dataUrl.split(',');
          if (parts.length >= 2) {
            return /;base64/i.test(parts[0]) ? atob(parts[1]) : decodeURIComponent(parts[1]);
          }
        } catch (e) {}
      }
      return '';
    },
    readJson: function(name, fallback) {
      var txt = window.FileHelper.readText(name);
      if (!txt) return fallback !== undefined ? fallback : null;
      try {
        return JSON.parse(txt);
      } catch (e) {
        return fallback !== undefined ? fallback : null;
      }
    },
    readCsv: function(name) {
      var txt = window.FileHelper.readText(name);
      if (!txt) return [];
      var lines = txt.split(/\\r?\\n/).filter(function(l) { return l.trim().length > 0; });
      if (!lines.length) return [];
      var headers = lines[0].split(',').map(function(h) { return h.trim(); });
      var rows = [];
      for (var i = 1; i < lines.length; i++) {
        var cols = lines[i].split(',');
        var row = {};
        for (var j = 0; j < headers.length; j++) {
          row[headers[j] || ('col' + j)] = (cols[j] || '').trim();
        }
        rows.push(row);
      }
      return rows;
    },
    loadAudio: function(name) {
      var u = window.FileHelper.getUrl(name);
      if (!u) return null;
      try {
        var a = new Audio(u);
        a.preload = 'auto';
        return a;
      } catch (e) {
        return null;
      }
    },
    loadImage: function(name, onLoad) {
      var u = window.FileHelper.getUrl(name);
      if (!u) return null;
      var img = new Image();
      if (typeof onLoad === 'function') {
        img.onload = function() { onLoad(img); };
      }
      img.src = u;
      return img;
    }
  };

  // -------------------------------------------------------------------------
  // 14) window.CombatHelper (Action, FPS, TPS, Battle Royale, Melee, Stealth)
  // -------------------------------------------------------------------------
  var activeCrosshairEl = null;
  var activeHitMarkerEl = null;
  var hitMarkerTimer = 0;
  var comboState = { step: 0, lastAt: 0 };

  window.CombatHelper = {
    initCrosshair: function(opts) {
      opts = opts || {};
      if (!activeCrosshairEl || !activeCrosshairEl.parentNode) {
        var box = document.createElement('div');
        box.id = '__endlock_crosshair__';
        box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:26px;height:26px;pointer-events:none;z-index:9950;display:flex;align-items:center;justify-content:center;';
        var col = opts.color || '#38bdf8';
        box.innerHTML =
          '<div style="position:relative;width:18px;height:18px;">' +
          '<span style="position:absolute;left:8px;top:0;width:2px;height:5px;background:' + col + ';border-radius:1px;"></span>' +
          '<span style="position:absolute;left:8px;bottom:0;width:2px;height:5px;background:' + col + ';border-radius:1px;"></span>' +
          '<span style="position:absolute;top:8px;left:0;width:5px;height:2px;background:' + col + ';border-radius:1px;"></span>' +
          '<span style="position:absolute;top:8px;right:0;width:5px;height:2px;background:' + col + ';border-radius:1px;"></span>' +
          '<span style="position:absolute;left:8px;top:8px;width:2px;height:2px;background:#fff;border-radius:50%;"></span>' +
          '</div>';
        var hitX = document.createElement('div');
        hitX.textContent = '✕';
        hitX.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(0.7);font-size:18px;font-weight:900;color:#ef4444;opacity:0;transition:opacity 80ms ease,transform 80ms ease;text-shadow:0 0 8px rgba(239,68,68,0.8);';
        box.appendChild(hitX);
        (document.body || document.documentElement).appendChild(box);
        activeCrosshairEl = box;
        activeHitMarkerEl = hitX;
      }
      function flashHit(isCrit) {
        if (!activeHitMarkerEl) return;
        activeHitMarkerEl.style.color = isCrit ? '#facc15' : '#ef4444';
        activeHitMarkerEl.style.opacity = '1';
        activeHitMarkerEl.style.transform = 'translate(-50%,-50%) scale(' + (isCrit ? '1.35' : '1.05') + ')';
        if (hitMarkerTimer) clearTimeout(hitMarkerTimer);
        hitMarkerTimer = setTimeout(function() {
          if (activeHitMarkerEl) {
            activeHitMarkerEl.style.opacity = '0';
            activeHitMarkerEl.style.transform = 'translate(-50%,-50%) scale(0.7)';
          }
        }, 120);
      }
      return {
        el: activeCrosshairEl,
        flashHit: flashHit,
        show: function() { if (activeCrosshairEl) activeCrosshairEl.style.display = 'flex'; },
        hide: function() { if (activeCrosshairEl) activeCrosshairEl.style.display = 'none'; }
      };
    },

    attachHealthBar: function(mesh, maxHp, opts) {
      if (!mesh) return null;
      opts = opts || {};
      var maxVal = typeof maxHp === 'number' && maxHp > 0 ? maxHp : 100;
      mesh.userData = mesh.userData || {};
      mesh.userData.maxHp = maxVal;
      mesh.userData.hp = maxVal;

      var T = getT();
      var fillMesh = null;
      var barGroup = null;
      if (T && typeof mesh.add === 'function') {
        barGroup = new T.Group();
        barGroup.position.set(0, opts.height || 2.35, 0);
        var w = opts.width || 1.3;
        var bg = new T.Mesh(
          new T.PlaneGeometry(w, 0.16),
          new T.MeshBasicMaterial({ color: 0x0f172a, side: T.DoubleSide, transparent: true, opacity: 0.78 })
        );
        fillMesh = new T.Mesh(
          new T.PlaneGeometry(w - 0.06, 0.1),
          new T.MeshBasicMaterial({ color: opts.color || 0x22c55e, side: T.DoubleSide })
        );
        fillMesh.position.z = 0.01;
        barGroup.add(bg);
        barGroup.add(fillMesh);
        mesh.add(barGroup);
      }

      function setHp(val) {
        var clamped = Math.max(0, Math.min(maxVal, val));
        mesh.userData.hp = clamped;
        if (fillMesh) {
          var ratio = clamped / maxVal;
          fillMesh.scale.x = Math.max(0.001, ratio);
          fillMesh.position.x = -((opts.width || 1.3) - 0.06) * (1 - ratio) * 0.5;
          if (fillMesh.material && fillMesh.material.color) {
            fillMesh.material.color.setHex(ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444);
          }
        }
        return clamped;
      }

      var api = {
        setHp: setHp,
        damage: function(amt) {
          return setHp((typeof mesh.userData.hp === 'number' ? mesh.userData.hp : maxVal) - (amt || 0));
        },
        destroy: function() {
          if (barGroup && mesh.remove) mesh.remove(barGroup);
        }
      };
      mesh.userData.__hpBarApi = api;
      return api;
    },

    shoot: function(opts) {
      opts = opts || {};
      var T = getT();
      var scene = opts.scene || null;
      var origin = opts.origin || { x: 0, y: 1.2, z: 0 };
      var dir = opts.direction || { x: 0, y: 0, z: -1 };
      var targets = Array.isArray(opts.targets) ? opts.targets : [];
      var speed = typeof opts.speed === 'number' ? opts.speed : 68;
      var damage = typeof opts.damage === 'number' ? opts.damage : 25;
      var maxRange = typeof opts.range === 'number' ? opts.range : 75;
      var color = opts.color || 0x38bdf8;
      var hitRadius = typeof opts.hitRadius === 'number' ? opts.hitRadius : 1.45;

      var ox = origin.x || 0, oy = origin.y || 0, oz = origin.z || 0;
      var dx = dir.x || 0, dy = dir.y || 0, dz = dir.z || -1;
      var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      dx /= len; dy /= len; dz /= len;

      // Subtle magnetic aim-assist within ~6 deg cone
      if (targets.length > 0) {
        var bestDot = 0.992;
        var bestDir = null;
        for (var i = 0; i < targets.length; i++) {
          var tgt = targets[i];
          var tm = tgt && tgt.mesh ? tgt.mesh : tgt;
          var tp = tm && tm.position ? tm.position : tm;
          if (!tp || typeof tp.x !== 'number') continue;
          var tx = tp.x - ox, ty = (tp.y || 0) - oy, tz = tp.z - oz;
          var tLen = Math.sqrt(tx * tx + ty * ty + tz * tz);
          if (tLen < 0.2 || tLen > maxRange) continue;
          var dot = (tx * dx + ty * dy + tz * dz) / tLen;
          if (dot > bestDot) {
            bestDot = dot;
            bestDir = { x: tx / tLen, y: ty / tLen, z: tz / tLen };
          }
        }
        if (bestDir) {
          dx = dx * 0.45 + bestDir.x * 0.55;
          dy = dy * 0.45 + bestDir.y * 0.55;
          dz = dz * 0.45 + bestDir.z * 0.55;
          var nl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
          dx /= nl; dy /= nl; dz /= nl;
        }
      }

      try {
        if (window.SoundHelper) window.SoundHelper.play('laser');
      } catch (e) {}

      if (scene && T) {
        var bolt = new T.Mesh(
          new T.SphereGeometry(opts.size || 0.14, 8, 8),
          new T.MeshBasicMaterial({ color: color })
        );
        bolt.position.set(ox, oy, oz);
        scene.add(bolt);
        var traveled = 0;
        var lastAt = performance.now();
        function stepBolt(now) {
          var dt = Math.min(0.05, Math.max(0.001, (now - lastAt) / 1000));
          lastAt = now;
          var step = speed * dt;
          bolt.position.x += dx * step;
          bolt.position.y += dy * step;
          bolt.position.z += dz * step;
          traveled += step;

          for (var j = targets.length - 1; j >= 0; j--) {
            var item = targets[j];
            if (!item) continue;
            var targetMesh = item.mesh ? item.mesh : item;
            var pos = targetMesh.position ? targetMesh.position : targetMesh;
            if (!pos || typeof pos.x !== 'number') continue;
            var distSq =
              (bolt.position.x - pos.x) * (bolt.position.x - pos.x) +
              (bolt.position.y - pos.y) * (bolt.position.y - pos.y) +
              (bolt.position.z - pos.z) * (bolt.position.z - pos.z);
            var r = (item.radius || hitRadius);
            if (distSq <= r * r) {
              scene.remove(bolt);
              if (targetMesh.userData && targetMesh.userData.__hpBarApi) {
                targetMesh.userData.__hpBarApi.damage(damage);
              } else if (typeof item.hp === 'number') {
                item.hp = Math.max(0, item.hp - damage);
              }
              if (activeHitMarkerEl) {
                window.CombatHelper.initCrosshair().flashHit(damage >= 40);
              }
              if (window.EffectsHelper) {
                window.EffectsHelper.spawnParticles(scene, bolt.position, { count: 14, color: color, speed: 8 });
              }
              if (window.JuiceHelper) {
                window.JuiceHelper.floatingText('-' + damage, bolt.position, { camera: opts.camera, color: '#fca5a5' });
              }
              if (window.SoundHelper) window.SoundHelper.play('hit');
              if (typeof opts.onHit === 'function') {
                opts.onHit(item, bolt.position.clone ? bolt.position.clone() : { x: bolt.position.x, y: bolt.position.y, z: bolt.position.z });
              }
              return;
            }
          }
          if (traveled < maxRange && bolt.parent) {
            origRAF(stepBolt);
          } else {
            scene.remove(bolt);
          }
        }
        origRAF(stepBolt);
        return bolt;
      }
      return null;
    },

    createShrinkingZone: function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var radius = typeof opts.initialRadius === 'number' ? opts.initialRadius : 60;
      var minRadius = typeof opts.minRadius === 'number' ? opts.minRadius : 6;
      var shrinkRate = typeof opts.shrinkRate === 'number' ? opts.shrinkRate : 0.85;
      var dmgPerSec = typeof opts.damagePerSec === 'number' ? opts.damagePerSec : 8;
      var wallHeight = opts.height || 18;
      var ringMesh = null;
      var builtWalls = [];

      if (scene && T) {
        var geo = new T.CylinderGeometry(1, 1, wallHeight, 48, 1, true);
        var mat = new T.MeshBasicMaterial({
          color: opts.color || 0xa855f7,
          transparent: true,
          opacity: 0.28,
          side: T.DoubleSide,
          depthWrite: false
        });
        ringMesh = new T.Mesh(geo, mat);
        ringMesh.position.set(opts.centerX || 0, wallHeight * 0.5, opts.centerZ || 0);
        ringMesh.scale.set(radius, 1, radius);
        scene.add(ringMesh);
      }

      return {
        getRadius: function() { return radius; },
        update: function(dt, playerPos) {
          var stepDt = Math.min(0.1, Math.max(0, dt || 0.016));
          radius = Math.max(minRadius, radius - shrinkRate * stepDt);
          if (ringMesh) ringMesh.scale.set(radius, 1, radius);
          var outside = false;
          var dmg = 0;
          if (playerPos && typeof playerPos.x === 'number') {
            var cx = opts.centerX || 0, cz = opts.centerZ || 0;
            var dist = Math.sqrt((playerPos.x - cx) * (playerPos.x - cx) + (playerPos.z - cz) * (playerPos.z - cz));
            outside = dist > radius;
            if (outside) dmg = dmgPerSec * stepDt;
          }
          return { radius: radius, outside: outside, damage: dmg };
        },
        placeWall: function(pos, yaw) {
          if (!scene || !T) return null;
          var wall = new T.Mesh(
            new T.BoxGeometry(4.2, 2.8, 0.35),
            new T.MeshLambertMaterial({ color: 0x38bdf8 })
          );
          wall.position.set(pos.x || 0, (pos.y || 0) + 1.4, pos.z || 0);
          wall.rotation.y = yaw || 0;
          scene.add(wall);
          builtWalls.push(wall);
          if (window.SoundHelper) window.SoundHelper.play('coin');
          return wall;
        },
        walls: builtWalls
      };
    },

    meleeCombo: function(opts) {
      opts = opts || {};
      var now = performance.now();
      var winMs = opts.comboWindowMs || 900;
      if (now - comboState.lastAt <= winMs) {
        comboState.step = (comboState.step % 3) + 1;
      } else {
        comboState.step = 1;
      }
      comboState.lastAt = now;

      var attacker = opts.attacker;
      var targets = Array.isArray(opts.targets) ? opts.targets : [];
      var range = opts.range || 3.2;
      var baseDmg = opts.damage || 20;
      var finalDmg = baseDmg + (comboState.step - 1) * 10;
      var hits = [];

      if (attacker && window.AssetHelper && typeof window.AssetHelper.animateCharacter === 'function') {
        window.AssetHelper.animateCharacter(attacker, 'attack', 0.05);
      }

      if (attacker && attacker.position) {
        for (var i = targets.length - 1; i >= 0; i--) {
          var tgt = targets[i];
          var tm = tgt && tgt.mesh ? tgt.mesh : tgt;
          if (!tm || !tm.position) continue;
          var dx = tm.position.x - attacker.position.x;
          var dz = tm.position.z - attacker.position.z;
          var dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
          if (dist <= range) {
            var kb = (opts.knockback || 1.4) * (comboState.step === 3 ? 1.8 : 1);
            tm.position.x += (dx / dist) * kb;
            tm.position.z += (dz / dist) * kb;
            if (tm.userData && tm.userData.__hpBarApi) {
              tm.userData.__hpBarApi.damage(finalDmg);
            } else if (typeof tgt.hp === 'number') {
              tgt.hp = Math.max(0, tgt.hp - finalDmg);
            }
            hits.push(tgt);
            if (window.JuiceHelper) {
              window.JuiceHelper.floatingText('COMBO x' + comboState.step + ' -' + finalDmg, tm.position, { camera: opts.camera, color: '#facc15' });
              if (comboState.step === 3) window.JuiceHelper.hitStop(55);
            }
          }
        }
      }
      if (hits.length > 0 && window.SoundHelper) window.SoundHelper.play('hit');
      if (typeof opts.onHit === 'function' && hits.length > 0) opts.onHit(hits, comboState.step, finalDmg);
      return { comboStep: comboState.step, hits: hits, damage: finalDmg };
    },

    checkStealthCone: function(guardMesh, playerMesh, opts) {
      opts = opts || {};
      if (!guardMesh || !playerMesh || !guardMesh.position || !playerMesh.position) {
        return { detected: false, distance: 999, angleDeg: 180 };
      }
      var range = opts.range || 16;
      var halfFov = (opts.fovDeg || 75) * 0.5;
      var gx = guardMesh.position.x, gz = guardMesh.position.z;
      var px = playerMesh.position.x, pz = playerMesh.position.z;
      var dx = px - gx, dz = pz - gz;
      var dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > range) return { detected: false, distance: dist, angleDeg: 180 };

      var yaw = (guardMesh.rotation && guardMesh.rotation.y) || 0;
      var fx = Math.sin(yaw), fz = Math.cos(yaw);
      if (opts.forwardSign === -1) { fx = -fx; fz = -fz; }
      var nx = dx / (dist || 1), nz = dz / (dist || 1);
      var dot = Math.max(-1, Math.min(1, fx * nx + fz * nz));
      var angleDeg = Math.acos(dot) * (180 / Math.PI);
      return { detected: angleDeg <= halfFov, distance: dist, angleDeg: angleDeg };
    }
  };

  // -------------------------------------------------------------------------
  // 15) window.PlatformerHelper (2D/3D Platformers, Obby, Runner, Grappling)
  // -------------------------------------------------------------------------
  window.PlatformerHelper = {
    createController: function(opts) {
      opts = opts || {};
      var body = opts.body || { x: 0, y: 0, vx: 0, vy: 0 };
      var gravity = typeof opts.gravity === 'number' ? opts.gravity : -28;
      var jumpForce = typeof opts.jumpForce === 'number' ? opts.jumpForce : 12.5;
      var speed = typeof opts.speed === 'number' ? opts.speed : 8.5;
      var maxJumps = opts.doubleJump !== false ? 2 : 1;
      var coyoteMs = typeof opts.coyoteMs === 'number' ? opts.coyoteMs : 120;
      var bufferMs = typeof opts.jumpBufferMs === 'number' ? opts.jumpBufferMs : 120;
      var groundY = typeof opts.groundY === 'number' ? opts.groundY : 0;
      var is2DYDown = Boolean(opts.is2DScreenCoords);

      var vx = 0, vy = 0;
      var jumpsUsed = 0;
      var grounded = true;
      var lastGroundedAt = performance.now();
      var bufferedJumpAt = 0;

      function getPos() { return body.position ? body.position : body; }

      function tryJump() {
        var now = performance.now();
        var inCoyote = grounded || (now - lastGroundedAt <= coyoteMs);
        if (inCoyote || jumpsUsed < maxJumps) {
          vy = is2DYDown ? -Math.abs(jumpForce) : Math.abs(jumpForce);
          grounded = false;
          jumpsUsed = inCoyote ? 1 : jumpsUsed + 1;
          bufferedJumpAt = 0;
          try { if (window.SoundHelper) window.SoundHelper.play('jump'); } catch (e) {}
          return true;
        }
        return false;
      }

      return {
        queueJump: function() {
          bufferedJumpAt = performance.now();
          tryJump();
        },
        setGrounded: function(val) {
          grounded = Boolean(val);
          if (grounded) {
            jumpsUsed = 0;
            lastGroundedAt = performance.now();
          }
        },
        isGrounded: function() { return grounded; },
        update: function(dt, input) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          input = input || {};
          var moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
          if (typeof input.axisX === 'number') moveX = input.axisX;
          vx += (moveX * speed - vx) * Math.min(1, 16 * stepDt);

          if (input.jumpPressed) {
            bufferedJumpAt = performance.now();
          }
          if (bufferedJumpAt && (performance.now() - bufferedJumpAt <= bufferMs)) {
            tryJump();
          }

          vy += (is2DYDown ? Math.abs(gravity) : gravity) * stepDt;
          var p = getPos();
          p.x += vx * stepDt;
          p.y += vy * stepDt;

          if (!is2DYDown && p.y <= groundY) {
            p.y = groundY;
            vy = 0;
            grounded = true;
            jumpsUsed = 0;
            lastGroundedAt = performance.now();
          } else if (is2DYDown && p.y >= groundY) {
            p.y = groundY;
            vy = 0;
            grounded = true;
            jumpsUsed = 0;
            lastGroundedAt = performance.now();
          } else {
            grounded = false;
          }

          // Optional platform landings
          if (Array.isArray(opts.platforms)) {
            for (var i = 0; i < opts.platforms.length; i++) {
              var plat = opts.platforms[i];
              var pp = plat.position ? plat.position : plat;
              var halfW = (plat.width || (plat.scale && plat.scale.x) || 2) * 0.5;
              var topY = pp.y + ((plat.height || 0.5) * 0.5);
              if (Math.abs(p.x - pp.x) <= halfW && Math.abs(p.z - (pp.z || 0)) <= ((plat.depth || 2) * 0.5)) {
                if (!is2DYDown && vy <= 0 && p.y <= topY + 0.35 && p.y >= topY - 0.65) {
                  p.y = topY;
                  vy = 0;
                  grounded = true;
                  jumpsUsed = 0;
                  lastGroundedAt = performance.now();
                }
              }
            }
          }
          return { vx: vx, vy: vy, grounded: grounded };
        }
      };
    },

    createCheckpoint: function(pos, opts) {
      opts = opts || {};
      var T = getT();
      var reached = false;
      var abilities = Object.create(null);
      var beacon = null;
      if (opts.scene && T) {
        beacon = new T.Mesh(
          new T.CylinderGeometry(0.18, 0.18, 3.2, 12),
          new T.MeshBasicMaterial({ color: opts.color || 0x38bdf8, transparent: true, opacity: 0.8 })
        );
        beacon.position.set(pos.x || 0, (pos.y || 0) + 1.6, pos.z || 0);
        opts.scene.add(beacon);
      }
      return {
        pos: { x: pos.x || 0, y: pos.y || 0, z: pos.z || 0 },
        isReached: function() { return reached; },
        unlockAbility: function(name) { abilities[String(name)] = true; },
        hasAbility: function(name) { return Boolean(abilities[String(name)]); },
        check: function(playerBody) {
          var p = playerBody && playerBody.position ? playerBody.position : playerBody;
          if (!p) return false;
          var dx = p.x - (pos.x || 0), dy = p.y - (pos.y || 0), dz = (p.z || 0) - (pos.z || 0);
          if (dx * dx + dy * dy + dz * dz <= (opts.radius || 2.5) * (opts.radius || 2.5)) {
            if (!reached) {
              reached = true;
              if (beacon && beacon.material && beacon.material.color) beacon.material.color.setHex(0x22c55e);
              try { if (window.SoundHelper) window.SoundHelper.play('coin'); } catch (e) {}
              if (typeof opts.onReach === 'function') opts.onReach();
            }
            return true;
          }
          return false;
        },
        respawn: function(playerBody) {
          var p = playerBody && playerBody.position ? playerBody.position : playerBody;
          if (p) { p.x = pos.x || 0; p.y = (pos.y || 0) + 0.5; if ('z' in p) p.z = pos.z || 0; }
        }
      };
    },

    createRunnerTrack: function(opts) {
      opts = opts || {};
      var T = getT();
      var lanes = opts.lanes || 3;
      var laneW = opts.laneWidth || 3.2;
      var speed = opts.speed || 18;
      var currentLane = Math.floor(lanes / 2);
      var spawnClock = 0;
      var items = [];
      var scene = opts.scene || null;

      return {
        shiftLane: function(delta) {
          currentLane = Math.max(0, Math.min(lanes - 1, currentLane + delta));
          return currentLane;
        },
        getTargetX: function() {
          return (currentLane - (lanes - 1) * 0.5) * laneW;
        },
        items: items,
        update: function(dt, playerMesh) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          var targetX = (currentLane - (lanes - 1) * 0.5) * laneW;
          if (playerMesh && playerMesh.position) {
            playerMesh.position.x += (targetX - playerMesh.position.x) * Math.min(1, 14 * stepDt);
          }
          spawnClock += stepDt;
          if (spawnClock >= (opts.spawnInterval || 0.95)) {
            spawnClock = 0;
            var laneIdx = Math.floor(Math.random() * lanes);
            var isCoin = Math.random() > 0.45;
            var xPos = (laneIdx - (lanes - 1) * 0.5) * laneW;
            var mesh = null;
            if (scene && T) {
              mesh = new T.Mesh(
                isCoin ? new T.OctahedronGeometry(0.55, 0) : new T.BoxGeometry(1.7, 1.5, 1.5),
                new T.MeshLambertMaterial({ color: isCoin ? 0xfacc15 : 0xef4444 })
              );
              mesh.position.set(xPos, isCoin ? 1.1 : 0.75, opts.spawnZ || -72);
              scene.add(mesh);
            }
            items.push({ kind: isCoin ? 'coin' : 'obstacle', lane: laneIdx, x: xPos, z: opts.spawnZ || -72, mesh: mesh });
          }

          for (var i = items.length - 1; i >= 0; i--) {
            var it = items[i];
            it.z += speed * stepDt;
            if (it.mesh) {
              it.mesh.position.z = it.z;
              if (it.kind === 'coin') it.mesh.rotation.y += 3 * stepDt;
            }
            if (playerMesh && playerMesh.position) {
              var pz = playerMesh.position.z || 0;
              var px = playerMesh.position.x || 0;
              var py = playerMesh.position.y || 0;
              if (Math.abs(it.z - pz) < 1.25 && Math.abs(it.x - px) < 1.15 && py < 1.7) {
                if (it.mesh && scene) scene.remove(it.mesh);
                items.splice(i, 1);
                if (it.kind === 'coin') {
                  if (window.SoundHelper) window.SoundHelper.play('coin');
                  if (typeof opts.onCoin === 'function') opts.onCoin(it);
                } else {
                  if (window.SoundHelper) window.SoundHelper.play('hit');
                  if (typeof opts.onObstacle === 'function') opts.onObstacle(it);
                }
                continue;
              }
            }
            if (it.z > 14) {
              if (it.mesh && scene) scene.remove(it.mesh);
              items.splice(i, 1);
            }
          }
        }
      };
    },

    attachGrapple: function(player, anchorPos, dt, opts) {
      opts = opts || {};
      var p = player && player.position ? player.position : player;
      if (!p || !anchorPos) return null;
      var vel = player.userData && player.userData.__vel ? player.userData.__vel : (player.vel || { x: 0, y: 0, z: 0 });
      if (player.userData) player.userData.__vel = vel;
      var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
      var ropeLen = opts.ropeLength || Math.max(4, Math.sqrt(
        (p.x - anchorPos.x) * (p.x - anchorPos.x) +
        (p.y - anchorPos.y) * (p.y - anchorPos.y) +
        ((p.z || 0) - (anchorPos.z || 0)) * ((p.z || 0) - (anchorPos.z || 0))
      ));
      vel.y += (opts.gravity || -24) * stepDt;
      p.x += vel.x * stepDt;
      p.y += vel.y * stepDt;
      if ('z' in p) p.z += (vel.z || 0) * stepDt;

      var dx = p.x - anchorPos.x, dy = p.y - anchorPos.y, dz = (p.z || 0) - (anchorPos.z || 0);
      var dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
      if (dist > ropeLen) {
        var nx = dx / dist, ny = dy / dist, nz = dz / dist;
        p.x = anchorPos.x + nx * ropeLen;
        p.y = anchorPos.y + ny * ropeLen;
        if ('z' in p) p.z = (anchorPos.z || 0) + nz * ropeLen;
        var radial = vel.x * nx + vel.y * ny + (vel.z || 0) * nz;
        if (radial > 0) {
          vel.x -= radial * nx;
          vel.y -= radial * ny;
          vel.z = (vel.z || 0) - radial * nz;
        }
      }
      return { ropeLength: ropeLen, velocity: vel };
    }
  };

  // -------------------------------------------------------------------------
  // 16) window.VehicleHelper (Arcade Drift Racing, 6-DOF Flight, Tank Derby)
  // -------------------------------------------------------------------------
  window.VehicleHelper = {
    createCarPhysics: function(opts) {
      opts = opts || {};
      var mesh = opts.mesh || { position: { x: 0, y: 0, z: 0 }, rotation: { y: 0 } };
      var maxSpd = typeof opts.maxSpeed === 'number' ? opts.maxSpeed : 42;
      var accel = typeof opts.acceleration === 'number' ? opts.acceleration : 26;
      var driftGrip = typeof opts.driftGrip === 'number' ? opts.driftGrip : 0.92;
      var nitroMult = typeof opts.nitroBoost === 'number' ? opts.nitroBoost : 1.55;
      var speed = 0, nitro = 100, lap = 1, cpIdx = 0;
      var lapStartedAt = performance.now();
      var keys = Object.create(null);

      window.addEventListener('keydown', function(e) { keys[e.code] = true; });
      window.addEventListener('keyup', function(e) { keys[e.code] = false; });

      return {
        getSpeed: function() { return speed; },
        getNitro: function() { return nitro; },
        getLap: function() { return lap; },
        update: function(dt, externalInput) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          var inp = externalInput || {};
          var fwd = (keys.KeyW || keys.ArrowUp || inp.up ? 1 : 0) - (keys.KeyS || keys.ArrowDown || inp.down ? 1 : 0);
          var turn = (keys.KeyA || keys.ArrowLeft || inp.left ? 1 : 0) - (keys.KeyD || keys.ArrowRight || inp.right ? 1 : 0);
          var boosting = Boolean(keys.ShiftLeft || keys.ShiftRight || keys.Space || inp.nitro) && nitro > 2 && fwd > 0;
          var drifting = Boolean(keys.Space || inp.drift) && Math.abs(speed) > 8;

          if (boosting) nitro = Math.max(0, nitro - 30 * stepDt);
          else nitro = Math.min(100, nitro + 12 * stepDt);

          var cap = boosting ? maxSpd * nitroMult : maxSpd;
          if (fwd !== 0) {
            speed += fwd * accel * (boosting ? 1.5 : 1) * stepDt;
          } else {
            speed *= Math.pow(0.96, stepDt * 60);
          }
          speed = Math.max(-maxSpd * 0.45, Math.min(cap, speed));

          var turnRate = (drifting ? 2.65 : 1.95) * (speed >= 0 ? 1 : -1) * Math.min(1, Math.abs(speed) / 8);
          mesh.rotation.y = (mesh.rotation.y || 0) + turn * turnRate * stepDt;

          var heading = mesh.rotation.y + (drifting ? turn * (1 - driftGrip) * 0.6 : 0);
          mesh.position.x -= Math.sin(heading) * speed * stepDt;
          mesh.position.z -= Math.cos(heading) * speed * stepDt;

          if (boosting && opts.scene && window.EffectsHelper && Math.random() < 0.4) {
            window.EffectsHelper.spawnParticles(opts.scene, mesh.position, { count: 2, color: 0x38bdf8, speed: 3, life: 220 });
          }

          if (Array.isArray(opts.checkpoints) && opts.checkpoints.length > 0) {
            var cp = opts.checkpoints[cpIdx];
            var cpPos = cp.position ? cp.position : cp;
            var dx = mesh.position.x - cpPos.x, dz = mesh.position.z - cpPos.z;
            if (dx * dx + dz * dz <= (opts.checkpointRadius || 8) * (opts.checkpointRadius || 8)) {
              cpIdx++;
              if (window.SoundHelper) window.SoundHelper.play('coin');
              if (cpIdx >= opts.checkpoints.length) {
                cpIdx = 0;
                lap++;
                var lapTimeMs = performance.now() - lapStartedAt;
                lapStartedAt = performance.now();
                if (typeof opts.onLap === 'function') opts.onLap(lap, lapTimeMs);
              }
            }
          }
          return { speed: speed, nitro: nitro, drifting: drifting, boosting: boosting, lap: lap, checkpoint: cpIdx };
        }
      };
    },

    createFlightPhysics: function(opts) {
      opts = opts || {};
      var mesh = opts.mesh || { position: { x: 0, y: 12, z: 0 }, rotation: { x: 0, y: 0, z: 0 } };
      var pitchSpd = opts.pitchSpeed || 1.5;
      var rollSpd = opts.rollSpeed || 2.1;
      var thrustSpd = opts.thrust || 28;
      var gearDown = true;
      var speed = thrustSpd * 0.7;
      var keys = Object.create(null);

      window.addEventListener('keydown', function(e) {
        keys[e.code] = true;
        if (e.code === 'KeyG') gearDown = !gearDown;
      });
      window.addEventListener('keyup', function(e) { keys[e.code] = false; });

      return {
        isGearDown: function() { return gearDown; },
        checkLandingGear: function(groundY) {
          var alt = (mesh.position.y || 0) - (groundY || 0);
          return { safe: gearDown && alt < 3 && speed < thrustSpd * 0.85, altitude: alt, gearDown: gearDown };
        },
        update: function(dt) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          var pitch = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
          var roll = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
          var boost = keys.ShiftLeft || keys.ShiftRight;

          mesh.rotation.x = Math.max(-1.1, Math.min(1.1, (mesh.rotation.x || 0) + pitch * pitchSpd * stepDt));
          mesh.rotation.z = Math.max(-1.2, Math.min(1.2, (mesh.rotation.z || 0) + roll * rollSpd * stepDt));
          mesh.rotation.y = (mesh.rotation.y || 0) + (mesh.rotation.z || 0) * 1.15 * stepDt;

          var targetSpd = boost ? thrustSpd * 1.6 : thrustSpd;
          speed += (targetSpd - speed) * Math.min(1, 3 * stepDt);

          mesh.position.x -= Math.sin(mesh.rotation.y) * Math.cos(mesh.rotation.x) * speed * stepDt;
          mesh.position.y += Math.sin(mesh.rotation.x) * speed * stepDt;
          mesh.position.z -= Math.cos(mesh.rotation.y) * Math.cos(mesh.rotation.x) * speed * stepDt;
          if (mesh.position.y < 1.2) mesh.position.y = 1.2;

          return { speed: speed, altitude: mesh.position.y, gearDown: gearDown };
        }
      };
    },

    createDestructibleArena: function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var size = opts.size || 80;
      var props = [];
      if (scene && T) {
        if (window.AssetHelper && typeof window.AssetHelper.createArena === 'function') {
          window.AssetHelper.createArena(scene, { size: size, texture: opts.texture || 'grid' });
        }
        var count = opts.pillarCount || 12;
        for (var i = 0; i < count; i++) {
          var ang = (Math.PI * 2 * i) / count;
          var dist = size * 0.28 + (i % 2) * 8;
          var box = new T.Mesh(
            new T.BoxGeometry(2.4, 2.2, 2.4),
            new T.MeshLambertMaterial({ color: i % 2 === 0 ? 0xf59e0b : 0x38bdf8 })
          );
          box.position.set(Math.cos(ang) * dist, 1.1, Math.sin(ang) * dist);
          box.userData = { hp: 50, maxHp: 50 };
          scene.add(box);
          props.push(box);
        }
      }
      return {
        props: props,
        collideAndRam: function(a, b, spdA, spdB) {
          if (!a || !b || !a.position || !b.position) return false;
          var dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
          var dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
          if (dist < (opts.hitDist || 3.2)) {
            var impulse = Math.max(1.5, (Math.abs(spdA || 10) + Math.abs(spdB || 10)) * 0.14);
            b.position.x += (dx / dist) * impulse;
            b.position.z += (dz / dist) * impulse;
            a.position.x -= (dx / dist) * impulse * 0.5;
            a.position.z -= (dz / dist) * impulse * 0.5;
            if (window.JuiceHelper) window.JuiceHelper.shake(8, 180);
            if (window.SoundHelper) window.SoundHelper.play('hit');
            if (scene && window.EffectsHelper) window.EffectsHelper.spawnParticles(scene, b.position, { count: 14, color: 0xf97316 });
            return true;
          }
          return false;
        }
      };
    }
  };

  // -------------------------------------------------------------------------
  // 17) window.StrategyHelper (Tower Defense, A*, RTS Squads, Auto-Chess)
  // -------------------------------------------------------------------------
  window.StrategyHelper = {
    createGrid: function(opts) {
      opts = opts || {};
      var rows = opts.rows || 10;
      var cols = opts.cols || 12;
      var cell = opts.cellSize || 4;
      var ox = (opts.origin && opts.origin.x) || -(cols * cell) * 0.5;
      var oz = (opts.origin && opts.origin.z) || -(rows * cell) * 0.5;
      var blocked = Object.create(null);

      function toWorld(r, c) {
        return { x: ox + (c + 0.5) * cell, y: 0, z: oz + (r + 0.5) * cell };
      }
      function toCell(wx, wz) {
        return {
          r: Math.max(0, Math.min(rows - 1, Math.floor((wz - oz) / cell))),
          c: Math.max(0, Math.min(cols - 1, Math.floor((wx - ox) / cell)))
        };
      }
      function setBlocked(r, c, val) {
        var key = r + ',' + c;
        if (val) blocked[key] = true; else delete blocked[key];
      }
      function findPath(start, end) {
        var sr = start.r, sc = start.c, er = end.r, ec = end.c;
        var open = [{ r: sr, c: sc, g: 0, f: Math.abs(er - sr) + Math.abs(ec - sc), path: [{ r: sr, c: sc }] }];
        var closed = Object.create(null);
        var dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        while (open.length > 0) {
          open.sort(function(a, b) { return a.f - b.f; });
          var cur = open.shift();
          var ck = cur.r + ',' + cur.c;
          if (cur.r === er && cur.c === ec) return cur.path;
          if (closed[ck]) continue;
          closed[ck] = true;
          for (var i = 0; i < 4; i++) {
            var nr = cur.r + dirs[i][0], nc = cur.c + dirs[i][1];
            var nk = nr + ',' + nc;
            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || closed[nk] || blocked[nk]) continue;
            var ng = cur.g + 1;
            var nh = Math.abs(er - nr) + Math.abs(ec - nc);
            open.push({ r: nr, c: nc, g: ng, f: ng + nh, path: cur.path.concat([{ r: nr, c: nc }]) });
          }
        }
        return [];
      }

      var T = getT();
      if (opts.scene && T) {
        var gw = cols * cell, gh = rows * cell;
        var plane = new T.Mesh(
          new T.PlaneGeometry(gw, gh),
          new T.MeshLambertMaterial({ color: 0x0f172a })
        );
        plane.rotation.x = -Math.PI * 0.5;
        plane.position.set(ox + gw * 0.5, 0.01, oz + gh * 0.5);
        opts.scene.add(plane);
      }

      return { rows: rows, cols: cols, cellSize: cell, toWorld: toWorld, toCell: toCell, setBlocked: setBlocked, findPath: findPath };
    },

    createTowerManager: function(grid, waypoints, opts) {
      opts = opts || {};
      var T = getT();
      var towers = [];
      var enemies = [];
      var gold = typeof opts.gold === 'number' ? opts.gold : 250;
      var wps = Array.isArray(waypoints) ? waypoints : [];

      return {
        towers: towers,
        enemies: enemies,
        getGold: function() { return gold; },
        addGold: function(amt) { gold += amt; return gold; },
        placeTower: function(r, c, spec) {
          spec = spec || {};
          var cost = spec.cost || 50;
          if (gold < cost) return null;
          gold -= cost;
          var pos = grid ? grid.toWorld(r, c) : { x: c * 3, y: 0, z: r * 3 };
          if (grid) grid.setBlocked(r, c, true);
          var mesh = null;
          if (opts.scene && T) {
            mesh = new T.Mesh(
              new T.CylinderGeometry(0.65, 0.9, 2.2, 10),
              new T.MeshLambertMaterial({ color: spec.color || 0x38bdf8 })
            );
            mesh.position.set(pos.x, 1.1, pos.z);
            opts.scene.add(mesh);
          }
          var tw = { r: r, c: c, pos: pos, mesh: mesh, range: spec.range || 14, rate: spec.fireRate || 0.75, damage: spec.damage || 22, cooldown: 0 };
          towers.push(tw);
          if (window.SoundHelper) window.SoundHelper.play('coin');
          return tw;
        },
        spawnEnemy: function(spec) {
          spec = spec || {};
          var start = wps[0] || { x: -18, y: 0, z: 0 };
          var mesh = null;
          if (opts.scene && T) {
            mesh = new T.Mesh(
              new T.BoxGeometry(1.3, 1.4, 1.3),
              new T.MeshLambertMaterial({ color: spec.color || 0xef4444 })
            );
            mesh.position.set(start.x, 0.7, start.z);
            opts.scene.add(mesh);
          }
          var en = { mesh: mesh, pos: { x: start.x, y: 0.7, z: start.z }, wpIdx: 1, hp: spec.hp || 60, speed: spec.speed || 6, reward: spec.reward || 25 };
          enemies.push(en);
          return en;
        },
        update: function(dt) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          for (var i = enemies.length - 1; i >= 0; i--) {
            var e = enemies[i];
            if (e.hp <= 0) {
              gold += e.reward;
              if (e.mesh && opts.scene) opts.scene.remove(e.mesh);
              enemies.splice(i, 1);
              if (typeof opts.onKill === 'function') opts.onKill(e);
              continue;
            }
            var targetWp = wps[e.wpIdx];
            if (!targetWp) {
              if (e.mesh && opts.scene) opts.scene.remove(e.mesh);
              enemies.splice(i, 1);
              if (typeof opts.onLeak === 'function') opts.onLeak(e);
              continue;
            }
            var dx = targetWp.x - e.pos.x, dz = targetWp.z - e.pos.z;
            var dist = Math.sqrt(dx * dx + dz * dz);
            if (dist < 0.45) {
              e.wpIdx++;
            } else {
              e.pos.x += (dx / dist) * e.speed * stepDt;
              e.pos.z += (dz / dist) * e.speed * stepDt;
              if (e.mesh) e.mesh.position.set(e.pos.x, e.pos.y, e.pos.z);
            }
          }
          for (var t = 0; t < towers.length; t++) {
            var tw = towers[t];
            tw.cooldown -= stepDt;
            if (tw.cooldown <= 0 && enemies.length > 0) {
              for (var k = 0; k < enemies.length; k++) {
                var en = enemies[k];
                var d = Math.hypot(en.pos.x - tw.pos.x, en.pos.z - tw.pos.z);
                if (d <= tw.range) {
                  en.hp -= tw.damage;
                  tw.cooldown = tw.rate;
                  if (window.SoundHelper) window.SoundHelper.play('laser', { volume: 0.08 });
                  if (opts.scene && window.EffectsHelper) {
                    window.EffectsHelper.spawnParticles(opts.scene, en.pos, { count: 6, color: 0x38bdf8, speed: 4 });
                  }
                  break;
                }
              }
            }
          }
        }
      };
    },

    createSquadController: function(units, opts) {
      opts = opts || {};
      var selected = [];
      return {
        selectAll: function() { selected = units.slice(); return selected; },
        selectBox: function(minX, minZ, maxX, maxZ) {
          selected = units.filter(function(u) {
            var p = u.position || u;
            return p.x >= minX && p.x <= maxX && p.z >= minZ && p.z <= maxZ;
          });
          if (typeof opts.onSelect === 'function') opts.onSelect(selected);
          return selected;
        },
        moveTo: function(targetPos) {
          var count = selected.length;
          for (var i = 0; i < count; i++) {
            var u = selected[i];
            var offX = ((i % 3) - 1) * 2.2;
            var offZ = (Math.floor(i / 3) - 0.5) * 2.2;
            u.userData = u.userData || {};
            u.userData.__moveTarget = { x: targetPos.x + offX, z: targetPos.z + offZ };
          }
        },
        update: function(dt) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          for (var i = 0; i < units.length; i++) {
            var u = units[i];
            var mt = u.userData && u.userData.__moveTarget;
            if (!mt || !u.position) continue;
            var dx = mt.x - u.position.x, dz = mt.z - u.position.z;
            var dist = Math.sqrt(dx * dx + dz * dz);
            if (dist < 0.25) {
              u.userData.__moveTarget = null;
            } else {
              var spd = (u.userData && u.userData.speed) || 7;
              u.position.x += (dx / dist) * spd * stepDt;
              u.position.z += (dz / dist) * spd * stepDt;
            }
          }
        }
      };
    },

    createAutoChessBoard: function(rows, cols, opts) {
      opts = opts || {};
      var board = [];
      for (var r = 0; r < (rows || 4); r++) {
        board[r] = new Array(cols || 6).fill(null);
      }
      var bench = [];
      return {
        board: board,
        bench: bench,
        addToBench: function(unit) { bench.push(unit); return bench; },
        placeUnit: function(unit, r, c) {
          if (board[r] && c >= 0 && c < board[r].length) {
            board[r][c] = unit;
            return true;
          }
          return false;
        },
        getSynergies: function() {
          var counts = Object.create(null);
          for (var r = 0; r < board.length; r++) {
            for (var c = 0; c < board[r].length; c++) {
              var u = board[r][c];
              if (u && Array.isArray(u.traits)) {
                for (var t = 0; t < u.traits.length; t++) {
                  var tr = u.traits[t];
                  counts[tr] = (counts[tr] || 0) + 1;
                }
              }
            }
          }
          return counts;
        },
        runCombatStep: function(dt, allies, enemies) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          function tickTeam(team, foes) {
            for (var i = team.length - 1; i >= 0; i--) {
              var u = team[i];
              if (!u || u.hp <= 0 || !foes.length) continue;
              var tgt = foes[0];
              var dx = tgt.x - u.x, dz = tgt.z - u.z;
              var dist = Math.hypot(dx, dz) || 0.001;
              if (dist > (u.range || 1.6)) {
                u.x += (dx / dist) * (u.speed || 3.5) * stepDt;
                u.z += (dz / dist) * (u.speed || 3.5) * stepDt;
              } else {
                u.cd = (u.cd || 0) - stepDt;
                if (u.cd <= 0) {
                  tgt.hp -= (u.atk || 15);
                  u.cd = u.rate || 0.8;
                }
              }
            }
          }
          tickTeam(allies, enemies);
          tickTeam(enemies, allies);
          for (var a = allies.length - 1; a >= 0; a--) if (allies[a].hp <= 0) allies.splice(a, 1);
          for (var b = enemies.length - 1; b >= 0; b--) if (enemies[b].hp <= 0) enemies.splice(b, 1);
        }
      };
    }
  };

  // -------------------------------------------------------------------------
  // 18) Extend window.StoryHelper with Inventory, XP & Roguelike Cards
  // -------------------------------------------------------------------------
  if (window.StoryHelper) {
    window.StoryHelper.createInventory = function(opts) {
      opts = opts || {};
      var maxSlots = opts.slots || 12;
      var items = [];
      var equipped = Object.create(null);
      var xp = 0, level = 1, maxXp = opts.maxXp || 100;

      return {
        items: items,
        equipped: equipped,
        getLevel: function() { return level; },
        getXp: function() { return { xp: xp, maxXp: maxXp, level: level }; },
        addItem: function(item) {
          if (items.length >= maxSlots) return false;
          items.push(item);
          if (window.SoundHelper) window.SoundHelper.play('coin');
          return true;
        },
        equipItem: function(idxOrName) {
          var item = typeof idxOrName === 'number' ? items[idxOrName] : items.find(function(it) { return it && it.name === idxOrName; });
          if (!item) return null;
          equipped[item.slot || 'weapon'] = item;
          if (typeof opts.onEquip === 'function') opts.onEquip(item, equipped);
          return item;
        },
        getStats: function() {
          var stats = { atk: 0, def: 0, spd: 0 };
          var keys = Object.keys(equipped);
          for (var i = 0; i < keys.length; i++) {
            var it = equipped[keys[i]];
            if (!it) continue;
            stats.atk += it.atk || 0;
            stats.def += it.def || 0;
            stats.spd += it.spd || 0;
          }
          return stats;
        },
        addXp: function(amt) {
          xp += amt || 0;
          while (xp >= maxXp) {
            xp -= maxXp;
            level++;
            maxXp = Math.round(maxXp * 1.35);
            if (window.SoundHelper) window.SoundHelper.play('win');
            if (window.GameHelper) window.GameHelper.showToast('LEVEL UP! Level ' + level, 'success');
            if (typeof opts.onLevelUp === 'function') opts.onLevelUp(level);
          }
          return { xp: xp, maxXp: maxXp, level: level };
        }
      };
    };

    window.StoryHelper.showRoguelikeCards = function(cards, onPick) {
      var list = Array.isArray(cards) ? cards.slice(0, 3) : [];
      var existing = document.getElementById('__endlock_roguelike_cards__');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

      var overlay = document.createElement('div');
      overlay.id = '__endlock_roguelike_cards__';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:9992;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:20px;background:rgba(2,6,23,0.78);backdrop-filter:blur(8px);font-family:Inter,system-ui,sans-serif;';

      var heading = document.createElement('h2');
      heading.textContent = 'Choose Your Power-Up';
      heading.style.cssText = 'margin:0;color:#f8fafc;font-size:22px;font-weight:800;letter-spacing:-0.02em;';
      overlay.appendChild(heading);

      var row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;gap:14px;max-width:820px;width:100%;';

      list.forEach(function(card, idx) {
        var cEl = document.createElement('button');
        cEl.type = 'button';
        cEl.style.cssText = 'flex:1 1 220px;max-width:250px;text-align:left;padding:18px;border-radius:16px;border:1px solid rgba(56,189,248,0.45);background:linear-gradient(180deg,rgba(30,41,59,0.96),rgba(15,23,42,0.98));color:#f8fafc;cursor:pointer;transition:transform 140ms ease,border-color 140ms ease;box-shadow:0 16px 36px rgba(0,0,0,0.45);';
        cEl.onmouseenter = function() { cEl.style.transform = 'translateY(-4px) scale(1.02)'; cEl.style.borderColor = '#38bdf8'; };
        cEl.onmouseleave = function() { cEl.style.transform = ''; cEl.style.borderColor = 'rgba(56,189,248,0.45)'; };
        var title = (card && (card.title || card.name)) || ('Upgrade #' + (idx + 1));
        var desc = (card && (card.description || card.desc)) || '';
        var tag = (card && card.rarity) || 'RARE';
        cEl.innerHTML =
          '<div style="display:inline-block;padding:3px 9px;border-radius:999px;background:rgba(79,70,229,0.35);color:#a5b4fc;font-size:10px;font-weight:800;margin-bottom:10px;">' + String(tag).replace(/</g, '&lt;') + '</div>' +
          '<div style="font-size:16px;font-weight:800;margin-bottom:6px;color:#fff;">' + String(title).replace(/</g, '&lt;') + '</div>' +
          '<div style="font-size:12.5px;line-height:1.5;color:#cbd5e1;">' + String(desc).replace(/</g, '&lt;') + '</div>';
        cEl.onclick = function() {
          if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
          if (window.SoundHelper) window.SoundHelper.play('coin');
          if (typeof onPick === 'function') onPick(card, idx);
        };
        row.appendChild(cEl);
      });

      overlay.appendChild(row);
      (document.body || document.documentElement).appendChild(overlay);
      return overlay;
    };
  }

  // -------------------------------------------------------------------------
  // 19) window.VoxelHelper & window.WorldHelper
  // -------------------------------------------------------------------------
  window.VoxelHelper = {
    createWorld: function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var blocks = Object.create(null);
      var matCache = Object.create(null);
      var sharedGeo = T ? new T.BoxGeometry(1, 1, 1) : null;
      var palette = {
        grass: 0x22c55e,
        dirt: 0x92400e,
        stone: 0x64748b,
        wood: 0xb45309,
        glass: 0x38bdf8,
        neon: 0xa855f7,
        gold: 0xfacc15
      };

      function getMat(type) {
        if (!T) return null;
        var key = String(type || 'grass').toLowerCase();
        if (!matCache[key]) {
          matCache[key] = new T.MeshLambertMaterial({
            color: palette[key] || 0x38bdf8,
            transparent: key === 'glass',
            opacity: key === 'glass' ? 0.65 : 1
          });
        }
        return matCache[key];
      }

      function placeBlock(x, y, z, type) {
        var bx = Math.round(x), by = Math.round(y), bz = Math.round(z);
        var key = bx + ',' + by + ',' + bz;
        if (blocks[key]) return blocks[key];
        var mesh = null;
        if (scene && T && sharedGeo) {
          mesh = new T.Mesh(sharedGeo, getMat(type));
          mesh.position.set(bx, by, bz);
          mesh.userData = { voxelKey: key, blockType: type || 'grass' };
          scene.add(mesh);
        }
        blocks[key] = { x: bx, y: by, z: bz, type: type || 'grass', mesh: mesh };
        return blocks[key];
      }

      function removeBlock(x, y, z) {
        var key = Math.round(x) + ',' + Math.round(y) + ',' + Math.round(z);
        var existing = blocks[key];
        if (!existing) return false;
        if (existing.mesh && scene) scene.remove(existing.mesh);
        delete blocks[key];
        return true;
      }

      var size = Math.min(18, opts.size || 12);
      var half = Math.floor(size * 0.5);
      if (opts.generateFloor !== false) {
        for (var vx = -half; vx <= half; vx++) {
          for (var vz = -half; vz <= half; vz++) {
            placeBlock(vx, 0, vz, (Math.abs(vx) + Math.abs(vz)) % 5 === 0 ? 'stone' : 'grass');
          }
        }
      }

      var api = {
        blocks: blocks,
        placeBlock: placeBlock,
        removeBlock: removeBlock,
        getBlock: function(x, y, z) { return blocks[Math.round(x) + ',' + Math.round(y) + ',' + Math.round(z)] || null; },
        raycastTarget: function(camera, maxDist) {
          if (!T || !camera || !scene) return null;
          var rc = new T.Raycaster();
          rc.setFromCamera({ x: 0, y: 0 }, camera);
          rc.far = maxDist || 12;
          var meshes = [];
          var keys = Object.keys(blocks);
          for (var i = 0; i < keys.length; i++) {
            if (blocks[keys[i]].mesh) meshes.push(blocks[keys[i]].mesh);
          }
          var hits = rc.intersectObjects(meshes, false);
          if (!hits.length) return null;
          var h = hits[0];
          var p = h.object.position;
          var n = h.face ? h.face.normal : { x: 0, y: 1, z: 0 };
          return {
            hitPos: { x: p.x, y: p.y, z: p.z },
            placePos: { x: Math.round(p.x + n.x), y: Math.round(p.y + n.y), z: Math.round(p.z + n.z) },
            mesh: h.object
          };
        }
      };
      window.VoxelHelper._activeWorld = api;
      return api;
    },
    placeBlock: function(x, y, z, type) { return window.VoxelHelper._activeWorld ? window.VoxelHelper._activeWorld.placeBlock(x, y, z, type) : null; },
    removeBlock: function(x, y, z) { return window.VoxelHelper._activeWorld ? window.VoxelHelper._activeWorld.removeBlock(x, y, z) : false; },
    getBlock: function(x, y, z) { return window.VoxelHelper._activeWorld ? window.VoxelHelper._activeWorld.getBlock(x, y, z) : null; },
    raycastTarget: function(camera, maxDist) { return window.VoxelHelper._activeWorld ? window.VoxelHelper._activeWorld.raycastTarget(camera, maxDist) : null; },
    initHotbar: function(types, onSelect) {
      var list = Array.isArray(types) && types.length ? types.slice(0, 7) : ['grass', 'dirt', 'stone', 'wood', 'glass', 'neon', 'gold'];
      var selectedIdx = 0;
      var old = document.getElementById('__endlock_voxel_hotbar__');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var bar = document.createElement('div');
      bar.id = '__endlock_voxel_hotbar__';
      bar.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9950;display:flex;gap:6px;padding:6px 8px;border-radius:14px;background:rgba(15,23,42,0.85);border:1px solid rgba(255,255,255,0.16);backdrop-filter:blur(8px);';
      var btns = [];
      function select(idx) {
        selectedIdx = Math.max(0, Math.min(list.length - 1, idx));
        for (var i = 0; i < btns.length; i++) {
          btns[i].style.borderColor = i === selectedIdx ? '#38bdf8' : 'rgba(255,255,255,0.14)';
          btns[i].style.background = i === selectedIdx ? 'rgba(56,189,248,0.24)' : 'rgba(30,41,59,0.8)';
        }
        if (typeof onSelect === 'function') onSelect(list[selectedIdx], selectedIdx);
      }
      list.forEach(function(tp, idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = (idx + 1) + ' ' + tp;
        b.style.cssText = 'padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(30,41,59,0.8);color:#f8fafc;font-size:11px;font-weight:700;cursor:pointer;text-transform:capitalize;';
        b.onclick = function() { select(idx); };
        btns.push(b);
        bar.appendChild(b);
      });
      (document.body || document.documentElement).appendChild(bar);
      select(0);
      window.addEventListener('keydown', function(e) {
        var num = parseInt(e.key, 10);
        if (num >= 1 && num <= list.length) select(num - 1);
      });
      return { getSelected: function() { return list[selectedIdx]; }, select: select };
    }
  };

  window.WorldHelper = {
    createOpenWorld: function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var theme = opts.theme || 'cyberpunk';
      if (window.AssetHelper) {
        window.AssetHelper.setSkybox(scene, theme);
        window.AssetHelper.createArena(scene, {
          size: opts.size || 160,
          texture: theme === 'forest' ? 'grass' : theme === 'cyberpunk' ? 'road' : 'grid'
        });
        for (var i = 0; i < (opts.landmarkCount || 14); i++) {
          var ang = (Math.PI * 2 * i) / (opts.landmarkCount || 14);
          var r = 24 + (i % 3) * 16;
          if (theme === 'forest') {
            window.AssetHelper.createTree(scene, { x: Math.cos(ang) * r, z: Math.sin(ang) * r, scale: 1 + (i % 2) * 0.4 });
          } else if (T) {
            var h = 6 + (i % 4) * 5;
            var bldg = new T.Mesh(
              new T.BoxGeometry(5, h, 5),
              new T.MeshLambertMaterial({ color: i % 2 === 0 ? 0x1e293b : 0x334155 })
            );
            bldg.position.set(Math.cos(ang) * r, h * 0.5, Math.sin(ang) * r);
            scene.add(bldg);
          }
        }
      }
      return { theme: theme };
    },
    bindVehicleToggle: function(player, vehicle, opts) {
      opts = opts || {};
      var inVehicle = false;
      var key = (opts.key || 'KeyF').toUpperCase();
      function toggle() {
        inVehicle = !inVehicle;
        if (player && typeof player.visible === 'boolean') player.visible = !inVehicle;
        if (!inVehicle && player && vehicle && player.position && vehicle.position) {
          player.position.set(vehicle.position.x + 2.6, vehicle.position.y || 0, vehicle.position.z);
        }
        if (window.SoundHelper) window.SoundHelper.play('jump');
        if (typeof opts.onToggle === 'function') opts.onToggle(inVehicle);
      }
      window.addEventListener('keydown', function(e) {
        if (String(e.code || '').toUpperCase() === key) toggle();
      });
      return { isInVehicle: function() { return inVehicle; }, toggle: toggle };
    },
    addWaypoint: function(scene, pos, opts) {
      opts = opts || {};
      var T = getT();
      if (!scene || !T || !pos) return null;
      var beam = new T.Mesh(
        new T.CylinderGeometry(0.35, 0.35, 36, 12),
        new T.MeshBasicMaterial({ color: opts.color || 0x38bdf8, transparent: true, opacity: 0.42 })
      );
      beam.position.set(pos.x || 0, 18, pos.z || 0);
      scene.add(beam);
      return beam;
    },
    updateDayNight: function(scene, dt, opts) {
      opts = opts || {};
      if (!scene) return 0;
      scene.userData = scene.userData || {};
      var dur = opts.dayLengthSec || 60;
      var phase = ((scene.userData.__dayPhase || 0.25) + (dt || 0.016) / dur) % 1;
      scene.userData.__dayPhase = phase;
      var sunAngle = phase * Math.PI * 2;
      var brightness = Math.max(0.18, Math.sin(sunAngle) * 0.5 + 0.55);
      if (typeof scene.traverse === 'function') {
        scene.traverse(function(obj) {
          if (obj && obj.isDirectionalLight) {
            obj.intensity = brightness * 1.1;
            obj.position.set(Math.cos(sunAngle) * 40, Math.sin(sunAngle) * 45 + 10, 20);
          }
        });
      }
      return phase;
    },
    createSurvivalMeters: function(initial) {
      var state = Object.assign({ hunger: 100, stamina: 100, wood: 0, stone: 0 }, initial || {});
      return {
        state: state,
        addResource: function(key, amt) {
          state[key] = Math.max(0, (state[key] || 0) + (amt || 0));
          return state[key];
        },
        craft: function(costs, onDone) {
          var keys = Object.keys(costs || {});
          for (var i = 0; i < keys.length; i++) {
            if ((state[keys[i]] || 0) < costs[keys[i]]) return false;
          }
          for (var j = 0; j < keys.length; j++) state[keys[j]] -= costs[keys[j]];
          if (window.SoundHelper) window.SoundHelper.play('coin');
          if (typeof onDone === 'function') onDone(state);
          return true;
        }
      };
    },
    createPhysicsRagdollOrJoints: function(scene, parts, opts) {
      opts = opts || {};
      var items = (Array.isArray(parts) ? parts : []).map(function(m) {
        return { mesh: m, vx: 0, vy: 0, vz: 0, broken: false };
      });
      return {
        items: items,
        applyImpulse: function(origin, force) {
          var f = force || 18;
          for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it.mesh || !it.mesh.position) continue;
            var dx = it.mesh.position.x - origin.x;
            var dy = it.mesh.position.y - origin.y;
            var dz = it.mesh.position.z - origin.z;
            var dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.2;
            if (dist < (opts.blastRadius || 8)) {
              it.broken = true;
              var mag = f * (1 - dist / (opts.blastRadius || 8));
              it.vx += (dx / dist) * mag;
              it.vy += Math.abs(dy / dist) * mag + 4;
              it.vz += (dz / dist) * mag;
            }
          }
          if (window.SoundHelper) window.SoundHelper.play('explosion');
        },
        update: function(dt) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it.broken || !it.mesh) continue;
            it.vy -= 22 * stepDt;
            it.mesh.position.x += it.vx * stepDt;
            it.mesh.position.y += it.vy * stepDt;
            it.mesh.position.z += it.vz * stepDt;
            it.mesh.rotation.x += it.vx * 0.2 * stepDt;
            it.mesh.rotation.z += it.vz * 0.2 * stepDt;
            if (it.mesh.position.y < 0.4) {
              it.mesh.position.y = 0.4;
              it.vy *= -0.35;
              it.vx *= 0.8;
              it.vz *= 0.8;
            }
          }
        }
      };
    }
  };

  // -------------------------------------------------------------------------
  // 20) window.PuzzleHelper (Match-3, 2048, Sokoban, Falling Blocks, Slingshot, Maze)
  // -------------------------------------------------------------------------
  window.PuzzleHelper = {
    createTileGrid: function(opts) {
      opts = opts || {};
      var rows = opts.rows || (opts.mode === 'merge2048' ? 4 : 8);
      var cols = opts.cols || (opts.mode === 'merge2048' ? 4 : 8);
      var types = opts.types || 6;
      var mode = opts.mode || 'match3';
      var grid = [];
      var score = 0;
      var history = [];

      for (var r = 0; r < rows; r++) {
        grid[r] = [];
        for (var c = 0; c < cols; c++) {
          grid[r][c] = mode === 'match3' ? Math.floor(Math.random() * types) : 0;
        }
      }
      if (mode === 'merge2048') {
        grid[Math.floor(Math.random() * rows)][Math.floor(Math.random() * cols)] = 2;
        grid[Math.floor(Math.random() * rows)][Math.floor(Math.random() * cols)] = 2;
      }

      return {
        grid: grid,
        getScore: function() { return score; },
        swap: function(r1, c1, r2, c2) {
          var tmp = grid[r1][c1];
          grid[r1][c1] = grid[r2][c2];
          grid[r2][c2] = tmp;
          return grid;
        },
        findMatches: function() {
          var matched = Object.create(null);
          for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols - 2; c++) {
              var v = grid[r][c];
              if (v !== null && v === grid[r][c + 1] && v === grid[r][c + 2]) {
                matched[r + ',' + c] = matched[r + ',' + (c + 1)] = matched[r + ',' + (c + 2)] = true;
              }
            }
          }
          for (var c2 = 0; c2 < cols; c2++) {
            for (var r2 = 0; r2 < rows - 2; r2++) {
              var v2 = grid[r2][c2];
              if (v2 !== null && v2 === grid[r2 + 1][c2] && v2 === grid[r2 + 2][c2]) {
                matched[r2 + ',' + c2] = matched[(r2 + 1) + ',' + c2] = matched[(r2 + 2) + ',' + c2] = true;
              }
            }
          }
          return Object.keys(matched).map(function(k) {
            var p = k.split(',');
            return { r: Number(p[0]), c: Number(p[1]) };
          });
        },
        cascade: function() {
          var matches = this.findMatches();
          if (!matches.length) return 0;
          score += matches.length * 10;
          for (var i = 0; i < matches.length; i++) grid[matches[i].r][matches[i].c] = null;
          for (var c = 0; c < cols; c++) {
            var writeR = rows - 1;
            for (var r = rows - 1; r >= 0; r--) {
              if (grid[r][c] !== null) { grid[writeR][c] = grid[r][c]; writeR--; }
            }
            while (writeR >= 0) { grid[writeR][c] = Math.floor(Math.random() * types); writeR--; }
          }
          if (window.SoundHelper) window.SoundHelper.play('coin');
          return matches.length;
        },
        move2048: function(dir) {
          history.push(JSON.stringify(grid));
          function slide(line) {
            var nums = line.filter(function(n) { return n > 0; });
            for (var i = 0; i < nums.length - 1; i++) {
              if (nums[i] === nums[i + 1]) {
                nums[i] *= 2;
                score += nums[i];
                nums.splice(i + 1, 1);
              }
            }
            while (nums.length < line.length) nums.push(0);
            return nums;
          }
          for (var i = 0; i < rows; i++) {
            if (dir === 'left') grid[i] = slide(grid[i]);
            else if (dir === 'right') grid[i] = slide(grid[i].slice().reverse()).reverse();
          }
          if (dir === 'up' || dir === 'down') {
            for (var c = 0; c < cols; c++) {
              var col = [];
              for (var r = 0; r < rows; r++) col.push(grid[r][c]);
              var nextCol = dir === 'up' ? slide(col) : slide(col.reverse()).reverse();
              for (var r2 = 0; r2 < rows; r2++) grid[r2][c] = nextCol[r2];
            }
          }
          var empties = [];
          for (var er = 0; er < rows; er++) for (var ec = 0; ec < cols; ec++) if (!grid[er][ec]) empties.push([er, ec]);
          if (empties.length) {
            var pick = empties[Math.floor(Math.random() * empties.length)];
            grid[pick[0]][pick[1]] = Math.random() < 0.9 ? 2 : 4;
          }
          return { grid: grid, score: score };
        },
        undo: function() {
          if (!history.length) return false;
          grid = JSON.parse(history.pop());
          return true;
        }
      };
    },

    createFallingBoard: function(opts) {
      opts = opts || {};
      var cols = opts.cols || 10, rows = opts.rows || 20;
      var board = [];
      for (var r = 0; r < rows; r++) board[r] = new Array(cols).fill(0);
      var shapes = [
        [[1,1,1,1]],
        [[1,1],[1,1]],
        [[0,1,0],[1,1,1]],
        [[1,0,0],[1,1,1]],
        [[0,0,1],[1,1,1]],
        [[0,1,1],[1,1,0]],
        [[1,1,0],[0,1,1]]
      ];
      var active = null;
      function spawn() {
        var s = shapes[Math.floor(Math.random() * shapes.length)];
        active = { shape: s, x: Math.floor((cols - s[0].length) * 0.5), y: 0, color: 1 + Math.floor(Math.random() * 6) };
        return !collides(active.x, active.y, active.shape);
      }
      function collides(nx, ny, shape) {
        for (var r = 0; r < shape.length; r++) {
          for (var c = 0; c < shape[r].length; c++) {
            if (!shape[r][c]) continue;
            var bx = nx + c, by = ny + r;
            if (bx < 0 || bx >= cols || by >= rows || (by >= 0 && board[by][bx])) return true;
          }
        }
        return false;
      }
      function clearLines() {
        var cleared = 0;
        for (var r = rows - 1; r >= 0; r--) {
          if (board[r].every(function(v) { return v !== 0; })) {
            board.splice(r, 1);
            board.unshift(new Array(cols).fill(0));
            cleared++;
            r++;
          }
        }
        if (cleared > 0 && window.SoundHelper) window.SoundHelper.play('coin');
        return cleared;
      }
      spawn();
      return {
        board: board,
        getActive: function() { return active; },
        move: function(dx, dy) {
          if (!active) return false;
          if (!collides(active.x + dx, active.y + dy, active.shape)) { active.x += dx; active.y += dy; return true; }
          return false;
        },
        rotate: function() {
          if (!active) return false;
          var s = active.shape;
          var rot = s[0].map(function(_, idx) { return s.map(function(row) { return row[idx]; }).reverse(); });
          if (!collides(active.x, active.y, rot)) { active.shape = rot; return true; }
          return false;
        },
        getGhostY: function() {
          if (!active) return 0;
          var gy = active.y;
          while (!collides(active.x, gy + 1, active.shape)) gy++;
          return gy;
        },
        lockAndClear: function() {
          if (!active) return { lines: 0, gameOver: false };
          for (var r = 0; r < active.shape.length; r++) {
            for (var c = 0; c < active.shape[r].length; c++) {
              if (active.shape[r][c] && active.y + r >= 0) board[active.y + r][active.x + c] = active.color;
            }
          }
          var lines = clearLines();
          var ok = spawn();
          return { lines: lines, gameOver: !ok };
        }
      };
    },

    createSlingshot: function(anchor, projectile, opts) {
      opts = opts || {};
      var maxPull = opts.maxPull || 120;
      var power = opts.power || 7.5;
      return {
        getTrajectoryPoints: function(pullX, pullY, steps, stepDt, gravity) {
          var dx = anchor.x - pullX, dy = anchor.y - pullY;
          var len = Math.hypot(dx, dy) || 1;
          var clamped = Math.min(maxPull, len);
          var vx = (dx / len) * clamped * power;
          var vy = (dy / len) * clamped * power;
          var g = typeof gravity === 'number' ? gravity : 580;
          var pts = [];
          var s = steps || 12, dt = stepDt || 0.045;
          for (var i = 1; i <= s; i++) {
            var t = i * dt;
            pts.push({ x: anchor.x + vx * t, y: anchor.y + vy * t + 0.5 * g * t * t });
          }
          return { vx: vx, vy: vy, points: pts };
        },
        launch: function(pullX, pullY) {
          var calc = this.getTrajectoryPoints(pullX, pullY);
          if (projectile) { projectile.vx = calc.vx; projectile.vy = calc.vy; }
          if (window.SoundHelper) window.SoundHelper.play('jump');
          return calc;
        }
      };
    },

    generateMaze: function(rows, cols) {
      var R = rows || 15, C = cols || 15;
      var grid = [];
      for (var r = 0; r < R; r++) grid[r] = new Array(C).fill(1);
      var stack = [{ r: 1, c: 1 }];
      grid[1][1] = 0;
      var dirs = [[0,2],[0,-2],[2,0],[-2,0]];
      while (stack.length) {
        var cur = stack[stack.length - 1];
        var nexts = [];
        for (var i = 0; i < 4; i++) {
          var nr = cur.r + dirs[i][0], nc = cur.c + dirs[i][1];
          if (nr > 0 && nr < R - 1 && nc > 0 && nc < C - 1 && grid[nr][nc] === 1) {
            nexts.push({ nr: nr, nc: nc, mr: cur.r + dirs[i][0] * 0.5, mc: cur.c + dirs[i][1] * 0.5 });
          }
        }
        if (nexts.length) {
          var pick = nexts[Math.floor(Math.random() * nexts.length)];
          grid[pick.mr][pick.mc] = 0;
          grid[pick.nr][pick.nc] = 0;
          stack.push({ r: pick.nr, c: pick.nc });
        } else {
          stack.pop();
        }
      }
      return {
        grid: grid,
        start: { r: 1, c: 1 },
        exit: { r: R - 2, c: C - 2 },
        isWall: function(r, c) { return !grid[r] || grid[r][c] === 1; }
      };
    }
  };

  // -------------------------------------------------------------------------
  // 21) window.TycoonHelper (Idle Economy, Big Numbers, Prestige, Farm/City Zones)
  // -------------------------------------------------------------------------
  window.TycoonHelper = {
    formatNumber: function(num) {
      var n = Number(num) || 0;
      var units = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
      var idx = 0;
      while (Math.abs(n) >= 1000 && idx < units.length - 1) { n /= 1000; idx++; }
      return idx === 0 ? String(Math.floor(n)) : n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2) + units[idx];
    },
    createEconomy: function(opts) {
      opts = opts || {};
      var balance = typeof opts.startBalance === 'number' ? opts.startBalance : 50;
      var incomePerSec = typeof opts.incomePerSec === 'number' ? opts.incomePerSec : 1;
      var prestigeMult = typeof opts.prestigeMultiplier === 'number' ? opts.prestigeMultiplier : 1;
      var upgrades = Object.create(null);

      return {
        getBalance: function() { return balance; },
        getFormattedBalance: function() { return window.TycoonHelper.formatNumber(balance); },
        getIncomePerSec: function() { return incomePerSec * prestigeMult; },
        add: function(amt) { balance += amt || 0; return balance; },
        tick: function(dt) {
          balance += incomePerSec * prestigeMult * Math.max(0, dt || 0.016);
          return balance;
        },
        buyUpgrade: function(id, baseCost, growth, incomeBonus) {
          var lvl = upgrades[id] || 0;
          var cost = Math.round((baseCost || 25) * Math.pow(growth || 1.15, lvl));
          if (balance < cost) return { bought: false, cost: cost, level: lvl };
          balance -= cost;
          upgrades[id] = lvl + 1;
          incomePerSec += (incomeBonus || 2);
          if (window.SoundHelper) window.SoundHelper.play('coin');
          return { bought: true, cost: Math.round((baseCost || 25) * Math.pow(growth || 1.15, lvl + 1)), level: lvl + 1 };
        },
        prestige: function(threshold) {
          var minReq = threshold || 10000;
          if (balance < minReq) return { reset: false, multiplier: prestigeMult };
          prestigeMult += Math.max(0.5, Math.floor(balance / minReq) * 0.5);
          balance = opts.startBalance || 50;
          incomePerSec = opts.incomePerSec || 1;
          upgrades = Object.create(null);
          if (window.SoundHelper) window.SoundHelper.play('win');
          return { reset: true, multiplier: prestigeMult };
        }
      };
    },
    createZoneGrid: function(rows, cols, opts) {
      opts = opts || {};
      var R = rows || 6, C = cols || 6;
      var plots = [];
      for (var r = 0; r < R; r++) {
        plots[r] = [];
        for (var c = 0; c < C; c++) plots[r][c] = { type: null, progress: 0, growthTime: 8, ready: false, watered: false };
      }
      return {
        plots: plots,
        placeZone: function(r, c, type, growthTime) {
          if (!plots[r] || !plots[r][c]) return false;
          plots[r][c] = { type: type || 'crop', progress: 0, growthTime: growthTime || 8, ready: false, watered: false };
          if (window.SoundHelper) window.SoundHelper.play('coin');
          return true;
        },
        water: function(r, c) {
          if (plots[r] && plots[r][c]) { plots[r][c].watered = true; return true; }
          return false;
        },
        harvest: function(r, c) {
          var p = plots[r] && plots[r][c];
          if (!p || !p.ready) return null;
          var kind = p.type;
          plots[r][c] = { type: null, progress: 0, growthTime: 8, ready: false, watered: false };
          if (window.SoundHelper) window.SoundHelper.play('coin');
          if (typeof opts.onHarvest === 'function') opts.onHarvest(kind, r, c);
          return kind;
        },
        update: function(dt) {
          var stepDt = Math.max(0, dt || 0.016);
          for (var r = 0; r < R; r++) {
            for (var c = 0; c < C; c++) {
              var p = plots[r][c];
              if (p.type && !p.ready) {
                p.progress += stepDt * (p.watered ? 1.8 : 1);
                if (p.progress >= p.growthTime) p.ready = true;
              }
            }
          }
        },
        getHappiness: function() {
          var active = 0, watered = 0;
          for (var r = 0; r < R; r++) {
            for (var c = 0; c < C; c++) {
              if (plots[r][c].type) { active++; if (plots[r][c].watered) watered++; }
            }
          }
          return active ? Math.round((watered / active) * 40 + 60) : 85;
        }
      };
    }
  };

  // -------------------------------------------------------------------------
  // 22) window.SportsHelper, window.RhythmHelper & window.PartyHelper
  // -------------------------------------------------------------------------
  window.SportsHelper = {
    createStadium: function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var w = opts.width || 44, len = opts.length || 72;
      if (scene && T) {
        if (window.AssetHelper) window.AssetHelper.setSkybox(scene, opts.skybox || 'sunset');
        var pitch = new T.Mesh(
          new T.PlaneGeometry(w, len),
          new T.MeshLambertMaterial({ color: 0x16a34a })
        );
        pitch.rotation.x = -Math.PI * 0.5;
        pitch.receiveShadow = true;
        scene.add(pitch);
        function makeGoal(zPos) {
          var g = new T.Group();
          var postMat = new T.MeshLambertMaterial({ color: 0xffffff });
          var p1 = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 3.2, 10), postMat);
          p1.position.set(-4.2, 1.6, 0);
          var p2 = p1.clone(); p2.position.set(4.2, 1.6, 0);
          var bar = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 8.6, 10), postMat);
          bar.rotation.z = Math.PI * 0.5;
          bar.position.set(0, 3.2, 0);
          g.add(p1, p2, bar);
          g.position.set(0, 0, zPos);
          scene.add(g);
          return g;
        }
        makeGoal(-len * 0.48);
        makeGoal(len * 0.48);
      }
      return { width: w, length: len };
    },
    createBall: function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var radius = opts.radius || 0.55;
      var mesh = null;
      if (scene && T) {
        mesh = new T.Mesh(
          new T.SphereGeometry(radius, 18, 14),
          new T.MeshLambertMaterial({ color: opts.color || 0xffffff })
        );
        mesh.position.set(0, radius, 0);
        mesh.castShadow = true;
        scene.add(mesh);
      }
      var ball = {
        mesh: mesh,
        pos: mesh ? mesh.position : { x: 0, y: radius, z: 0 },
        vel: { x: 0, y: 0, z: 0 },
        radius: radius,
        update: function(dt) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          ball.vel.y -= (opts.gravity || 24) * stepDt;
          ball.pos.x += ball.vel.x * stepDt;
          ball.pos.y += ball.vel.y * stepDt;
          ball.pos.z += ball.vel.z * stepDt;
          if (ball.pos.y < radius) {
            ball.pos.y = radius;
            ball.vel.y = Math.abs(ball.vel.y) > 1.2 ? -ball.vel.y * 0.58 : 0;
          }
          ball.vel.x *= Math.pow(0.985, stepDt * 60);
          ball.vel.z *= Math.pow(0.985, stepDt * 60);
          var goalZ = opts.goalZ || 34;
          if (Math.abs(ball.pos.z) > goalZ && Math.abs(ball.pos.x) < 4.2 && ball.pos.y < 3.4) {
            var side = ball.pos.z < 0 ? 'home' : 'away';
            if (window.SoundHelper) window.SoundHelper.play('win');
            if (typeof opts.onGoal === 'function') opts.onGoal(side, ball);
          }
        }
      };
      return ball;
    },
    kick: function(ball, dir, power, loft) {
      if (!ball || !ball.vel) return;
      var len = Math.hypot(dir.x || 0, dir.z || 0) || 1;
      var pwr = power || 24;
      ball.vel.x = ((dir.x || 0) / len) * pwr;
      ball.vel.y = typeof loft === 'number' ? loft : pwr * 0.35;
      ball.vel.z = ((dir.z || 0) / len) * pwr;
      if (window.SoundHelper) window.SoundHelper.play('jump');
    },
    updateGoalkeeper: function(keeperMesh, ball, dt, bounds) {
      if (!keeperMesh || !keeperMesh.position || !ball || !ball.pos) return;
      var lim = bounds || 4.0;
      var targetX = Math.max(-lim, Math.min(lim, ball.pos.x));
      keeperMesh.position.x += (targetX - keeperMesh.position.x) * Math.min(1, 5.5 * (dt || 0.016));
    },
    initMatchHUD: function(opts) {
      opts = opts || {};
      var old = document.getElementById('__endlock_match_hud__');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var hud = document.createElement('div');
      hud.id = '__endlock_match_hud__';
      hud.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9940;display:flex;align-items:center;gap:12px;padding:7px 16px;border-radius:9999px;background:rgba(15,23,42,0.88);border:1px solid rgba(255,255,255,0.16);color:#fff;font-family:Inter,system-ui,sans-serif;font-size:13px;font-weight:800;backdrop-filter:blur(8px);pointer-events:none;';
      var home = 0, away = 0, timeLeft = opts.durationSec || 90;
      function draw() {
        var mins = Math.floor(Math.max(0, timeLeft) / 60);
        var secs = Math.floor(Math.max(0, timeLeft) % 60);
        hud.textContent = (opts.homeName || 'HOME') + ' ' + home + ' - ' + away + ' ' + (opts.awayName || 'CPU') + '  •  ' + mins + ':' + (secs < 10 ? '0' : '') + secs;
      }
      draw();
      (document.body || document.documentElement).appendChild(hud);
      return {
        setScore: function(h, a) { home = h; away = a; draw(); },
        tick: function(dt) {
          timeLeft = Math.max(0, timeLeft - (dt || 0.016));
          draw();
          if (timeLeft <= 0 && typeof opts.onTimeUp === 'function') opts.onTimeUp(home, away);
        }
      };
    },
    createCompleteMatch: function(scene, camera) {
      var T = getT();
      if (!scene || !T) return { update: function(){} };
      if (window.AssetHelper) window.AssetHelper.setSkybox(scene, 'cyberpunk');
      window.SportsHelper.createStadium(scene, { width: 50, length: 90, skybox: 'cyberpunk' });
      var ball = window.SportsHelper.createBall(scene, { radius: 0.5, color: 0xffffff, onGoal: function(side) {
        if (side === 'home') homeScore++; else awayScore++;
        if (hud) hud.setScore(homeScore, awayScore);
        if (window.SoundHelper) window.SoundHelper.play('win');
      }});

      var hemi = new T.HemisphereLight(0xddeeff, 0x112233, 1.2);
      scene.add(hemi);
      var dir = new T.DirectionalLight(0xfffaed, 1.8);
      dir.position.set(25, 45, 25);
      dir.castShadow = true;
      scene.add(dir);

      var players = [];
      for (var i = 0; i < 6; i++) {
        var p = window.AssetHelper && typeof window.AssetHelper.createCharacter === 'function' ? window.AssetHelper.createCharacter({ color: i < 3 ? 0x3b82f6 : 0xef4444 }) : new T.Group();
        p.position.set((i % 3 - 1) * 6, 0, (i < 3 ? -1 : 1) * 20);
        scene.add(p);
        players.push(p);
      }
      var gk = window.AssetHelper && typeof window.AssetHelper.createCharacter === 'function' ? window.AssetHelper.createCharacter({ color: 0xeab308 }) : new T.Group();
      gk.position.set(0, 0, -42);
      scene.add(gk);

      var controls = window.ControlHelper && typeof window.ControlHelper.attachThirdPerson === 'function' ? window.ControlHelper.attachThirdPerson(camera, players[0], { speed: 14, distance: 12, height: 4 }) : { update: function(){}, getInput: function(){ return { forward: 0, right: 0, jump: false }; }, getYaw: function(){ return 0; } };
      if (window.CombatHelper && typeof window.CombatHelper.initCrosshair === 'function') {
        window.CombatHelper.initCrosshair();
      }
      var homeScore = 0, awayScore = 0;
      var hud = window.SportsHelper.initMatchHUD({ homeName: 'BLUES', awayName: 'REDS', durationSec: 120 });

      return {
        update: function(dt) {
          var step = Math.min(dt || 0.016, 0.05);
          controls.update(step);
          ball.update(step);
          window.SportsHelper.updateGoalkeeper(gk, ball, step, 5);
          for (var j = 0; j < players.length; j++) {
            if (window.AssetHelper && typeof window.AssetHelper.animateCharacter === 'function') {
              window.AssetHelper.animateCharacter(players[j], 'run', step);
            }
          }
          if (ball.mesh && players[0] && players[0].position) {
            var dist = players[0].position.distanceTo(ball.mesh.position);
            var inp = controls.getInput();
            if (dist < 2.5 && inp.jump) {
              window.SportsHelper.kick(ball, { x: Math.sin(controls.getYaw()), z: Math.cos(controls.getYaw()) }, 28, 6);
            }
          }
          if (hud && typeof hud.tick === 'function') {
            hud.tick(step);
          }
        },
        ball: ball,
        players: players,
        controls: controls
      };
    }
  };

  window.RhythmHelper = {
    createLanes: function(opts) {
      opts = opts || {};
      var lanes = opts.lanes || 4;
      var bpm = opts.bpm || 120;
      var beatSec = 60 / bpm;
      var notes = [];
      var combo = 0, score = 0, clock = 0, nextBeat = 0;

      return {
        notes: notes,
        getScore: function() { return score; },
        getCombo: function() { return combo; },
        update: function(dt) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          clock += stepDt;
          if (clock >= nextBeat) {
            nextBeat += beatSec;
            notes.push({ lane: Math.floor(Math.random() * lanes), y: 0, hit: false });
          }
          for (var i = notes.length - 1; i >= 0; i--) {
            notes[i].y += (opts.noteSpeed || 0.55) * stepDt;
            if (notes[i].y > 1.15) {
              notes.splice(i, 1);
              combo = 0;
              if (typeof opts.onJudge === 'function') opts.onJudge('MISS', 0, combo);
            }
          }
          return notes;
        },
        hitLane: function(laneIdx) {
          var bestIdx = -1, bestDist = 999;
          var targetY = opts.hitLineY || 0.86;
          for (var i = 0; i < notes.length; i++) {
            if (notes[i].lane !== laneIdx) continue;
            var d = Math.abs(notes[i].y - targetY);
            if (d < bestDist) { bestDist = d; bestIdx = i; }
          }
          if (bestIdx >= 0 && bestDist <= 0.14) {
            notes.splice(bestIdx, 1);
            var isPerfect = bestDist <= 0.055;
            combo++;
            var pts = (isPerfect ? 100 : 50) * Math.min(8, 1 + Math.floor(combo / 10));
            score += pts;
            if (window.SoundHelper) window.SoundHelper.play('coin');
            if (typeof opts.onJudge === 'function') opts.onJudge(isPerfect ? 'PERFECT' : 'GOOD', pts, combo);
            return isPerfect ? 'PERFECT' : 'GOOD';
          }
          combo = 0;
          if (window.SoundHelper) window.SoundHelper.play('hit', { volume: 0.06 });
          if (typeof opts.onJudge === 'function') opts.onJudge('MISS', 0, combo);
          return 'MISS';
        }
      };
    }
  };

  window.PartyHelper = {
    createBoardOrDeck: function(opts) {
      opts = opts || {};
      var mode = (opts.mode || 'cards').toLowerCase();
      var players = Array.isArray(opts.players) && opts.players.length ? opts.players : ['Player 1', 'Player 2'];
      var turnIdx = 0;

      function nextTurn() {
        turnIdx = (turnIdx + 1) % players.length;
        return players[turnIdx];
      }

      if (mode === 'uno' || mode === 'cards') {
        var colors = mode === 'uno' ? ['red', 'blue', 'green', 'yellow'] : ['spades', 'hearts', 'clubs', 'diamonds'];
        var values = mode === 'uno' ? ['0','1','2','3','4','5','6','7','8','9','Skip','Reverse','+2'] : ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
        var deck = [];
        for (var ci = 0; ci < colors.length; ci++) {
          for (var vi = 0; vi < values.length; vi++) deck.push({ suit: colors[ci], value: values[vi] });
        }
        function shuffle(arr) {
          for (var i = arr.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
          }
          return arr;
        }
        shuffle(deck);
        return {
          mode: mode,
          deck: deck,
          getCurrentPlayer: function() { return players[turnIdx]; },
          nextTurn: nextTurn,
          draw: function(count) {
            var n = count || 1, drawn = [];
            for (var k = 0; k < n && deck.length > 0; k++) drawn.push(deck.pop());
            if (window.SoundHelper) window.SoundHelper.play('coin');
            return n === 1 ? (drawn[0] || null) : drawn;
          }
        };
      }

      if (mode === 'chess' || mode === 'checkers') {
        var grid = [];
        for (var r = 0; r < 8; r++) {
          grid[r] = new Array(8).fill(null);
          for (var c = 0; c < 8; c++) {
            if (mode === 'checkers' && (r + c) % 2 === 1) {
              if (r < 3) grid[r][c] = { side: 'b', king: false };
              else if (r > 4) grid[r][c] = { side: 'w', king: false };
            }
          }
        }
        return { mode: mode, grid: grid, getCurrentPlayer: function() { return players[turnIdx]; }, nextTurn: nextTurn };
      }

      // Trivia or Social-Deduction Tasks & Emergency Meeting Voting
      return {
        mode: mode,
        getCurrentPlayer: function() { return players[turnIdx]; },
        nextTurn: nextTurn,
        showVotingModal: function(suspects, onVoteResult) {
          var list = Array.isArray(suspects) && suspects.length ? suspects : players;
          var old = document.getElementById('__endlock_party_vote__');
          if (old && old.parentNode) old.parentNode.removeChild(old);
          var wrap = document.createElement('div');
          wrap.id = '__endlock_party_vote__';
          wrap.style.cssText = 'position:fixed;inset:0;z-index:9993;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(2,6,23,0.8);backdrop-filter:blur(8px);font-family:Inter,system-ui,sans-serif;';
          var card = document.createElement('div');
          card.style.cssText = 'width:min(440px,100%);border-radius:18px;background:#0f172a;border:1px solid rgba(239,68,68,0.45);padding:20px;color:#fff;';
          card.innerHTML = '<div style="font-size:17px;font-weight:800;color:#fca5a5;margin-bottom:12px;">EMERGENCY MEETING — VOTE</div>';
          list.forEach(function(name) {
            var b = document.createElement('button');
            b.type = 'button';
            b.textContent = String(name);
            b.style.cssText = 'display:block;width:100%;text-align:left;margin-bottom:8px;padding:10px 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:#1e293b;color:#fff;font-weight:700;cursor:pointer;';
            b.onclick = function() {
              if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
              if (window.SoundHelper) window.SoundHelper.play('hit');
              if (typeof onVoteResult === 'function') onVoteResult(name);
            };
            card.appendChild(b);
          });
          wrap.appendChild(card);
          (document.body || document.documentElement).appendChild(wrap);
          return wrap;
        }
      };
    }
  };
`;
