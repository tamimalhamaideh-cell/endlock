-- Endlock Chat (Endlock Nexus Engine)
-- Neon / Supabase PostgreSQL Schema
-- Zero-server-cost guest mode uses browser localStorage automatically.
-- Set DATABASE_URL in Cloudflare Workers / server environment to enable cross-device PostgreSQL sync.

CREATE TABLE IF NOT EXISTS users_preferences (
  user_id        TEXT PRIMARY KEY,
  language       TEXT NOT NULL DEFAULT 'en',
  theme          TEXT NOT NULL DEFAULT 'light',
  default_mode   TEXT NOT NULL DEFAULT 'general',
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_threads (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL DEFAULT 'guest',
  title             TEXT NOT NULL,
  folder_tag        TEXT NOT NULL DEFAULT 'General',
  mode              TEXT NOT NULL DEFAULT 'general',
  is_pinned         BOOLEAN NOT NULL DEFAULT FALSE,
  rolling_summary   TEXT NOT NULL DEFAULT '',
  compressed_count  INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_threads_user_updated
  ON chat_threads (user_id, is_pinned DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id          TEXT PRIMARY KEY,
  thread_id   TEXT NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content     TEXT NOT NULL,
  model_used  TEXT,
  sources     JSONB NOT NULL DEFAULT '[]'::jsonb,
  math_facts  JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_thread_created
  ON chat_messages (thread_id, created_at ASC);

CREATE TABLE IF NOT EXISTS chat_file_metadata (
  id          TEXT PRIMARY KEY,
  thread_id   TEXT NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  file_name   TEXT NOT NULL,
  mime_type   TEXT NOT NULL,
  size_bytes  INTEGER NOT NULL DEFAULT 0,
  char_count  INTEGER NOT NULL DEFAULT 0,
  strategy    TEXT NOT NULL CHECK (strategy IN ('direct', 'bm25-rag')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_file_metadata_thread
  ON chat_file_metadata (thread_id, created_at DESC);
