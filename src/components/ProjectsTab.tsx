import { useState, useRef, useEffect } from 'react';
import {
  FolderClock,
  Gamepad2,
  Layers,
  Trash2,
  Search,
  Pencil,
  Check,
  X,
  Calendar,
  Clock,
  AlertCircle,
  Plus,
  Download,
  Upload,
} from 'lucide-react';
import type { SavedProject, CreationType } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';
import { exportProjectsBundleJson, parseImportedProjectsJson } from '@/utils/projectExport';
import { AutoTitleAndEmblemForge } from '@/services/blueprintHelper';

interface ProjectsTabProps {
  creationType: CreationType;
  projects: SavedProject[];
  activeProjectId?: string | null;
  loading: boolean;
  error: string;
  onLoadProject: (project: SavedProject) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (id: string, title: string) => void;
  onImportProjects?: (projects: SavedProject[]) => number;
  onCreateNew: () => void;
}

function formatRelativeDate(iso: string, t: ReturnType<typeof useLanguage>['t']): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return t.projects.justNow;
  if (diffMin < 60) return `${diffMin}${t.projects.mAgo}`;
  if (diffHr < 24) return `${diffHr}${t.projects.hAgo}`;
  if (diffDay < 7) return `${diffDay}${t.projects.dAgo}`;
  if (diffDay < 30) return `${Math.floor(diffDay / 7)}${t.projects.wAgo}`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatFullDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function ProjectsTab({
  creationType,
  projects,
  activeProjectId,
  loading,
  error,
  onLoadProject,
  onDeleteProject,
  onRenameProject,
  onImportProjects,
  onCreateNew,
}: ProjectsTabProps) {
  const { t, language } = useLanguage();
  const isAr = language === 'ar';
  const isGame = creationType === 'game';
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | CreationType>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const filtered = projects.filter(p => {
    const typeMatch = filterType === 'all' || p.creation_type === filterType;
    const searchMatch =
      !search ||
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.prompt.toLowerCase().includes(search.toLowerCase());
    return typeMatch && searchMatch;
  });

  const handleStartRename = (project: SavedProject) => {
    setEditingId(project.id);
    setEditTitle(project.title);
  };

  const handleConfirmRename = () => {
    if (editingId && editTitle.trim()) {
      onRenameProject(editingId, editTitle.trim());
    }
    setEditingId(null);
    setEditTitle('');
  };

  const handleCancelRename = () => {
    setEditingId(null);
    setEditTitle('');
  };

  const handleDelete = (id: string) => {
    onDeleteProject(id);
    setConfirmDeleteId(null);
  };

  const handleExportAllJson = () => {
    if (projects.length === 0) return;
    exportProjectsBundleJson(projects);
    setBackupNotice({
      ok: true,
      text: isAr
        ? `تم تصدير ${projects.length} مشروع كملف JSON`
        : `Exported ${projects.length} project(s) to .JSON`,
    });
    window.setTimeout(() => setBackupNotice(null), 3000);
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedProjectsJson(text);
      if (!parsed.ok) {
        setBackupNotice({ ok: false, text: parsed.error || 'Invalid JSON file.' });
        window.setTimeout(() => setBackupNotice(null), 3500);
        return;
      }
      const importedCount = onImportProjects ? onImportProjects(parsed.projects as SavedProject[]) : 0;
      setBackupNotice({
        ok: true,
        text: isAr
          ? `تم استيراد ${importedCount} مشروع بنجاح`
          : `Imported ${importedCount} project(s) from .JSON`,
      });
      window.setTimeout(() => setBackupNotice(null), 3500);
    } catch {
      setBackupNotice({
        ok: false,
        text: isAr ? 'تعذر قراءة ملف JSON' : 'Could not read JSON file.',
      });
      window.setTimeout(() => setBackupNotice(null), 3500);
    }
  };

  const filterLabels: Record<string, string> = {
    all: t.projects.filterAll,
    game: t.projects.filterGames,
    app: t.projects.filterApps,
  };

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC]">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200/80 bg-white/95 px-5 py-4 backdrop-blur-sm">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 ring-1 ring-amber-200/80">
          <FolderClock size={18} className="text-amber-600" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-900">{t.projects.title}</h2>
          <p className="text-xs text-slate-500">
            {isGame ? t.projects.savedGames : t.projects.savedApps}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJsonFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleExportAllJson}
            disabled={projects.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-40"
          >
            <Download size={12} />
            <span>{isAr ? 'تصدير JSON' : 'Export .JSON'}</span>
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            disabled={!onImportProjects}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 transition-colors hover:border-indigo-300 hover:bg-indigo-100 disabled:opacity-40"
          >
            <Upload size={12} />
            <span>{isAr ? 'استيراد JSON' : 'Import .JSON'}</span>
          </button>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold tabular-nums text-slate-600">
            {filtered.length} {filtered.length === 1 ? t.projects.projectCount : t.projects.projectCountPlural}
          </span>
        </div>
      </div>
      {backupNotice && (
        <div
          className={`border-b px-5 py-2 text-xs font-semibold ${
            backupNotice.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {backupNotice.text}
        </div>
      )}

      {/* Search + filter bar */}
      <div className="flex items-center gap-3 border-b border-slate-200/80 bg-white px-5 py-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t.projects.searchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 ps-9 pe-3 text-xs text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
          />
        </div>
        <div className="flex gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {(['all', 'game', 'app'] as const).map(type => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                filterType === type
                  ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {filterLabels[type]}
            </button>
          ))}
        </div>
      </div>

      {/* Project list */}
      <div className="flex-1 overflow-y-auto p-5">
        {error && (
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
            <AlertCircle size={16} className="shrink-0 text-red-500" />
            <p className="flex-1 text-sm text-red-700">{error}</p>
          </div>
        )}

        {loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
            <p className="text-sm font-medium text-slate-500">{t.projects.loadingProjects}</p>
          </div>
        ) : filtered.length === 0 ? (
          /* Empty state */
          <div className="flex h-full flex-col items-center justify-center gap-5">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-slate-200 bg-white shadow-sm">
              <FolderClock size={34} className="text-slate-400" />
            </div>
            <div className="text-center">
              <p className="text-base font-bold text-slate-800">
                {projects.length === 0 ? t.projects.noProjects : t.projects.noMatches}
              </p>
              <p className="mt-1 max-w-xs text-sm text-slate-500">
                {projects.length === 0 ? t.projects.noProjectsDesc : t.projects.noMatchesDesc}
              </p>
            </div>
            {projects.length === 0 && (
              <button
                onClick={onCreateNew}
                className="group flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-lg hover:shadow-indigo-500/30 active:translate-y-0 active:scale-[0.98]"
              >
                <Plus size={16} className="transition-transform group-hover:rotate-90" />
                {isGame ? t.projects.createFirstGame : t.projects.createFirstApp}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filtered.map(project => {
              const projectIsGame = project.creation_type === 'game';
              const isEditing = editingId === project.id;
              const isConfirmingDelete = confirmDeleteId === project.id;
              const isActive = activeProjectId === project.id;

              return (
                <div
                  key={project.id}
                  className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-indigo-500/10 ${
                    isActive
                      ? 'border-indigo-400 ring-2 ring-indigo-500/20'
                      : 'border-slate-200/90 hover:border-indigo-300'
                  }`}
                >
                  {/* Top accent bar */}
                  <div
                    className={`h-1 w-full ${
                      projectIsGame
                        ? 'bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500'
                        : 'bg-gradient-to-r from-emerald-500 to-cyan-500'
                    }`}
                  />

                  <div className="flex flex-1 flex-col p-4">
                    {/* Title + type badge */}
                    <div className="mb-3 flex items-start gap-3">
                      {projectIsGame ? (
                        <img
                          src={
                            AutoTitleAndEmblemForge.generate({
                              prompt: project.title || project.prompt || 'game',
                              accentColor: '#6366f1',
                            }).emblemDataUri
                          }
                          alt=""
                          className="h-9 w-9 shrink-0 rounded-xl shadow-xs ring-1 ring-indigo-200/70"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                          <Gamepad2 size={17} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              ref={editInputRef}
                              value={editTitle}
                              onChange={e => setEditTitle(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') handleConfirmRename();
                                if (e.key === 'Escape') handleCancelRename();
                              }}
                              className="w-full rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-sm font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                            <button
                              onClick={handleConfirmRename}
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 transition-colors hover:bg-emerald-100"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              onClick={handleCancelRename}
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <h3 className="truncate text-sm font-bold text-slate-900">{project.title}</h3>
                            {isActive && (
                              <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                {t.projects.active}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-400">
                          <span className="flex items-center gap-1" title={formatFullDate(project.created_at)}>
                            <Calendar size={10} />
                            {formatRelativeDate(project.created_at, t)}
                          </span>
                          {project.updated_at !== project.created_at && (
                            <span className="flex items-center gap-1 text-slate-400" title={formatFullDate(project.updated_at)}>
                              <Clock size={10} />
                              {formatRelativeDate(project.updated_at, t)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Prompt preview */}
                    <p className="mb-4 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-500">
                      {project.prompt}
                    </p>

                    {/* Action bar */}
                    <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
                      {isConfirmingDelete ? (
                        <>
                          <span className="flex-1 text-xs font-medium text-red-600">{t.projects.deleteConfirm}</span>
                          <button
                            onClick={() => handleDelete(project.id)}
                            className="flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-rose-700 active:scale-[0.98]"
                          >
                            <Check size={12} /> {t.projects.confirm}
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="flex items-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/75 px-3 py-1.5 text-xs font-semibold text-sky-700 transition-all hover:border-sky-300 hover:bg-sky-100 active:scale-[0.98]"
                          >
                            <X size={12} /> {t.projects.cancel}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => onLoadProject(project)}
                            className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-md hover:shadow-indigo-500/30 active:translate-y-0 active:scale-[0.98]"
                          >
                            <Plus size={12} />
                            {isActive ? t.projects.switchReload : t.projects.openInEditor}
                          </button>
                          <button
                            onClick={() => handleStartRename(project)}
                            className="ms-auto inline-flex h-8 items-center gap-1 rounded-full border border-sky-200/90 bg-sky-50/75 px-2.5 text-[11px] font-semibold text-sky-700 transition-all hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900 active:scale-[0.98]"
                            title={t.projects.rename}
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(project.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-sky-200/90 bg-sky-50/75 px-2.5 text-[11px] font-semibold text-slate-600 transition-all hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 active:scale-[0.98]"
                            title={t.projects.delete}
                          >
                            <Trash2 size={12} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
