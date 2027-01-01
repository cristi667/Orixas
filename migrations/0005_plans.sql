-- Planul ales și telefonul opțional. Se rulează o singură dată, înainte de publicarea Workerului.
ALTER TABLE reservations ADD COLUMN plan TEXT NOT NULL DEFAULT '';
ALTER TABLE reservations ADD COLUMN phone TEXT NOT NULL DEFAULT '';
