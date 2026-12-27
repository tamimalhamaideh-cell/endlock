import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  FolderOpen,
  Layers,
  Loader2,
  Pencil,
  Eye,
  ScanSearch,
  Sparkles,
  Zap,
  X,
} from 'lucide-react';
import type { VirtualFiles } from '@/types';
import type { LanguageCode } from '@/i18n/translations';
import { getLanguageOption } from '@/i18n/translations';
import { explainCodeBlock } from '@/services/aiService';
import { sortVirtualPaths } from '@/utils/virtualBundler';
import {
  OPFSVirtualFileSystem,
  Virtualized60FPSCodeViewer,
} from '@/services/scale500kVirtualizationAndFirewall';

export interface CodeSection {
  id: string;
  name: string;
  startLine: number; // 1-indexed
  endLine: number;   // 1-indexed inclusive
  code: string;
}

interface CodeEditorProps {
  files: VirtualFiles;
  selectedFilePath: string;
  onSelectFilePath: (filePath: string) => void;
  language: LanguageCode;
  copiedCode: boolean;
  onCopyCode: () => void;
  onUpdateFileContent?: (filePath: string, nextContent: string) => void;
  labels: {
    files: string;
    copy: string;
    copied: string;
  };
}

const SECTION_MARKER_RE =
  /^\s*(?:\/\/|\/\*|<!--)\s*\[SECTION:\s*([^\]\r\n*>-]+?)\s*\](?:\s*\*\/|\s*-->)?\s*$/i;

export function parseCodeSections(source: string): CodeSection[] {
  if (!source) return [];
  const lines = source.split('\n');
  const markers: { name: string; startIdx: number }[] = [];

  for (let i = 0; i < lines.length; i++) {
    const match = SECTION_MARKER_RE.exec(lines[i]);
    if (match && match[1]) {
      markers.push({
        name: match[1].trim(),
        startIdx: i,
      });
    }
  }

  if (markers.length === 0) return [];

  return markers.map((marker, idx) => {
    const endIdx =
      idx + 1 < markers.length ? markers[idx + 1].startIdx - 1 : lines.length - 1;
    const slice = lines.slice(marker.startIdx, endIdx + 1).join('\n');
    return {
      id: `${idx}-${marker.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: marker.name,
      startLine: marker.startIdx + 1,
      endLine: endIdx + 1,
      code: slice,
    };
  });
}

export function CodeEditor({
  files,
  selectedFilePath,
  onSelectFilePath,
  language,
  copiedCode,
  onCopyCode,
  onUpdateFileContent,
  labels,
}: CodeEditorProps) {
  const orderedFilePaths = useMemo(
    () => sortVirtualPaths(Object.keys(files)),
    [files]
  );

  const activeFileKey =
    selectedFilePath && files[selectedFilePath] !== undefined
      ? selectedFilePath
      : files['App.tsx']
      ? 'App.tsx'
      : orderedFilePaths[0] || '';

  const activeFileContent = activeFileKey ? files[activeFileKey] || '' : '';

  const sections = useMemo(
    () => parseCodeSections(activeFileContent),
    [activeFileContent]
  );

  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [xrayLoading, setXrayLoading] = useState(false);
  const [xrayExplanation, setXrayExplanation] = useState<string>('');
  const [xrayError, setXrayError] = useState<string>('');
  const [xrayTitle, setXrayTitle] = useState<string>('');
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState(activeFileContent);
  const [hotReloadSaved, setHotReloadSaved] = useState(false);

  useEffect(() => {
    setSelectedSectionId('all');
    setXrayExplanation('');
    setXrayError('');
    setXrayTitle('');
    setDraftContent(activeFileContent);
  }, [activeFileKey, activeFileContent]);

  const hasUnsavedChanges = Boolean(
    onUpdateFileContent && isEditing && draftContent !== activeFileContent
  );

  const handleApplyHotReload = () => {
    if (!onUpdateFileContent || !activeFileKey) return;
    onUpdateFileContent(activeFileKey, draftContent);
    setHotReloadSaved(true);
    setTimeout(() => setHotReloadSaved(false), 1800);
  };

  const activeSection = useMemo(
    () =>
      selectedSectionId === 'all'
        ? null
        : sections.find(s => s.id === selectedSectionId) || null,
    [sections, selectedSectionId]
  );

  const ROW_HEIGHT_PX = Virtualized60FPSCodeViewer.ROW_HEIGHT_PX;
  const codeScrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollTopPx, setScrollTopPx] = useState(0);
  const [viewportHeightPx, setViewportHeightPx] = useState(640);

  const displayedLines = useMemo(() => {
    if (!activeFileContent) return [];
    const lines = activeFileContent.split('\n');
    if (!activeSection) {
      return lines.map((line, i) => ({ lineNumber: i + 1, text: line }));
    }
    return lines
      .slice(activeSection.startLine - 1, activeSection.endLine)
      .map((line, i) => ({ lineNumber: activeSection.startLine + i, text: line }));
  }, [activeFileContent, activeSection]);

  useEffect(() => {
    setScrollTopPx(0);
    if (codeScrollRef.current) {
      codeScrollRef.current.scrollTop = 0;
      setViewportHeightPx(codeScrollRef.current.clientHeight || 640);
    }
  }, [activeFileKey, selectedSectionId]);

  useEffect(() => {
    const el = codeScrollRef.current;
    if (!el || typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(() => {
      if (el.clientHeight > 0) setViewportHeightPx(el.clientHeight);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const totalLineCount = displayedLines.length;
  const vWin = Virtualized60FPSCodeViewer.computeWindow(totalLineCount, scrollTopPx, viewportHeightPx);
  const startRowIdx = vWin.startIdx;
  const endRowIdx = vWin.endIdx;
  const visibleSlice = useMemo(
    () => displayedLines.slice(startRowIdx, endRowIdx),
    [displayedLines, startRowIdx, endRowIdx]
  );
  const topSpacerPx = vWin.topSpacerPx;
  const bottomSpacerPx = vWin.bottomSpacerPx;

  const langOption = getLanguageOption(language);

  const handleExplainCode = async () => {
    const snippet = activeSection ? activeSection.code : activeFileContent;
    if (!snippet.trim() || xrayLoading) return;
    const sectionLabel = activeSection ? activeSection.name : activeFileKey || 'Full File';

    setXrayLoading(true);
    setXrayError('');
    setXrayTitle(sectionLabel);

    try {
      const result = await explainCodeBlock(
        snippet,
        sectionLabel,
        language,
        activeFileKey || 'code'
      );
      setXrayExplanation(result);
    } catch (err) {
      setXrayError(
        err instanceof Error
          ? err.message
          : 'Could not explain this section right now. Please try again.'
      );
    } finally {
      setXrayLoading(false);
    }
  };

  return (
    <div className="absolute inset-0 flex bg-white">
      {/* Virtual Files Tree */}
      <div className="flex w-56 shrink-0 flex-col border-r border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3 py-2.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <FolderOpen size={12} className="text-indigo-600" />
            {labels.files}
          </span>
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500 ring-1 ring-[#E2E8F0]">
            {orderedFilePaths.length}
          </span>
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {orderedFilePaths.length === 0 ? (
            <p className="px-2 py-3 text-[11px] text-slate-400">No files generated yet</p>
          ) : (
            orderedFilePaths.map(filePath => {
              const active = filePath === activeFileKey;
              return (
                <button
                  key={filePath}
                  type="button"
                  onClick={() => onSelectFilePath(filePath)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-xs transition-colors ${
                    active
                      ? 'bg-indigo-50 font-semibold text-indigo-700 ring-1 ring-indigo-200'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  <FileCode2
                    size={13}
                    className={`shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`}
                  />
                  <span className="truncate">{filePath}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Selected File Viewer / Live Hot-Reload AST Editor + Section Selector + Code X-Ray */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        {/* Top File Tabs & Actions */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
          <div
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
            role="tablist"
            aria-label="Project source file tabs"
          >
            {orderedFilePaths.length === 0 ? (
              <span className="px-2 py-1 text-xs font-semibold text-slate-500">
                No code generated yet
              </span>
            ) : (
              orderedFilePaths.map(filePath => {
                const active = filePath === activeFileKey;
                return (
                  <button
                    key={filePath}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectFilePath(filePath)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-indigo-200'
                        : 'text-slate-500 hover:bg-white/70 hover:text-slate-900'
                    }`}
                  >
                    <FileCode2
                      size={12}
                      className={active ? 'text-indigo-600' : 'text-slate-400'}
                    />
                    <span>{filePath}</span>
                  </button>
                );
              })
            )}
          </div>

          {onUpdateFileContent && activeFileKey && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!isEditing) setDraftContent(activeFileContent);
                  setIsEditing(prev => !prev);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                  isEditing
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                {isEditing ? <Eye size={12} /> : <Pencil size={12} />}
                <span>{isEditing ? 'Read Mode' : 'Live Edit'}</span>
              </button>

              {isEditing && (
                <button
                  type="button"
                  onClick={handleApplyHotReload}
                  disabled={!hasUnsavedChanges && !hotReloadSaved}
                  title="Save edits & hot-reload preview (Ctrl/Cmd+S)"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                    hotReloadSaved
                      ? 'bg-emerald-600 text-white'
                      : hasUnsavedChanges
                      ? 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-700'
                      : 'border border-slate-200 bg-slate-100 text-slate-400'
                  }`}
                >
                  {hotReloadSaved ? <Check size={12} /> : <Zap size={12} />}
                  <span>{hotReloadSaved ? 'Hot-Reloaded' : 'Apply & Hot-Reload'}</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            data-tour="code-xray"
            onClick={handleExplainCode}
            disabled={!activeFileContent || xrayLoading}
            title={`Explain ${activeSection ? activeSection.name : activeFileKey} in plain ${langOption.label}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-violet-800 shadow-2xs transition-all hover:border-violet-300 hover:from-violet-100 hover:to-indigo-100 disabled:opacity-40"
          >
            {xrayLoading ? (
              <Loader2 size={12} className="animate-spin text-violet-600" />
            ) : (
              <ScanSearch size={12} className="text-violet-600" />
            )}
            <span>🔍 Explain This</span>
          </button>

          <button
            type="button"
            onClick={onCopyCode}
            disabled={!activeFileContent}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.97] disabled:opacity-40 disabled:hover:translate-y-0 ${
              copiedCode
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-sky-200/90 bg-sky-50/80 text-sky-700 hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900'
            }`}
          >
            {copiedCode ? <Check size={12} /> : <Copy size={12} />}
            {copiedCode ? labels.copied : labels.copy}
          </button>
        </div>

        {/* Section Selector Chips (parsed from // [SECTION: ...] markers) */}
        {!isEditing && sections.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200/80 bg-white px-3 py-2">
            <span className="me-1 inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              <Layers size={11} className="text-indigo-500" />
              Sections
            </span>
            <button
              type="button"
              onClick={() => setSelectedSectionId('all')}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                selectedSectionId === 'all'
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              All Code
            </button>
            {sections.map(sec => {
              const isSel = sec.id === selectedSectionId;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSelectedSectionId(sec.id)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                    isSel
                      ? 'border-violet-300 bg-violet-50 text-violet-800 shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50/50 hover:text-violet-700'
                  }`}
                >
                  {sec.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Code X-Ray Explanation Banner */}
        {(xrayLoading || xrayExplanation || xrayError) && (
          <div
            dir={langOption.dir}
            className={`border-b px-4 py-3 text-xs ${
              xrayError
                ? 'border-red-200 bg-red-50/90 text-red-800'
                : 'border-violet-200/90 bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/80 text-slate-800'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-violet-800">
                <Sparkles size={13} className="text-violet-600" />
                <span>
                  Code X-Ray • {xrayTitle || activeFileKey} ({langOption.nativeLabel})
                </span>
              </div>
              <div className="flex items-center gap-2">
                {!xrayLoading && (
                  <button
                    type="button"
                    onClick={handleExplainCode}
                    className="rounded-md px-2 py-0.5 text-[10.5px] font-semibold text-violet-700 hover:bg-violet-100"
                  >
                    Refresh
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setXrayExplanation('');
                    setXrayError('');
                  }}
                  aria-label="Close Code X-Ray explanation"
                  className="rounded-md p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
            {xrayLoading ? (
              <div className="flex items-center gap-2 text-[11.5px] font-medium text-violet-700">
                <Loader2 size={13} className="animate-spin" />
                <span>Translating this code section into plain {langOption.label}...</span>
              </div>
            ) : xrayError ? (
              <p className="text-[11.5px] font-medium text-red-700">{xrayError}</p>
            ) : (
              <div className="max-h-44 overflow-y-auto whitespace-pre-wrap text-[12px] leading-relaxed text-slate-700">
                {xrayExplanation}
              </div>
            )}
          </div>
        )}

        {/* Source Code Viewer OR Live AST Hot-Reload Editor */}
        {!activeFileKey ? (
          <pre className="flex-1 overflow-auto bg-white p-4 text-[11px] leading-relaxed text-slate-500">
            <code>
              // Describe any app, website, tool, or game in the chat panel to generate multi-file project code here
            </code>
          </pre>
        ) : isEditing && onUpdateFileContent ? (
          <div className="flex flex-1 flex-col overflow-hidden bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-1.5 text-[11px] text-slate-400">
              <span className="font-mono">
                Editing <strong className="text-slate-200">{activeFileKey}</strong> · Press Ctrl/Cmd+S or click Apply &amp; Hot-Reload
              </span>
              {hasUnsavedChanges && (
                <span className="font-semibold text-amber-400">Unsaved changes</span>
              )}
            </div>
            <textarea
              value={draftContent}
              onChange={e => setDraftContent(e.target.value)}
              onKeyDown={e => {
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                  e.preventDefault();
                  handleApplyHotReload();
                }
              }}
              spellCheck={false}
              className="flex-1 resize-none border-0 bg-slate-950 p-4 font-mono text-[12px] leading-relaxed text-slate-100 focus:outline-none"
            />
          </div>
        ) : (
          <div
            ref={codeScrollRef}
            onScroll={e => setScrollTopPx(e.currentTarget.scrollTop)}
            className="flex-1 overflow-auto bg-white p-3 font-mono text-[11.5px] leading-[20px] text-slate-800"
          >
            <table className="w-full border-collapse">
              <tbody>
                {topSpacerPx > 0 && (
                  <tr aria-hidden="true" style={{ height: `${topSpacerPx}px` }}>
                    <td colSpan={2} className="p-0" />
                  </tr>
                )}
                {visibleSlice.map(item => {
                  const isSectionLine = SECTION_MARKER_RE.test(item.text);
                  return (
                    <tr
                      key={item.lineNumber}
                      style={{ height: `${ROW_HEIGHT_PX}px` }}
                      className={isSectionLine ? 'bg-violet-50/70' : 'hover:bg-slate-50/80'}
                    >
                      <td className="w-12 select-none pe-3 text-right align-top text-[10.5px] leading-[20px] tabular-nums text-slate-400">
                        {item.lineNumber}
                      </td>
                      <td
                        className={`whitespace-pre align-top leading-[20px] ${
                          isSectionLine ? 'font-bold text-violet-700' : 'text-slate-800'
                        }`}
                      >
                        {item.text || ' '}
                      </td>
                    </tr>
                  );
                })}
                {bottomSpacerPx > 0 && (
                  <tr aria-hidden="true" style={{ height: `${bottomSpacerPx}px` }}>
                    <td colSpan={2} className="p-0" />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

interface VirtualizedOpfsCodePaneProps {
  fileName: string;
  fallbackCode: string;
  lineCountHint?: number;
}

/**
 * Virtualized60FPSCodeViewer pane for the 32-file 500,000+ line Game Studio Explorer.
 * Mounts only ~45 visible rows on screen (< 5 MB RAM) and reads slices from OPFSVirtualFileSystem.
 */
export function VirtualizedOpfsCodePane({
  fileName,
  fallbackCode,
  lineCountHint = 0,
}: VirtualizedOpfsCodePaneProps) {
  const ROW_H = Virtualized60FPSCodeViewer.ROW_HEIGHT_PX;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(640);
  const [sliceLines, setSliceLines] = useState<{ lineNumber: number; text: string }[]>([]);
  const [totalLines, setTotalLines] = useState(lineCountHint);

  const fallbackLines = useMemo(
    () => (fallbackCode ? fallbackCode.split('\n') : []),
    [fallbackCode]
  );

  useEffect(() => {
    setScrollTop(0);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
      setViewportH(scrollRef.current.clientHeight || 640);
    }
  }, [fileName]);

  useEffect(() => {
    const effectiveTotal = Math.max(lineCountHint, fallbackLines.length);
    setTotalLines(effectiveTotal);
    if (effectiveTotal === 0) {
      setSliceLines([]);
      return;
    }
    const win = Virtualized60FPSCodeViewer.computeWindow(effectiveTotal, scrollTop, viewportH);
    const opfsEntry = OPFSVirtualFileSystem.getManifestEntry(fileName);
    if (opfsEntry) {
      let cancelled = false;
      void Virtualized60FPSCodeViewer.loadSlice(fileName, win.startIdx + 1, Math.max(45, win.mountedRows)).then((res) => {
        if (cancelled) return;
        if (res.lines.length > 0) {
          setTotalLines(res.totalLines);
          setSliceLines(res.lines);
        } else if (fallbackLines.length > 0) {
          const out: { lineNumber: number; text: string }[] = [];
          for (let i = win.startIdx; i < win.endIdx && i < fallbackLines.length; i++) {
            out.push({ lineNumber: i + 1, text: fallbackLines[i] });
          }
          setSliceLines(out);
        }
      });
      return () => { cancelled = true; };
    }
    const out: { lineNumber: number; text: string }[] = [];
    for (let i = win.startIdx; i < win.endIdx && i < fallbackLines.length; i++) {
      out.push({ lineNumber: i + 1, text: fallbackLines[i] });
    }
    setSliceLines(out);
  }, [fileName, fallbackLines, lineCountHint, scrollTop, viewportH]);

  const vWin = Virtualized60FPSCodeViewer.computeWindow(totalLines, scrollTop, viewportH);

  if (!totalLines) {
    return (
      <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-[12px] leading-relaxed text-slate-400 whitespace-pre">
        <code>{`// ${fileName} will stream here via OPFSVirtualFileSystem once built.`}</code>
      </pre>
    );
  }

  return (
    <div
      ref={scrollRef}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      className="min-h-0 flex-1 overflow-auto bg-slate-950 p-3 font-mono text-[11.5px] leading-[20px] text-slate-200"
    >
      <table className="w-full border-collapse">
        <tbody>
          {vWin.topSpacerPx > 0 && (
            <tr aria-hidden="true" style={{ height: `${vWin.topSpacerPx}px` }}>
              <td colSpan={2} className="p-0" />
            </tr>
          )}
          {sliceLines.map((item) => (
            <tr key={item.lineNumber} style={{ height: `${ROW_H}px` }} className="hover:bg-slate-900/70">
              <td className="w-16 select-none pe-3 text-right align-top text-[10.5px] leading-[20px] tabular-nums text-slate-500">
                {item.lineNumber}
              </td>
              <td className="whitespace-pre align-top leading-[20px] text-slate-200">
                {item.text || ' '}
              </td>
            </tr>
          ))}
          {vWin.bottomSpacerPx > 0 && (
            <tr aria-hidden="true" style={{ height: `${vWin.bottomSpacerPx}px` }}>
              <td colSpan={2} className="p-0" />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
