-- Ambasadori, codul de recomandare și interesul pentru testare. Se rulează o singură dată, înainte de publicarea Workerului.
-- seat_number rămâne în tabelă, dar nu se mai folosește: rezervările nu mai au limită.
ALTER TABLE reservations ADD COLUMN ref TEXT NOT NULL DEFAULT '';
ALTER TABLE reservations ADD COLUMN wants_test INTEGER NOT NULL DEFAULT 0;
ALTER TABLE launch_list ADD COLUMN ref TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS ambassadors (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
