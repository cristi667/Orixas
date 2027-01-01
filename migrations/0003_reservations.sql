-- Orixas: rezervare gratuită cu confirmare pe email.
-- Worker-ul creează singur tabela (ensureSchema); fișierul este pentru rulare manuală.
-- Tabelele vechi (accounts, withdrawals, founder_*) nu mai sunt folosite și nu sunt șterse.

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  cui TEXT NOT NULL,
  role TEXT NOT NULL,
  firms_count INTEGER NOT NULL DEFAULT 1,
  marketing_consent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  seat_number INTEGER,
  token_hash TEXT NOT NULL,
  token_expires_at TEXT NOT NULL,
  last_sent_at TEXT NOT NULL,
  terms_version TEXT NOT NULL,
  created_at TEXT NOT NULL,
  confirmed_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_email ON reservations (email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_seat ON reservations (seat_number);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_token ON reservations (token_hash);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_cui
  ON reservations (cui) WHERE status IN ('confirmed', 'waitlist');
