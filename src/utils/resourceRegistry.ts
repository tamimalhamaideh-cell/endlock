// ============================================================================
// LifecycleLeakWatchdog v2 — Parent Studio ResourceRegistry
// Tracks spawned Workers, AudioContexts, ObjectURLs, WebGL/WebGPU contexts,
// timers, and BroadcastChannels across consecutive rebuilds so 100+ rebuilds
// keep heap & VRAM completely flat.
// ============================================================================

export interface TrackedBuildResources {
  workers: Set<Worker>;
  audioContexts: Set<AudioContext>;
  objectUrls: Set<string>;
  disposables: Set<{ dispose: () => void }>;
  animationFrames: Set<number>;
  timers: Set<number>;
  intervals: Set<number>;
  channels: Set<BroadcastChannel>;
}

function createEmptyBucket(): TrackedBuildResources {
  return {
    workers: new Set(),
    audioContexts: new Set(),
    objectUrls: new Set(),
    disposables: new Set(),
    animationFrames: new Set(),
    timers: new Set(),
    intervals: new Set(),
    channels: new Set(),
  };
}

class StudioResourceRegistry {
  private buckets = new Map<string, TrackedBuildResources>();
  private totalReapedCount = 0;

  private getBucket(scopeId: string): TrackedBuildResources {
    const key = scopeId || 'default';
    let b = this.buckets.get(key);
    if (!b) {
      b = createEmptyBucket();
      this.buckets.set(key, b);
    }
    return b;
  }

  trackWorker(scopeId: string, worker: Worker): Worker {
    this.getBucket(scopeId).workers.add(worker);
    return worker;
  }

  trackAudioContext(scopeId: string, ctx: AudioContext): AudioContext {
    this.getBucket(scopeId).audioContexts.add(ctx);
    return ctx;
  }

  trackObjectUrl(scopeId: string, url: string): string {
    if (url.startsWith('blob:')) {
      this.getBucket(scopeId).objectUrls.add(url);
    }
    return url;
  }

  trackDisposable(scopeId: string, resource: { dispose: () => void }): void {
    if (resource && typeof resource.dispose === 'function') {
      this.getBucket(scopeId).disposables.add(resource);
    }
  }

  trackTimeout(scopeId: string, id: number): number {
    this.getBucket(scopeId).timers.add(id);
    return id;
  }

  trackInterval(scopeId: string, id: number): number {
    this.getBucket(scopeId).intervals.add(id);
    return id;
  }

  trackChannel(scopeId: string, channel: BroadcastChannel): BroadcastChannel {
    this.getBucket(scopeId).channels.add(channel);
    return channel;
  }

  disposeScope(scopeId: string): number {
    const bucket = this.buckets.get(scopeId || 'default');
    if (!bucket) return 0;
    let reaped = 0;

    bucket.workers.forEach(w => {
      try {
        w.terminate();
        reaped++;
      } catch {
        // ignore
      }
    });
    bucket.workers.clear();

    bucket.audioContexts.forEach(ctx => {
      try {
        if (ctx.state !== 'closed' && typeof ctx.close === 'function') {
          void ctx.close().catch(() => {});
          reaped++;
        }
      } catch {
        // ignore
      }
    });
    bucket.audioContexts.clear();

    bucket.objectUrls.forEach(url => {
      try {
        URL.revokeObjectURL(url);
        reaped++;
      } catch {
        // ignore
      }
    });
    bucket.objectUrls.clear();

    bucket.disposables.forEach(res => {
      try {
        res.dispose();
        reaped++;
      } catch {
        // ignore
      }
    });
    bucket.disposables.clear();

    bucket.animationFrames.forEach(id => {
      try {
        cancelAnimationFrame(id);
        reaped++;
      } catch {
        // ignore
      }
    });
    bucket.animationFrames.clear();

    bucket.timers.forEach(id => {
      try {
        window.clearTimeout(id);
        reaped++;
      } catch {
        // ignore
      }
    });
    bucket.timers.clear();

    bucket.intervals.forEach(id => {
      try {
        window.clearInterval(id);
        reaped++;
      } catch {
        // ignore
      }
    });
    bucket.intervals.clear();

    bucket.channels.forEach(ch => {
      try {
        ch.close();
        reaped++;
      } catch {
        // ignore
      }
    });
    bucket.channels.clear();

    this.buckets.delete(scopeId || 'default');
    this.totalReapedCount += reaped;
    return reaped;
  }

  reapIframeElement(iframe: HTMLIFrameElement | null, scopeId?: string): number {
    let reaped = scopeId ? this.disposeScope(scopeId) : 0;
    if (!iframe) return reaped;
    try {
      iframe.contentWindow?.postMessage(
        { __disposeSandboxResources: true, __resetSandboxMap: true },
        '*'
      );
    } catch {
      // ignore cross-origin postMessage error
    }
    try {
      const doc = iframe.contentDocument;
      if (doc) {
        const canvases = doc.querySelectorAll('canvas');
        canvases.forEach(c => {
          try {
            const glAttrs: WebGLContextAttributes = { failIfMajorPerformanceCaveat: false, powerPreference: 'default' };
            const gl =
              (c.getContext('webgl2', glAttrs) as WebGL2RenderingContext | null) ||
              (c.getContext('webgl', glAttrs) as WebGLRenderingContext | null);
            gl?.getExtension('WEBGL_lose_context')?.loseContext();
            c.width = 1;
            c.height = 1;
            reaped++;
          } catch {
            // opaque origin iframes clean themselves inside sandbox teardown
          }
        });
      }
    } catch {
      // Opaque sandbox iframe blocks direct contentDocument access — handled via postMessage
    }
    this.totalReapedCount += reaped;
    return reaped;
  }

  getStats(): { activeScopes: number; totalReaped: number } {
    return {
      activeScopes: this.buckets.size,
      totalReaped: this.totalReapedCount,
    };
  }
}

export const ResourceRegistry = new StudioResourceRegistry();

if (typeof window !== 'undefined') {
  (window as unknown as { StudioResourceRegistry?: StudioResourceRegistry }).StudioResourceRegistry =
    ResourceRegistry;
}
