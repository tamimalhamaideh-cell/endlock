import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Cloud, Loader2, PauseCircle, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { getScriptLayoutStyle, type StudioLangCode } from '@/services/i18nEngine';
import { compileVfsToSrcDoc, injectCloudLiveBridge } from '@/services/inBrowserCompiler';
import { loadProjectVfs, loadSessionSnapshot } from '@/services/indexedDbVfs';
import {
  callCloudFunction,
  executeCloudDbRpc,
  fetchLiveCloudAppBySlug,
  getCloudLocaleLabels,
  loadCloudProjectConfig,
  readCloudEnvVarsMap,
  type CloudPublishedApp,
} from '@/services/endlockCloudEngine';
import {
  injectStoreBoostersIntoHtml,
  loadStoreBoostersConfig,
} from '@/services/storeBoostersInjector';

export interface StandaloneLiveAppHostProps {
  slug: string;
  lang?: StudioLangCode;
  onExitToStudio: () => void;
}

export const StandaloneLiveAppHost: React.FC<StandaloneLiveAppHostProps> = ({
  slug,
  lang = 'en',
  onExitToStudio,
}) => {
  const [loading, setLoading] = useState(true);
  const [app, setApp] = useState<CloudPublishedApp | null>(null);
  const [hydratedHtml, setHydratedHtml] = useState<string>('');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [reloadTick, setReloadTick] = useState<number>(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const effectiveLang = ((app?.lang as StudioLangCode) || lang || 'en') as StudioLangCode;
  const labels = useMemo(() => getCloudLocaleLabels(effectiveLang), [effectiveLang]);
  const layout = useMemo(() => getScriptLayoutStyle(effectiveLang), [effectiveLang]);

  // Unique per-mount zero-trust bridge token
  const bridgeToken = useMemo(() => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `etk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setHydratedHtml('');
    setIsPaused(false);

    void (async () => {
      const res = await fetchLiveCloudAppBySlug(slug);
      if (!active) return;

      if (!res.app) {
        setApp(null);
        setLoading(false);
        return;
      }

      const foundApp = res.app;
      const cfg = loadCloudProjectConfig(foundApp.appId, foundApp.title);
      if (res.paused || cfg.paused) {
        setApp(foundApp);
        setIsPaused(true);
        setLoading(false);
        return;
      }

      let html = foundApp.compiledHtml || '';
      if (html.trim().length < 40) {
        try {
          const vfsFiles = await loadProjectVfs(foundApp.appId);
          if (vfsFiles && Object.keys(vfsFiles).length > 0) {
            const compiled = compileVfsToSrcDoc(
              vfsFiles,
              (foundApp.lang as StudioLangCode) || lang,
              'clinical_slate_cobalt'
            );
            if (compiled.srcDoc) html = compiled.srcDoc;
          } else {
            const session = await loadSessionSnapshot();
            if (session?.previewHtml && session.previewHtml.trim().length >= 40) {
              html = session.previewHtml;
            } else if (session?.files && Object.keys(session.files).length > 0) {
              html = compileVfsToSrcDoc(
                session.files,
                (foundApp.lang as StudioLangCode) || lang,
                'clinical_slate_cobalt'
              ).srcDoc;
            }
          }
        } catch {
          // ignore local hydration errors
        }
      }

      if (!active) return;
      setApp(foundApp);
      setHydratedHtml(html);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [slug, lang, reloadTick]);

  const preparedHtml = useMemo(() => {
    if (!app || isPaused) return '';
    const sourceHtml = hydratedHtml || app.compiledHtml || '';
    if (!sourceHtml.trim()) return '';
    const envVars = readCloudEnvVarsMap(app.appId);
    const bridged = injectCloudLiveBridge(sourceHtml, app.appId, bridgeToken, envVars);
    const boosters = loadStoreBoostersConfig(app.appId);
    return injectStoreBoostersIntoHtml(bridged, boosters, {
      brandTitle: app.title,
      liveSlug: app.slug,
      currencySymbol: '$',
    });
  }, [app, isPaused, hydratedHtml, bridgeToken]);

  // Zero-trust parent DB & Server RPC bridge for opaque sandboxed iframe (no allow-same-origin)
  useEffect(() => {
    if (!app) return;
    const onMessage = async (ev: MessageEvent) => {
      const targetWin = iframeRef.current?.contentWindow;
      if (!targetWin || ev.source !== targetWin) return;
      const d = ev.data as
        | {
            __endlockDbRpc?: boolean;
            __endlockServerRpc?: boolean;
            bridgeToken?: string;
            requestId?: string;
            action?: string;
            collection?: string;
            id?: string;
            data?: Record<string, unknown>;
            patch?: Record<string, unknown>;
            payload?: Record<string, unknown>;
          }
        | undefined;
      if (!d || d.bridgeToken !== bridgeToken || !d.requestId) {
        return;
      }

      if (d.__endlockServerRpc === true) {
        const result = await callCloudFunction({
          appId: app.appId,
          action: String(d.action || ''),
          payload: d.payload || {},
        });
        targetWin.postMessage(
          {
            __endlockServerRes: true,
            requestId: d.requestId,
            result,
          },
          '*'
        );
        return;
      }

      if (d.__endlockDbRpc !== true) return;

      const result = await executeCloudDbRpc({
        action: String(d.action || ''),
        appId: app.appId,
        collection: d.collection,
        id: d.id,
        data: d.data,
        patch: d.patch,
      });

      targetWin.postMessage(
        {
          __endlockDbRes: true,
          requestId: d.requestId,
          ...result,
        },
        '*'
      );
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [app, bridgeToken]);

  if (loading) {
    return (
      <div
        dir={layout.dir}
        style={{ fontFamily: layout.fontFamily }}
        className="flex h-screen w-screen flex-col items-center justify-center bg-[#F8FAFC] text-[#0F172A]"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7C3AED] text-white shadow-lg">
          <Loader2 size={22} className="animate-spin" />
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-600">{labels.loadingLiveApp}</p>
      </div>
    );
  }

  if (isPaused && app) {
    return (
      <div
        dir={layout.dir}
        style={{ fontFamily: layout.fontFamily }}
        className="flex h-screen w-screen flex-col items-center justify-center bg-[#F8FAFC] p-6 text-center text-[#0F172A]"
      >
        <div className="max-w-md rounded-2xl border border-slate-900/15 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300 bg-amber-50 text-amber-600">
            <PauseCircle size={24} />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-slate-900">{app.title}</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            This Endlock Cloud site is currently paused by its owner. You can resume publishing it
            anytime from Project Settings in Endlock Cloud.
          </p>
          <button
            type="button"
            onClick={onExitToStudio}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#6D28D9]"
          >
            <Sparkles size={14} />
            <span>{labels.backToStudioBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  if (!app || !preparedHtml) {
    return (
      <div
        dir={layout.dir}
        style={{ fontFamily: layout.fontFamily }}
        className="flex h-screen w-screen flex-col items-center justify-center bg-[#F8FAFC] p-6 text-center text-[#0F172A]"
      >
        <div className="max-w-md rounded-2xl border border-slate-900/15 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#7C3AED]/20 bg-[#7C3AED]/10 text-[#7C3AED]">
            <Cloud size={22} />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-[#0F172A]">
            {labels.liveAppNotFoundTitle}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {labels.liveAppNotFoundDesc}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/15 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:border-[#7C3AED] hover:text-[#7C3AED]"
            >
              <RefreshCw size={13} />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={onExitToStudio}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#6D28D9]"
            >
              <Sparkles size={14} />
              <span>{labels.backToStudioBtn}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayTitle = loadCloudProjectConfig(app.appId, app.title).projectTitle || app.title;

  return (
    <section
      dir={layout.dir}
      style={{ fontFamily: layout.fontFamily }}
      className="fixed inset-0 z-[130] flex h-screen w-screen flex-col bg-[#F8FAFC] text-[#0F172A]"
    >
      <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]" />
      <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-slate-900/15 bg-white px-4 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#7C3AED] text-white">
            <Cloud size={13} />
          </div>
          <span className="truncate font-bold text-[#0F172A]">{displayTitle}</span>
          <span className="hidden font-mono text-[11px] text-[#2563EB] sm:inline">
            /?live={app.slug}
          </span>
          <span className="hidden items-center gap-1 rounded-md border border-slate-900/15 bg-[#F8FAFC] px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 md:inline-flex">
            <ShieldCheck size={11} className="text-emerald-600" />
            <span>{labels.liveBannerBadge}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onExitToStudio}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3 py-1 text-[11px] font-bold text-white shadow-xs transition hover:bg-[#6D28D9]"
        >
          <Sparkles size={12} />
          <span>{labels.openStudioBtn}</span>
        </button>
      </header>

      <iframe
        ref={iframeRef}
        title={displayTitle}
        sandbox="allow-scripts allow-forms allow-modals allow-popups"
        srcDoc={preparedHtml}
        className="h-full w-full flex-1 border-0 bg-white"
      />
    </section>
  );
};
