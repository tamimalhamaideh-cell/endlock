import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, GitBranch, KeyRound, Link2, Share2 } from 'lucide-react';

interface ShareDropdownProps {
  onOpenGitHub: () => void;
  onOpenSecrets: () => void;
  onCopyLiveLink?: () => void;
  hasBuiltApp: boolean;
  copiedLiveLink?: boolean;
  secretsCount?: number;
}

export function ShareDropdown({
  onOpenGitHub,
  onOpenSecrets,
  onCopyLiveLink,
  hasBuiltApp,
  copiedLiveLink = false,
  secretsCount = 0,
}: ShareDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} data-tour="share-github" className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-2xs transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${
          open
            ? 'border-indigo-400 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-500/15'
            : 'border-slate-800 bg-slate-900 text-white hover:bg-slate-800'
        }`}
      >
        <Share2 size={12} />
        <span>Share</span>
        <ChevronDown
          size={12}
          className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-2 w-64 origin-top-right rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-slate-900/10"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenGitHub();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-start text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
              <GitBranch size={13} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">Add Changes to GitHub</span>
              <span className="block text-[10.5px] font-normal text-slate-500">
                {hasBuiltApp ? 'Push files + README.md' : 'Connect GitHub account'}
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenSecrets();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-start text-xs font-semibold text-slate-800 transition-colors hover:bg-indigo-50/70"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <KeyRound size={13} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="truncate">Secrets</span>
                {secretsCount > 0 && (
                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-emerald-700">
                    {secretsCount}
                  </span>
                )}
              </span>
              <span className="block text-[10.5px] font-normal text-slate-500">
                AES-GCM encrypted local vault
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={!hasBuiltApp || !onCopyLiveLink}
            onClick={() => {
              if (!hasBuiltApp || !onCopyLiveLink) return;
              onCopyLiveLink();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-start text-xs font-semibold text-slate-800 transition-colors hover:bg-indigo-50/70 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                copiedLiveLink
                  ? 'bg-emerald-500 text-white'
                  : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
              }`}
            >
              {copiedLiveLink ? <Check size={13} /> : <Link2 size={13} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">
                {copiedLiveLink ? 'Live Link Copied!' : 'Copy Live App Link'}
              </span>
              <span className="block text-[10.5px] font-normal text-slate-500">
                {hasBuiltApp ? '1-click full-screen app URL' : 'Build an app or game first'}
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
