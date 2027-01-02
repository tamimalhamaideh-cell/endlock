import React, { useEffect, useState } from 'react';
import { Bot, Check, Dices, ShieldCheck, Tag, Users, X, Zap } from 'lucide-react';
import {
  countEnabledBoosters,
  loadStoreBoostersConfig,
  saveStoreBoostersConfig,
  type StoreBoostersConfig,
} from '@/services/storeBoostersInjector';

export interface StoreBoostersModalProps {
  open: boolean;
  projectId: string;
  projectTitle: string;
  currencySymbol?: string;
  onClose: () => void;
  onConfigSaved?: (config: StoreBoostersConfig) => void;
}

export const StoreBoostersModal: React.FC<StoreBoostersModalProps> = ({
  open,
  projectId,
  projectTitle,
  currencySymbol = '$',
  onClose,
  onConfigSaved,
}) => {
  const [config, setConfig] = useState<StoreBoostersConfig>(() =>
    loadStoreBoostersConfig(projectId)
  );
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (open) {
      setConfig(loadStoreBoostersConfig(projectId));
      setSavedToast(false);
    }
  }, [open, projectId]);

  if (!open) return null;

  const activeCount = countEnabledBoosters(config);

  const commit = (next: StoreBoostersConfig) => {
    // Enforce floor <= listPrice and minPrice < maxPrice
    const safeList = Math.max(2, Number(next.haggleBot.listPrice) || 45);
    const safeFloor = Math.max(1, Math.min(safeList, Number(next.haggleBot.floorPrice) || 25));
    const safeMin = Math.max(1, Number(next.priceRoulette.minPrice) || 19);
    const safeMax = Math.max(safeMin + 1, Number(next.priceRoulette.maxPrice) || 39);
    const normalized: StoreBoostersConfig = {
      ...next,
      haggleBot: {
        ...next.haggleBot,
        listPrice: safeList,
        floorPrice: safeFloor,
      },
      priceRoulette: {
        ...next.priceRoulette,
        minPrice: safeMin,
        maxPrice: safeMax,
      },
    };
    setConfig(normalized);
    saveStoreBoostersConfig(projectId, normalized);
    onConfigSaved?.(normalized);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  const ToggleSwitch = ({
    checked,
    onToggle,
    label,
  }: {
    checked: boolean;
    onToggle: () => void;
    label: string;
  }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition ${
        checked ? 'border-[#7C3AED] bg-[#7C3AED]' : 'border-slate-300 bg-slate-200'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );

  return (
    <div className="fixed inset-0 z-[185] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-900/15 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-900/15 bg-[#F8FAFC] px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7C3AED] text-white shadow-sm">
              <Zap size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-extrabold text-slate-900">
                  Live Store Boosters
                </h2>
                <span className="rounded-md border border-[#7C3AED]/30 bg-[#7C3AED]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#6D28D9]">
                  {activeCount} / 4 Active · $0
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500">
                1-click viral commerce &amp; AI widgets injected straight into{' '}
                <strong className="text-slate-800">{projectTitle || 'your live app'}</strong>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {savedToast && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                <Check size={12} /> Saved
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Store Boosters"
              className="rounded-lg border border-slate-900/15 bg-white p-2 text-slate-600 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {/* 1. 🤖 Co-Founder Twin */}
          <div className="rounded-xl border border-slate-900/15 bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#7C3AED]/20 bg-[#7C3AED]/10 text-[#7C3AED]">
                  <Bot size={16} />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">
                    Co-Founder Twin (24/7 AI Sales &amp; Support Closer)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Floating chat assistant answering shipping, refund, and product questions in your founder tone.
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={config.coFounderTwin.enabled}
                label="Toggle Co-Founder Twin"
                onToggle={() =>
                  commit({
                    ...config,
                    coFounderTwin: {
                      ...config.coFounderTwin,
                      enabled: !config.coFounderTwin.enabled,
                    },
                  })
                }
              />
            </div>
            {config.coFounderTwin.enabled && (
              <div className="mt-3 grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2">
                <label className="text-[11px] font-bold text-slate-700">
                  Assistant Name
                  <input
                    type="text"
                    value={config.coFounderTwin.assistantName}
                    onChange={(e) =>
                      commit({
                        ...config,
                        coFounderTwin: {
                          ...config.coFounderTwin,
                          assistantName: e.target.value,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-normal text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
                <label className="text-[11px] font-bold text-slate-700">
                  Shipping Policy
                  <input
                    type="text"
                    value={config.coFounderTwin.shippingRule}
                    onChange={(e) =>
                      commit({
                        ...config,
                        coFounderTwin: {
                          ...config.coFounderTwin,
                          shippingRule: e.target.value,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-normal text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
                <label className="text-[11px] font-bold text-slate-700 sm:col-span-2">
                  Refund &amp; Support Notes
                  <input
                    type="text"
                    value={config.coFounderTwin.refundPolicy}
                    onChange={(e) =>
                      commit({
                        ...config,
                        coFounderTwin: {
                          ...config.coFounderTwin,
                          refundPolicy: e.target.value,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-normal text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 2. 🏷️ Haggle Bot */}
          <div className="rounded-xl border border-slate-900/15 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
                  <Tag size={16} />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">
                    Haggle Bot (Bargaining Game With Profit Floor)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Adds a &ldquo;Negotiate Price&rdquo; button that issues single-use codes without ever dropping below your floor.
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={config.haggleBot.enabled}
                label="Toggle Haggle Bot"
                onToggle={() =>
                  commit({
                    ...config,
                    haggleBot: {
                      ...config.haggleBot,
                      enabled: !config.haggleBot.enabled,
                    },
                  })
                }
              />
            </div>
            {config.haggleBot.enabled && (
              <div className="mt-3 grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-3">
                <label className="text-[11px] font-bold text-slate-700">
                  List Price ({currencySymbol})
                  <input
                    type="number"
                    min={2}
                    value={config.haggleBot.listPrice}
                    onChange={(e) =>
                      commit({
                        ...config,
                        haggleBot: {
                          ...config.haggleBot,
                          listPrice: Number(e.target.value) || 2,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
                <label className="text-[11px] font-bold text-slate-700">
                  Strict Floor ({currencySymbol})
                  <input
                    type="number"
                    min={1}
                    max={config.haggleBot.listPrice}
                    value={config.haggleBot.floorPrice}
                    onChange={(e) =>
                      commit({
                        ...config,
                        haggleBot: {
                          ...config.haggleBot,
                          floorPrice: Number(e.target.value) || 1,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
                <label className="text-[11px] font-bold text-slate-700">
                  Clerk Name
                  <input
                    type="text"
                    value={config.haggleBot.clerkName}
                    onChange={(e) =>
                      commit({
                        ...config,
                        haggleBot: { ...config.haggleBot, clerkName: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-normal text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 3. 👥 Secret Squad */}
          <div className="rounded-xl border border-slate-900/15 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <Users size={16} />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">
                    Secret Squad (Group-Buy Friend Discount Timer)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Live top banner offering group savings with a countdown and 1-click invite link.
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={config.secretSquad.enabled}
                label="Toggle Secret Squad"
                onToggle={() =>
                  commit({
                    ...config,
                    secretSquad: {
                      ...config.secretSquad,
                      enabled: !config.secretSquad.enabled,
                    },
                  })
                }
              />
            </div>
            {config.secretSquad.enabled && (
              <div className="mt-3 grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-3">
                <label className="text-[11px] font-bold text-slate-700">
                  Friends Needed
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={config.secretSquad.squadSize}
                    onChange={(e) =>
                      commit({
                        ...config,
                        secretSquad: {
                          ...config.secretSquad,
                          squadSize: Number(e.target.value) || 3,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
                <label className="text-[11px] font-bold text-slate-700">
                  Everyone Saves ({currencySymbol})
                  <input
                    type="number"
                    min={1}
                    value={config.secretSquad.discountAmount}
                    onChange={(e) =>
                      commit({
                        ...config,
                        secretSquad: {
                          ...config.secretSquad,
                          discountAmount: Number(e.target.value) || 5,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
                <label className="text-[11px] font-bold text-slate-700">
                  Window (Hours)
                  <input
                    type="number"
                    min={1}
                    max={72}
                    value={config.secretSquad.windowHours}
                    onChange={(e) =>
                      commit({
                        ...config,
                        secretSquad: {
                          ...config.secretSquad,
                          windowHours: Number(e.target.value) || 2,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 4. 🎰 Price Roulette */}
          <div className="rounded-xl border border-slate-900/15 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                  <Dices size={16} />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">
                    Price Roulette (10-Minute Live Changing Price Game)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Displays a live urgency ticker that shifts the price every 60 seconds inside your min/max bounds.
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={config.priceRoulette.enabled}
                label="Toggle Price Roulette"
                onToggle={() =>
                  commit({
                    ...config,
                    priceRoulette: {
                      ...config.priceRoulette,
                      enabled: !config.priceRoulette.enabled,
                      startedAt: Date.now(),
                    },
                  })
                }
              />
            </div>
            {config.priceRoulette.enabled && (
              <div className="mt-3 grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-3">
                <label className="text-[11px] font-bold text-slate-700">
                  Min Price ({currencySymbol})
                  <input
                    type="number"
                    min={1}
                    value={config.priceRoulette.minPrice}
                    onChange={(e) =>
                      commit({
                        ...config,
                        priceRoulette: {
                          ...config.priceRoulette,
                          minPrice: Number(e.target.value) || 1,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
                <label className="text-[11px] font-bold text-slate-700">
                  Max Price ({currencySymbol})
                  <input
                    type="number"
                    min={2}
                    value={config.priceRoulette.maxPrice}
                    onChange={(e) =>
                      commit({
                        ...config,
                        priceRoulette: {
                          ...config.priceRoulette,
                          maxPrice: Number(e.target.value) || 2,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </label>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() =>
                      commit({
                        ...config,
                        priceRoulette: {
                          ...config.priceRoulette,
                          startedAt: Date.now(),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-[#7C3AED]/30 bg-[#7C3AED]/10 px-3 py-1.5 text-xs font-bold text-[#6D28D9] transition hover:bg-[#7C3AED] hover:text-white"
                  >
                    Restart 10m Round
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-900/15 bg-[#F8FAFC] px-5 py-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
            <ShieldCheck size={13} className="text-emerald-600" />
            Sandboxed &amp; auto-injected into your live preview and published /?live= site.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#6D28D9]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
