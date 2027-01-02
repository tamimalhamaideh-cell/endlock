/**
 * NexusMarkdownRenderer.tsx — Safe Markdown + KaTeX Math + Syntax-Highlighted Code Blocks
 * Zero dangerouslySetInnerHTML: builds clean React elements and uses katex.render() with trust: false.
 */

import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Check, Copy, Play } from 'lucide-react';

interface NexusMarkdownProps {
  content: string;
  isDark: boolean;
  onPreviewArtifact?: (code: string, lang: string) => void;
}

const KatexExpr: React.FC<{ expr: string; displayMode: boolean }> = ({ expr, displayMode }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    try {
      katex.render(expr, ref.current, {
        displayMode,
        throwOnError: false,
        trust: false,
        strict: 'ignore',
      });
    } catch {
      if (ref.current) ref.current.textContent = expr;
    }
  }, [expr, displayMode]);

  return (
    <span
      ref={ref}
      className={displayMode ? 'my-2 block overflow-x-auto py-1 text-center' : 'inline-block align-baseline'}
    />
  );
};

const CODE_KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'import', 'export', 'from', 'default', 'async',
  'await', 'if', 'else', 'for', 'while', 'try', 'catch', 'throw', 'new', 'class', 'interface',
  'type', 'extends', 'implements', 'true', 'false', 'null', 'undefined', 'SELECT', 'FROM',
  'WHERE', 'INSERT', 'INTO', 'CREATE', 'TABLE', 'UPDATE', 'DELETE', 'JOIN', 'def', 'print',
  'in', 'not', 'and', 'or', 'None', 'True', 'False', 'public', 'private',
]);

function highlightCodeLine(line: string, isDark: boolean): ReactNode[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('--')) {
    return [<span key="c" className={isDark ? 'text-slate-500' : 'text-slate-400'}>{line}</span>];
  }
  const tokens = line.split(/(\s+|[(){}[\],.;:=<>+\-*/]|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/);
  return tokens.map((tok, i) => {
    if (!tok) return null;
    if (/^["'`]/.test(tok)) {
      return (
        <span key={i} className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>
          {tok}
        </span>
      );
    }
    if (/^\d+(\.\d+)?$/.test(tok)) {
      return (
        <span key={i} className={isDark ? 'text-amber-300' : 'text-amber-700'}>
          {tok}
        </span>
      );
    }
    if (CODE_KEYWORDS.has(tok) || CODE_KEYWORDS.has(tok.toUpperCase())) {
      return (
        <span key={i} className={isDark ? 'font-semibold text-violet-300' : 'font-semibold text-[#7C3AED]'}>
          {tok}
        </span>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

const CodeBlockCard: React.FC<{
  lang: string;
  code: string;
  isDark: boolean;
  onPreviewArtifact?: (code: string, lang: string) => void;
}> = ({ lang, code, isDark, onPreviewArtifact }) => {
  const [copied, setCopied] = useState(false);
  const cleanLang = (lang || 'text').toLowerCase();
  const canPreview =
    Boolean(onPreviewArtifact) &&
    ['html', 'htm', 'svg', 'tsx', 'jsx', 'react'].includes(cleanLang);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      dir="ltr"
      className={`my-3 overflow-hidden rounded-xl border text-start ${
        isDark ? 'border-slate-700/80 bg-[#0B1120]' : 'border-[#E2E8F0] bg-[#0F172A]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 bg-slate-900/90 px-3.5 py-2 text-[11px]">
        <span className="font-mono font-semibold uppercase tracking-wide text-slate-300">
          {cleanLang}
        </span>
        <div className="flex items-center gap-1.5">
          {canPreview && (
            <button
              type="button"
              onClick={() => onPreviewArtifact?.(code, cleanLang)}
              className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-2.5 py-1 text-[10px] font-semibold text-white transition hover:brightness-110"
            >
              <Play size={10} />
              <span>Preview</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-full border border-slate-600 bg-slate-800 px-2.5 py-1 text-[10px] font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            {copied ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12px] leading-relaxed text-slate-100">
        <code>
          {code.split('\n').map((line, i) => (
            <div key={i}>{highlightCodeLine(line, true)}</div>
          ))}
        </code>
      </pre>
    </div>
  );
};

function isSafeLinkUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInlineTokens(text: string, isDark: boolean, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  const tokenRe =
    /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>"')\]]+|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\$[^$\n]+\$)/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let n = 0;

  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > lastIdx) {
      out.push(text.slice(lastIdx, m.index));
    }
    const tok = m[0];
    const key = `${keyPrefix}-${n++}`;

    if (tok.startsWith('[')) {
      const linkMatch = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (linkMatch && isSafeLinkUrl(linkMatch[2])) {
        out.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-blue-600 underline underline-offset-2 hover:text-blue-800"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        out.push(tok);
      }
    } else if (/^https?:\/\//i.test(tok)) {
      const cleanUrl = tok.replace(/[.,;:!?]+$/, '');
      const trailing = tok.slice(cleanUrl.length);
      if (isSafeLinkUrl(cleanUrl)) {
        out.push(
          <React.Fragment key={key}>
            <a
              href={cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all font-medium text-blue-600 underline underline-offset-2 hover:text-blue-800"
            >
              {cleanUrl}
            </a>
            {trailing}
          </React.Fragment>
        );
      } else {
        out.push(tok);
      }
    } else if (tok.startsWith('**') && tok.endsWith('**')) {
      out.push(
        <strong key={key} className="font-bold">
          {tok.slice(2, -2)}
        </strong>
      );
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      out.push(<em key={key}>{tok.slice(1, -1)}</em>);
    } else if (tok.startsWith('`') && tok.endsWith('`')) {
      out.push(
        <code
          key={key}
          dir="ltr"
          className={`rounded-md px-1.5 py-0.5 font-mono text-[0.88em] ${
            isDark
              ? 'bg-slate-800 text-blue-200'
              : 'bg-slate-100 text-[#1D4ED8]'
          }`}
        >
          {tok.slice(1, -1)}
        </code>
      );
    } else if (tok.startsWith('$') && tok.endsWith('$') && tok.length > 2) {
      out.push(<KatexExpr key={key} expr={tok.slice(1, -1)} displayMode={false} />);
    } else {
      out.push(tok);
    }
    lastIdx = m.index + tok.length;
  }

  if (lastIdx < text.length) {
    out.push(text.slice(lastIdx));
  }
  return out;
}

export const NexusMarkdownRenderer: React.FC<NexusMarkdownProps> = ({
  content,
  isDark,
  onPreviewArtifact,
}) => {
  const blocks: ReactNode[] = [];
  const fenceRe = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let cursor = 0;
  let blockIdx = 0;
  let fm: RegExpExecArray | null;

  const pushProse = (prose: string) => {
    const mathBlockRe = /\$\$([\s\S]*?)\$\$/g;
    let mCursor = 0;
    let mm: RegExpExecArray | null;
    while ((mm = mathBlockRe.exec(prose)) !== null) {
      if (mm.index > mCursor) {
        pushPlainMarkdown(prose.slice(mCursor, mm.index));
      }
      blocks.push(<KatexExpr key={`mb-${blockIdx++}`} expr={mm[1].trim()} displayMode={true} />);
      mCursor = mm.index + mm[0].length;
    }
    if (mCursor < prose.length) {
      pushPlainMarkdown(prose.slice(mCursor));
    }
  };

  const pushPlainMarkdown = (segment: string) => {
    const lines = segment.split('\n');
    let listItems: string[] = [];
    let isOrdered = false;

    const flushList = () => {
      if (listItems.length === 0) return;
      const Tag = isOrdered ? 'ol' : 'ul';
      blocks.push(
        <Tag
          key={`list-${blockIdx++}`}
          className={`my-2 space-y-1.5 ps-5 text-sm leading-relaxed ${
            isOrdered ? 'list-decimal' : 'list-disc'
          }`}
        >
          {listItems.map((item, i) => (
            <li key={i}>{renderInlineTokens(item, isDark, `li-${blockIdx}-${i}`)}</li>
          ))}
        </Tag>
      );
      listItems = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) {
        flushList();
        continue;
      }

      const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
      const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
      if (ulMatch) {
        if (listItems.length > 0 && isOrdered) flushList();
        isOrdered = false;
        listItems.push(ulMatch[1]);
        continue;
      }
      if (olMatch) {
        if (listItems.length > 0 && !isOrdered) flushList();
        isOrdered = true;
        listItems.push(olMatch[1]);
        continue;
      }

      flushList();

      const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (hMatch) {
        const level = hMatch[1].length;
        blocks.push(
          <div
            key={`h-${blockIdx++}`}
            className={`${
              level === 1
                ? 'mt-4 mb-2 text-base font-extrabold'
                : level === 2
                ? 'mt-3.5 mb-1.5 text-[15px] font-bold'
                : 'mt-3 mb-1 text-sm font-bold'
            } ${isDark ? 'text-white' : 'text-[#0F172A]'}`}
          >
            {renderInlineTokens(hMatch[2], isDark, `h-${blockIdx}`)}
          </div>
        );
        continue;
      }

      if (trimmed.startsWith('>')) {
        blocks.push(
          <blockquote
            key={`bq-${blockIdx++}`}
            className={`my-2 rounded-e-lg border-s-2 py-1.5 ps-3 pe-2 text-xs leading-relaxed ${
              isDark
                ? 'border-violet-400 bg-slate-800/60 text-slate-300'
                : 'border-[#7C3AED] bg-blue-50/70 text-slate-700'
            }`}
          >
            {renderInlineTokens(trimmed.slice(1).trim(), isDark, `bq-${blockIdx}`)}
          </blockquote>
        );
        continue;
      }

      blocks.push(
        <p key={`p-${blockIdx++}`} className="my-1.5 text-sm leading-relaxed">
          {renderInlineTokens(trimmed, isDark, `p-${blockIdx}`)}
        </p>
      );
    }

    flushList();
  };

  while ((fm = fenceRe.exec(content)) !== null) {
    if (fm.index > cursor) {
      pushProse(content.slice(cursor, fm.index));
    }
    blocks.push(
      <CodeBlockCard
        key={`code-${blockIdx++}`}
        lang={fm[1]}
        code={fm[2].replace(/\n$/, '')}
        isDark={isDark}
        onPreviewArtifact={onPreviewArtifact}
      />
    );
    cursor = fm.index + fm[0].length;
  }

  if (cursor < content.length) {
    pushProse(content.slice(cursor));
  }

  return <div className="min-w-0 break-words">{blocks}</div>;
};
