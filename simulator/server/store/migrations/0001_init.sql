-- Schema of design.md "DB schema outline". Times are Unix seconds; emails are lowercase.
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  is_admin INTEGER NOT NULL DEFAULT 0,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'th')),
  pace TEXT NOT NULL DEFAULT 'normal' CHECK (pace IN ('light', 'normal', 'intense')),
  llm_notice_ack_at INTEGER,
  created_at INTEGER NOT NULL
);
-- The single profile of auth mode local.
INSERT INTO users (email, created_at) VALUES ('local', CAST(strftime('%s', 'now') AS INTEGER));

CREATE TABLE whitelist (
  email TEXT PRIMARY KEY,
  added_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  id_hash TEXT PRIMARY KEY, -- sha256 hex of the cookie value; the raw id is never stored
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE progress (
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('done', 'placed_out')),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, topic_id)
);

CREATE TABLE placement (
  user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  taken_at INTEGER NOT NULL,
  placed_out_json TEXT NOT NULL
);

CREATE TABLE reviews (
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  box INTEGER NOT NULL CHECK (box BETWEEN 1 AND 5),
  due_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE mock_sessions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  finished_at INTEGER
);

CREATE TABLE attempts (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  mock_session_id INTEGER REFERENCES mock_sessions (id),
  answer_text TEXT NOT NULL,
  auto_correct INTEGER,
  user_points_json TEXT, -- self-grade or per-point override; drives the result when present
  llm_points_json TEXT,
  llm_feedback TEXT,
  result TEXT CHECK (result IN ('correct', 'partial', 'wrong')), -- NULL until graded
  created_at INTEGER NOT NULL
);
CREATE INDEX attempts_user_item ON attempts (user_id, item_id);

CREATE TABLE spend (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  day TEXT NOT NULL, -- UTC date
  reserved_usd REAL NOT NULL,
  settled_usd REAL,
  created_at INTEGER NOT NULL
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT INTO settings (key, value) VALUES ('cap_per_user_usd', '1'), ('cap_global_usd', '3');
