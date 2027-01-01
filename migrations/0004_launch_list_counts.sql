-- Lista pentru anunțul de lansare și contoarele zilnice. Workerul le creează singur la prima cerere.
CREATE TABLE IF NOT EXISTS launch_list (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  token_hash TEXT NOT NULL UNIQUE,
  token_expires_at TEXT NOT NULL,
  last_sent_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  confirmed_at TEXT
);
CREATE TABLE IF NOT EXISTS daily_counts (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  total INTEGER NOT NULL,
  PRIMARY KEY (day, event)
);
