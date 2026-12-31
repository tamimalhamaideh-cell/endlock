import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Cloud, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { getScriptLayoutStyle, type StudioLangCode } from '@/services/i18nEngine';
import { injectCloudLiveBridge } from '@/services/inBrowserCompiler';
import {
  callCloudFunction,
  executeCloudDbRpc,
  fetchLiveCloudAppBySlug,
  getCloudLocaleLabels,
  type CloudPublishedApp,
} from '@/services/endlockCloudEngine';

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
    void fetchLiveCloudAppBySlug(slug).then((res) => {
      if (!active) return;
      setApp(res.app);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [slug]);

  const preparedHtml = useMemo(() => {
    if (!app?.compiledHtml) return '';
    return injectCloudLiveBridge(app.compiledHtml, app.appId, bridgeToken);
  }, [app, bridgeToken]);

  // Zero-trust parent DB bridge for sandboxed opaque iframe (no allow-same-origin)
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
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-lg">
          <Loader2 size={22} className="animate-spin" />
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-600">{labels.loadingLiveApp}</p>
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
        <div className="max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB]/12 to-[#7C3AED]/12 text-[#2563EB]">
            <Cloud size={22} />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-[#0F172A]">
            {labels.liveAppNotFoundTitle}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {labels.liveAppNotFoundDesc}
          </p>
          <button
            type="button"
            onClick={onExitToStudio}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-105"
          >
            <Sparkles size={14} />
            <span>{labels.backToStudioBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      dir={layout.dir}
      style={{ fontFamily: layout.fontFamily }}
      className="fixed inset-0 z-[130] flex h-screen w-screen flex-col bg-[#F8FAFC] text-[#0F172A]"
    >
      <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]" />
      <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white">
            <Cloud size={13} />
          </div>
          <span className="truncate font-bold text-[#0F172A]">{app.title}</span>
          <span className="hidden items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 sm:inline-flex">
            <ShieldCheck size={11} />
            <span>{labels.liveBannerBadge}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onExitToStudio}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1 text-[11px] font-bold text-white shadow-xs transition hover:brightness-105"
        >
          <Sparkles size={12} />
          <span>{labels.openStudioBtn}</span>
        </button>
      </header>

      <iframe
        ref={iframeRef}
        title={app.title}
        sandbox="allow-scripts allow-forms allow-modals allow-popups"
        srcDoc={preparedHtml}
        className="h-full w-full flex-1 border-0 bg-white"
      />
    </section>
  );
};
