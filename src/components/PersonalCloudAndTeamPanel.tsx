import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Database,
  Eye,
  EyeOff,
  Link2,
  RotateCcw,
  Shield,
  Users,
} from 'lucide-react';
import {
  connectServerlessTeamRoom,
  loadPersonalCloudDbConfig,
  migratePgliteToPersonalCloud,
  readTeamRoomFromUrl,
  resetToLocalPglite,
  type CrdtStateSnapshot,
  type MigrationSwapResult,
  type PersonalCloudDbConfig,
  type ServerlessTeamRoomHandle,
} from '@/services/personalCloudAndTeamBridge';

interface PersonalCloudAndTeamPanelProps {
  appId: string;
  schemaSql?: string;
}

export const PersonalCloudAndTeamPanel: React.FC<PersonalCloudAndTeamPanelProps> = ({
  appId,
  schemaSql,
}) => {
  // 1. Personal Cloud Migration Bridge (PGlite Local -> Supabase / Neon)
  const [dbConfig, setDbConfig] = useState<PersonalCloudDbConfig>(() =>
    loadPersonalCloudDbConfig(appId)
  );
  const [provider, setProvider] = useState<'supabase' | 'neon'>(() =>
    dbConfig.provider === 'neon' ? 'neon' : 'supabase'
  );
  const [endpointUrl, setEndpointUrl] = useState<string>(dbConfig.endpointUrl || '');
  const [apiKey, setApiKey] = useState<string>(dbConfig.apiKey || '');
  const [revealKey, setRevealKey] = useState<boolean>(false);
  const [migrationResult, setMigrationResult] = useState<MigrationSwapResult | null>(null);
  const [migrating, setMigrating] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadPersonalCloudDbConfig(appId);
    setDbConfig(loaded);
    setProvider(loaded.provider === 'neon' ? 'neon' : 'supabase');
    setEndpointUrl(loaded.endpointUrl || '');
    setApiKey(loaded.apiKey || '');
    setMigrationResult(null);
  }, [appId]);

  // 2. Serverless Multi-User Team Room (CRDT + WebRTC/BroadcastChannel)
  const roomHandleRef = useRef<ServerlessTeamRoomHandle | null>(null);
  const [roomSnapshot, setRoomSnapshot] = useState<CrdtStateSnapshot | null>(null);
  const [roomShareLink, setRoomShareLink] = useState<string>('');
  const [peerLabel, setPeerLabel] = useState<string>('Founder');
  const [syncDraft, setSyncDraft] = useState<string>('checkoutFlowReady: true');

  // Auto-join if opened via encrypted team room share URL
  useEffect(() => {
    const fromUrl = readTeamRoomFromUrl();
    if (fromUrl && !roomHandleRef.current) {
      const handle = connectServerlessTeamRoom({
        roomId: fromUrl.roomId,
        keyB64: fromUrl.keyB64,
        peerLabel,
        onStateChange: (snap) => setRoomSnapshot(snap),
      });
      roomHandleRef.current = handle;
      setRoomShareLink(handle.shareLink);
      setRoomSnapshot(handle.getSnapshot());
    }
    return () => {
      roomHandleRef.current?.close();
      roomHandleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyText = (key: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const handleMigrateSwap = async () => {
    setMigrating(true);
    try {
      const res = await migratePgliteToPersonalCloud({
        appId,
        provider,
        endpointUrl,
        apiKey,
        schemaSql,
      });
      setMigrationResult(res);
      if (res.ok) {
        setDbConfig(res.config);
      }
    } finally {
      setMigrating(false);
    }
  };

  const handleRevertLocal = () => {
    const localCfg = resetToLocalPglite(appId);
    setDbConfig(localCfg);
    setMigrationResult(null);
  };

  const handleStartRoom = () => {
    roomHandleRef.current?.close();
    const handle = connectServerlessTeamRoom({
      peerLabel: peerLabel.trim() || 'Teammate',
      onStateChange: (snap) => setRoomSnapshot(snap),
    });
    roomHandleRef.current = handle;
    setRoomShareLink(handle.shareLink);
    setRoomSnapshot(handle.getSnapshot());
  };

  const handleLeaveRoom = () => {
    roomHandleRef.current?.close();
    roomHandleRef.current = null;
    setRoomSnapshot(null);
    setRoomShareLink('');
  };

  const handleBroadcastSync = async () => {
    const h = roomHandleRef.current;
    if (!h) return;
    await Promise.all([
      h.publishCursor('src/App.tsx', Math.floor(1 + Math.random() * 40), 12),
      h.publishSharedState('liveNote', syncDraft.trim() || 'Synced'),
    ]);
  };

  const cursorsList = roomSnapshot ? Object.values(roomSnapshot.cursors) : [];
  const sharedKeysCount = roomSnapshot ? Object.keys(roomSnapshot.sharedState).length : 0;

  return (
    <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-purple-200 bg-purple-50 text-[#7C3AED]">
            <Cloud size={16} />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">
              ☁️ Go Live on Personal Cloud &amp; Team Room
            </h3>
            <p className="text-xs text-slate-500">
              Keep PGlite local by default or migrate to your personal Supabase/Neon + encrypted P2P rooms ($0 server cost).
            </p>
          </div>
        </div>
        <span
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
            dbConfig.provider === 'pglite-local'
              ? 'border-blue-200 bg-blue-50 text-[#2563EB]'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {dbConfig.provider === 'pglite-local'
            ? 'PGlite (Local Default)'
            : dbConfig.provider === 'supabase'
              ? 'Live: Personal Supabase'
              : 'Live: Personal Neon'}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 1. Personal Cloud Migration Bridge */}
        <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
              <Database size={14} className="text-[#2563EB]" />
              <span>Personal Cloud DB Bridge (Supabase / Neon)</span>
            </div>
            {dbConfig.provider !== 'pglite-local' && (
              <button
                type="button"
                onClick={handleRevertLocal}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900"
              >
                <RotateCcw size={11} />
                <span>Revert to PGlite</span>
              </button>
            )}
          </div>

          <div className="flex gap-2">
            {(['supabase', 'neon'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProvider(p)}
                className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  provider === p
                    ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                    : 'border-slate-900/15 bg-white text-slate-800 hover:border-[#7C3AED]'
                }`}
              >
                {p === 'supabase' ? 'Supabase' : 'Neon Postgres'}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <input
              type="url"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              placeholder={
                provider === 'supabase'
                  ? 'https://your-project.supabase.co'
                  : 'https://ep-your-db.neon.tech/sql'
              }
              className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
            />
            <div className="flex items-center gap-1.5">
              <input
                type={revealKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={provider === 'supabase' ? 'Personal Supabase Anon Key' : 'Personal Neon API Key'}
                className="flex-1 rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
              />
              <button
                type="button"
                aria-label="Toggle API key visibility"
                onClick={() => setRevealKey((v) => !v)}
                className="rounded-lg border border-slate-900/15 bg-white p-1.5 text-slate-700 hover:text-slate-950"
              >
                {revealKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={migrating}
            onClick={() => void handleMigrateSwap()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#6D28D9] disabled:opacity-60"
          >
            <Shield size={13} />
            <span>
              {migrating ? 'Exporting Schemas & Swapping…' : 'Export SQL + RLS & Swap Adapter'}
            </span>
          </button>

          {migrationResult && (
            <div
              className={`rounded-lg border p-2.5 text-[11px] ${
                migrationResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              <p className="font-bold">{migrationResult.statusMessage}</p>
              {migrationResult.ok && migrationResult.migrationSql && (
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText('sql', migrationResult.migrationSql)}
                    className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2 py-1 text-[10px] font-bold text-emerald-900"
                  >
                    {copiedId === 'sql' ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedId === 'sql' ? 'Copied SQL' : 'Copy SQL + RLS + Seeds'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText('adapter', migrationResult.adapterSnippet)}
                    className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2 py-1 text-[10px] font-bold text-emerald-900"
                  >
                    {copiedId === 'adapter' ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedId === 'adapter' ? 'Copied Adapter' : 'Copy Cloud Adapter'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. Serverless Multi-User Team Room (CRDT + WebRTC/BroadcastChannel) */}
        <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
              <Users size={14} className="text-[#7C3AED]" />
              <span>Serverless P2P Team Room (CRDT + WebRTC)</span>
            </div>
            {roomSnapshot && (
              <span className="font-mono text-[11px] font-bold text-emerald-700">
                {cursorsList.length} peer(s) · clk:{roomSnapshot.lamportClock}
              </span>
            )}
          </div>

          {!roomSnapshot ? (
            <div className="space-y-2.5">
              <input
                type="text"
                value={peerLabel}
                onChange={(e) => setPeerLabel(e.target.value)}
                placeholder="Your collaborator name"
                className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#7C3AED]"
              />
              <button
                type="button"
                onClick={handleStartRoom}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-900/15 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
              >
                <Link2 size={13} className="text-[#2563EB]" />
                <span>Create Encrypted P2P Room Link</span>
              </button>
              <p className="text-[11px] text-slate-500">
                Generates an AES-GCM encrypted URL syncing code edits, collaborator cursors, and shared state via WebRTC/BroadcastChannel with zero servers.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={roomShareLink}
                  className="flex-1 rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800 outline-none"
                />
                <button
                  type="button"
                  onClick={() => copyText('room', roomShareLink)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-xs font-bold text-white"
                >
                  {copiedId === 'room' ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedId === 'room' ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {cursorsList.map((c) => (
                  <span
                    key={c.peerId}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-900/15 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-800"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: c.color }}
                    />
                    {c.label} · L{c.line}:C{c.column}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={syncDraft}
                  onChange={(e) => setSyncDraft(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-900/15 bg-white px-2.5 py-1 font-mono text-[11px] text-slate-900 outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleBroadcastSync()}
                  className="rounded-lg border border-slate-900/15 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-900 hover:border-[#7C3AED]"
                >
                  Sync CRDT ({sharedKeysCount})
                </button>
                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700"
                >
                  Leave
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
