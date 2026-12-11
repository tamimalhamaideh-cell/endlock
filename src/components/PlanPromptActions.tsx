import { useState } from 'react';
import { Copy, Check, Rocket } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

export function extractPlanBuildPrompt(rawText: string): string {
  const text = (rawText || '').trim();
  if (!text) return '';

  const fencedMatches = [...text.matchAll(/```(?:prompt|build|text)?\s*\n([\s\S]*?)```/gi)];
  if (fencedMatches.length > 0) {
    const lastBlock = fencedMatches[fencedMatches.length - 1]?.[1]?.trim();
    if (lastBlock) return lastBlock;
  }

  const markerMatch = text.match(
    /(?:\*{0,2}(?:ready-to-build\s+prompt|build\s+prompt|final\s+prompt|prompt\s+to\s+build)\*{0,2}\s*:\s*\n?)([\s\S]+)$/i
  );
  if (markerMatch?.[1]) {
    const cleaned = markerMatch[1].replace(/^["'`]+|["'`]+$/g, '').trim();
    if (cleaned.length >= 20) return cleaned;
  }

  return text;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

interface PlanPromptActionsProps {
  messageText: string;
  onSendToBuilder?: (prompt: string) => void;
  builderBusy?: boolean;
}

export function PlanPromptActions({
  messageText,
  onSendToBuilder,
  builderBusy = false,
}: PlanPromptActionsProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const buildPrompt = extractPlanBuildPrompt(messageText);

  const handleCopy = async () => {
    await copyTextToClipboard(buildPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-2.5">
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold shadow-2xs transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] ${
          copied
            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
            : 'border-sky-200/90 bg-sky-50/80 text-sky-700 hover:border-sky-300 hover:bg-sky-100/85 hover:text-sky-900'
        }`}
      >
        {copied ? (
          <>
            <Check size={12} />
            <span>{t.planActions.copied}</span>
          </>
        ) : (
          <>
            <Copy size={12} />
            <span>{t.planActions.copyPrompt}</span>
          </>
        )}
      </button>

      {onSendToBuilder && (
        <button
          type="button"
          onClick={() => onSendToBuilder(buildPrompt)}
          disabled={builderBusy}
          title={builderBusy ? 'Wait for the current build to finish' : 'Switch to Build mode and build this prompt now'}
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-sm shadow-indigo-500/25 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-md hover:shadow-indigo-500/30 active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
        >
          <Rocket size={12} />
          <span>{t.planActions.sendToBuilder}</span>
        </button>
      )}
    </div>
  );
}
