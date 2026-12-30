/**
 * nativeEngineBridge.ts
 * EndlockNativeEngineBridge — 100% Free ($0, Zero-Key)
 * Exports active TDD.json + world genome over ws://127.0.0.1:8765,
 * custom protocol endlock://play, and .endlock-world.json download
 * for Unreal Engine 5 / Godot 4 Native PC Client launches.
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';

let bridgeOps = 1;

export interface NativeWorldPayload {
  schema: 'endlock.native.world.v1';
  exportedAt: string;
  targetEngines: ['UE5', 'Godot4'];
  wsEndpoint: 'ws://127.0.0.1:8765';
  deepLink: string;
  tdd: Record<string, unknown>;
}

export const EndlockNativeEngineBridge = {
  id: 'endlock_native_engine_bridge',
  name: 'EndlockNativeEngineBridge (UE5 / Godot 4)',
  layer: 'native-engine-bridge' as const,
  wsEndpoint: 'ws://127.0.0.1:8765' as const,
  protocolScheme: 'endlock://play' as const,

  buildPayload(tdd: Record<string, unknown> = {}): NativeWorldPayload {
    const title = typeof tdd.title === 'string' ? tdd.title : 'Endlock World';
    const worldType = typeof tdd.worldType === 'string' ? tdd.worldType : 'city';
    const deepLink = `endlock://play?world=${encodeURIComponent(worldType)}&title=${encodeURIComponent(title)}`;
    return {
      schema: 'endlock.native.world.v1',
      exportedAt: new Date().toISOString(),
      targetEngines: ['UE5', 'Godot4'],
      wsEndpoint: 'ws://127.0.0.1:8765',
      deepLink,
      tdd,
    };
  },

  streamViaLocalWebSocket(
    payload: NativeWorldPayload,
    wsFactory?: (url: string) => { readyState?: number; send: (data: string) => void; close?: () => void; onopen?: (() => void) | null; onerror?: (() => void) | null }
  ): Promise<{ sent: boolean; channel: 'ws' | 'download_fallback'; deepLink: string }> {
    bridgeOps += 1;
    const json = JSON.stringify(payload, null, 2);
    return new Promise((resolve) => {
      try {
        const Ctor = wsFactory || (typeof WebSocket !== 'undefined' ? (u: string) => new WebSocket(u) : null);
        if (!Ctor) {
          resolve({ sent: false, channel: 'download_fallback', deepLink: payload.deepLink });
          return;
        }
        const ws = Ctor('ws://127.0.0.1:8765');
        let settled = false;
        const done = (sent: boolean) => {
          if (settled) return;
          settled = true;
          resolve({
            sent,
            channel: sent ? 'ws' : 'download_fallback',
            deepLink: payload.deepLink,
          });
        };
        ws.onopen = () => {
          try {
            ws.send(json);
            if (typeof ws.close === 'function') ws.close();
            done(true);
          } catch {
            done(false);
          }
        };
        ws.onerror = () => done(false);
        setTimeout(() => done(false), 350);
      } catch {
        resolve({ sent: false, channel: 'download_fallback', deepLink: payload.deepLink });
      }
    });
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: this.id,
      name: this.name,
      status: 'online',
      lastActivityAt: Date.now(),
      opsCount: bridgeOps,
      detail: 'Exports TDD.json over ws://127.0.0.1:8765, endlock://play & .endlock-world.json for UE5 / Godot 4',
    };
  },
};

export function buildNativeBridgeRuntimeScript(): string {
  return `<script data-native-engine-bridge="1">
(function(){
  if (window.__ENDLOCK_NATIVE_BRIDGE_READY__) return;
  window.__ENDLOCK_NATIVE_BRIDGE_READY__ = true;

  function buildWorldExport() {
    var tdd = window.TDD || window.GAME_DATA || { title: document.title || 'Endlock World', worldType: 'city' };
    var worldType = encodeURIComponent(String(tdd.worldType || 'city'));
    var title = encodeURIComponent(String(tdd.title || 'Endlock World'));
    return {
      schema: 'endlock.native.world.v1',
      exportedAt: new Date().toISOString(),
      targetEngines: ['UE5', 'Godot4'],
      wsEndpoint: 'ws://127.0.0.1:8765',
      deepLink: 'endlock://play?world=' + worldType + '&title=' + title,
      tdd: tdd
    };
  }

  function downloadWorldJson(payload) {
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'scene.endlock-world.json';
    a.click();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  }

  function launchNativeClient() {
    var payload = buildWorldExport();
    try {
      var ws = typeof WebSocket === 'function' ? new WebSocket('ws://127.0.0.1:8765') : null;
      var handedOff = false;
      if (ws) {
        ws.onopen = function(){
          handedOff = true;
          try { ws.send(JSON.stringify(payload)); ws.close(); } catch (_e) {}
          var iframeLink = document.createElement('a');
          iframeLink.href = payload.deepLink;
          iframeLink.style.display = 'none';
          document.body.appendChild(iframeLink);
          iframeLink.click();
          iframeLink.remove();
        };
        ws.onerror = function(){ if (!handedOff) downloadWorldJson(payload); };
        setTimeout(function(){ if (!handedOff) { try { ws.close(); } catch(_e){} downloadWorldJson(payload); } }, 450);
        return payload;
      }
    } catch (_e) {}
    downloadWorldJson(payload);
    return payload;
  }

  function bindBtn() {
    var btn = document.getElementById('btn-launch-native');
    if (btn && !btn._endlockNativeBound) {
      btn._endlockNativeBound = true;
      btn.addEventListener('click', function(ev){ ev.stopPropagation(); launchNativeClient(); });
    }
  }

  window.EndlockNativeEngineBridge = Object.freeze({
    wsEndpoint: 'ws://127.0.0.1:8765',
    protocolScheme: 'endlock://play',
    buildWorldExport: buildWorldExport,
    downloadWorldJson: downloadWorldJson,
    launchNativeClient: launchNativeClient,
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindBtn);
  else bindBtn();
})();
</script>`;
}
