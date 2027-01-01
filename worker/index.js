/**
 * Orixas backend (Cloudflare Worker + D1).
 *
 * Public:
 *   GET  /api/founder                 -> câte locuri Founder sunt ocupate
 *   POST /api/reservations            -> salvează cererea și trimite linkul de confirmare
 *   POST /api/reservations/confirm    -> { token } ocupă locul (sau trece pe lista de așteptare)
 *   POST /api/reservations/cancel     -> { token } șterge rezervarea și datele ei
 *   POST /api/launch-list             -> { email } trimite linkul de confirmare pentru anunțul de lansare
 *   POST /api/launch-list/confirm     -> { token }
 *   POST /api/launch-list/remove      -> { token } șterge adresa
 *   POST /api/count                   -> { page } sau { answer } adună 1 la contorul zilei, fără date despre vizitator
 *
 * Administrare (header `Authorization: Bearer <ADMIN_TOKEN>`):
 *   GET  /api/admin/reservations
 *   POST /api/admin/reservations/:id/seat     -> dă un loc liber cuiva de pe lista de așteptare
 *   POST /api/admin/reservations/:id/delete   -> șterge rezervarea și eliberează locul
 *   POST /api/admin/indexnow                  -> anunță Bing și alte motoare că paginile s-au schimbat
 *   POST /api/admin/launch-list/:id/delete    -> scoate adresa de pe lista de lansare
 *
 * Variabile: RESEND_API_KEY, ADMIN_TOKEN (secrete); EMAIL_FROM, EMAIL_REPLY_TO, SITE_URL (wrangler.jsonc);
 *            RESEND_API_BASE (doar pentru teste).
 */

import { parseCui } from "../src/assets/js/cui.js";
import { PLANS, priceLabel } from "../src/assets/js/pricing.js";
import { ANSWERS } from "../src/assets/js/raspunsuri.js";

const TOTAL_SEATS = 20;
const TOKEN_HOURS = 48;
const PENDING_RETENTION_DAYS = 7;
const RESEND_COOLDOWN_MS = 60 * 1000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 8;
const MAX_COUNTS_PER_WINDOW = 120;
const STATS_DAYS = 30;
const MAX_LOGIN_FAILURES = 12;
const TERMS_VERSION = "2027-01-01-planuri";

/* Paginile numărate separat; restul intră doar la „pagini”. */
const COUNTED_PAGES = { "/demo": "demo", "/incepe": "incepe", "/rezerva": "formular" };

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
const ID_RE = "([0-9a-f-]{36})";
const ROLES = ["antreprenor", "contabil"];

/* Adresele site-ului vechi. */
const REDIRECTS = {
  "/app": "/demo",
  "/pricing": "/pret",
  "/faq": "/pret",
  "/auth": "/rezerva",
  "/rezervare": "/rezerva",
  "/arhitectura": "/securitate",
  "/terms": "/termeni",
  "/privacy": "/confidentialitate",
  "/retragere": "/anulare"
};

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS reservations (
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
     confirmed_at TEXT,
     plan TEXT NOT NULL DEFAULT '',
     phone TEXT NOT NULL DEFAULT ''
   )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_email ON reservations (email)",
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_seat ON reservations (seat_number)",
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_token ON reservations (token_hash)",
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_cui
     ON reservations (cui) WHERE status IN ('confirmed', 'waitlist')`,
  `CREATE TABLE IF NOT EXISTS launch_list (
     id TEXT PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     status TEXT NOT NULL DEFAULT 'pending',
     token_hash TEXT NOT NULL UNIQUE,
     token_expires_at TEXT NOT NULL,
     last_sent_at TEXT NOT NULL,
     created_at TEXT NOT NULL,
     confirmed_at TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS daily_counts (
     day TEXT NOT NULL,
     event TEXT NOT NULL,
     total INTEGER NOT NULL,
     PRIMARY KEY (day, event)
   )`
];

/* Primul loc liber din 1..TOTAL_SEATS, sau NULL. */
const FREE_SEAT = `(WITH RECURSIVE seq(n) AS (
    SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < ${TOTAL_SEATS}
  ) SELECT MIN(n) FROM seq
    WHERE n NOT IN (SELECT seat_number FROM reservations WHERE seat_number IS NOT NULL))`;

/* ------------------------------------------------------------------ helpers */

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function fail(error, message, status = 400, details = null) {
  return json({ ok: false, error, message, details }, status);
}

async function readJson(request) {
  const body = await request.json().catch(() => null);
  return body && typeof body === "object" ? body : {};
}

const text = (value) => (typeof value === "string" ? value.trim() : "");
const hours = (n) => new Date(Date.now() + n * 3600 * 1000).toISOString();
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function sha256(value) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function newToken() {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  return { token, hash: await sha256(token) };
}

/** Compară hash-urile, ca durata să nu depindă de câte caractere se potrivesc. */
async function sameSecret(a, b) {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

const counters = new Map();

function hit(key) {
  const now = Date.now();
  if (counters.size > 5000) {
    for (const [k, v] of counters) if (now - v.first > WINDOW_MS) counters.delete(k);
  }
  const entry = counters.get(key);
  if (!entry || now - entry.first > WINDOW_MS) {
    counters.set(key, { first: now, count: 1 });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

function hits(key) {
  const entry = counters.get(key);
  return entry && Date.now() - entry.first <= WINDOW_MS ? entry.count : 0;
}

const ipOf = (request) => request.headers.get("cf-connecting-ip") || "local";

const schemaReady = new WeakMap();

function ensureSchema(env) {
  if (!env.DB) return Promise.reject(new Error("D1 binding DB is not configured"));
  if (!schemaReady.has(env.DB)) {
    schemaReady.set(
      env.DB,
      env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql))).catch((error) => {
        schemaReady.delete(env.DB);
        throw error;
      })
    );
  }
  return schemaReady.get(env.DB);
}

async function founderState(env) {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS taken FROM reservations WHERE seat_number IS NOT NULL"
  ).first();
  const taken = Math.min(TOTAL_SEATS, Number(row?.taken) || 0);
  return { total: TOTAL_SEATS, taken, remaining: TOTAL_SEATS - taken, soldOut: taken >= TOTAL_SEATS };
}

/** Adună 1 la contorul zilei. O eroare aici nu trebuie să strice cererea vizitatorului. */
async function count(env, ...events) {
  const day = new Date().toISOString().slice(0, 10);
  const statement = env.DB.prepare(
    `INSERT INTO daily_counts (day, event, total) VALUES (?1, ?2, 1)
     ON CONFLICT (day, event) DO UPDATE SET total = total + 1`
  );
  await env.DB.batch(events.map((event) => statement.bind(day, event))).catch((error) =>
    console.error("count failed", String(error?.message || error))
  );
}

async function countPage(env, request) {
  const sameSite = (request.headers.get("sec-fetch-site") || "same-origin") === "same-origin";
  if (sameSite && hit("count:" + ipOf(request)) <= MAX_COUNTS_PER_WINDOW) {
    const { page, answer } = await readJson(request);
    if (answer !== undefined) {
      if (ANSWERS.has(answer)) await count(env, answer);
    } else {
      const event = COUNTED_PAGES[text(page)];
      await count(env, "pagini", ...(event ? [event] : []));
    }
  }
  return new Response(null, { status: 204 });
}

/* -------------------------------------------------------------------- email */

const emailConfigured = (env) => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

function siteUrl(env, request) {
  return String(env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, "");
}

function emailHtml(paragraphs, button) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${p}</p>`).join("");
  const action = button
    ? `<p style="margin:24px 0"><a href="${button.url}" style="background:#15173d;color:#fff;padding:14px 22px;text-decoration:none;font-weight:bold;display:inline-block">${button.label}</a></p>`
    : "";
  return `<div style="font:16px/1.5 Arial,sans-serif;color:#15173d;max-width:560px">${body}${action}</div>`;
}

async function sendEmail(env, to, subject, html, key) {
  const base = String(env.RESEND_API_BASE || "https://api.resend.com").replace(/\/+$/, "");
  const response = await fetch(base + "/emails", {
    method: "POST",
    headers: {
      authorization: "Bearer " + env.RESEND_API_KEY,
      "content-type": "application/json",
      "idempotency-key": key
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], reply_to: env.EMAIL_REPLY_TO || undefined, subject, html })
  });
  if (!response.ok) throw new Error("Resend HTTP " + response.status);
}

function sendConfirmRequest(env, site, row, token) {
  return sendEmail(
    env,
    row.email,
    "Confirmă rezervarea locului Founder Orixas",
    emailHtml(
      [
        `Ai cerut un loc Founder Orixas pentru firma cu CUI ${row.cui}.`,
        `Apasă butonul ca să confirmi. Linkul este valabil ${TOKEN_HOURS} de ore. Rezervarea este gratuită.`,
        "Dacă nu ai făcut tu cererea, ignoră mesajul. Locul nu se ocupă, iar datele se șterg automat."
      ],
      { url: `${site}/confirmare#${token}`, label: "Confirmă rezervarea" }
    ),
    "confirm/" + token.slice(0, 16)
  );
}

function sendStatus(env, site, row, token) {
  const seat = row.status === "confirmed";
  return sendEmail(
    env,
    row.email,
    seat ? `Locul tău Founder Orixas: ${row.seat_number}` : "Ești pe lista de așteptare Orixas",
    emailHtml([
      seat
        ? `Locul Founder cu numărul ${row.seat_number} este rezervat pentru firma cu CUI ${row.cui}.`
        : `Toate cele ${TOTAL_SEATS} de locuri sunt ocupate. Firma cu CUI ${row.cui} este pe lista de așteptare și îți scriem dacă se eliberează un loc.`,
      ...(PLANS[row.plan] ? [`Planul ales: ${PLANS[row.plan].name}, ${priceLabel(row.plan)} pe lună. Îl poți schimba până la activare.`] : []),
      "Nu ai nimic de plătit acum. Îți scriem înainte de lansare, iar atunci decizi dacă activezi abonamentul.",
      `Te-ai răzgândit? <a href="${site}/anulare#${token}">Anulează rezervarea</a> și îți ștergem datele.`
    ]),
    row.status + "/" + token.slice(0, 16)
  );
}

function sendLaunchConfirm(env, site, email, token) {
  return sendEmail(
    env,
    email,
    "Confirmă că vrei anunțul de lansare Orixas",
    emailHtml(
      [
        "Ai cerut să te anunțăm când se lansează Orixas. Îți vom scrie o singură dată, la lansare.",
        `Apasă butonul ca să confirmi. Linkul este valabil ${TOKEN_HOURS} de ore. După confirmare, din același link te poți scoate oricând de pe listă.`,
        "Dacă nu ai făcut tu cererea, ignoră mesajul, iar adresa se șterge automat."
      ],
      { url: `${site}/anunt#${token}`, label: "Anunță-mă la lansare" }
    ),
    "launch/" + token.slice(0, 16)
  );
}

/* -------------------------------------------------------------- reservations */

const validEmail = (email) => email.length <= 120 && EMAIL_RE.test(email);

function validate(body) {
  const errors = [];
  const email = text(body.email).toLowerCase();
  const role = text(body.role);
  const cui = parseCui(text(body.cui));
  const plan = text(body.plan);
  const phone = text(body.phone);
  const firmsCount = role === "contabil" ? Number(body.firmsCount) : 1;

  if (!validEmail(email)) {
    errors.push({ field: "email", message: "Scrie o adresă de email completă, de exemplu ana@firma.ro." });
  }
  if (!ROLES.includes(role)) {
    errors.push({ field: "role", message: "Alege dacă ești antreprenor sau contabil." });
  }
  if (!cui) {
    errors.push({ field: "cui", message: "CUI-ul nu este valid. Verifică cifrele de pe certificatul de înregistrare." });
  }
  if (!Number.isInteger(firmsCount) || firmsCount < 1 || firmsCount > 5000) {
    errors.push({ field: "firmsCount", message: "Scrie numărul de firme, între 1 și 5000." });
  }
  if (!Object.hasOwn(PLANS, plan)) {
    errors.push({ field: "plan", message: "Alege un plan. Îl poți schimba până la activare." });
  }
  if (phone && !/^\+?[\d\s().-]{9,20}$/.test(phone)) {
    errors.push({ field: "phone", message: "Numărul nu pare complet. Îl poți lăsa gol." });
  }
  if (body.consentLegal !== true) {
    errors.push({ field: "consentLegal", message: "Bifează acordul ca să poți rezerva." });
  }
  return { errors, data: { email, role, cui, firmsCount, plan, phone, marketing: body.marketingConsent === true ? 1 : 0 } };
}

async function createReservation(env, request) {
  if (hit("reserve:" + ipOf(request)) > MAX_REQUESTS_PER_WINDOW) {
    return fail("TOO_MANY", "Prea multe încercări. Reia peste 10 minute.", 429);
  }

  const { errors, data } = validate(await readJson(request));
  if (errors.length) return fail("VALIDATION", "Verifică datele marcate.", 422, errors);

  if (!emailConfigured(env)) {
    return fail("EMAIL_NOT_CONFIGURED", "Rezervările nu sunt deschise încă. Revino în curând.", 503);
  }

  const now = new Date().toISOString();
  await env.DB.prepare("DELETE FROM reservations WHERE status = 'pending' AND created_at < ?1")
    .bind(hours(-24 * PENDING_RETENTION_DAYS))
    .run();

  /* Răspunsul e identic indiferent dacă adresa există deja, ca să nu se poată afla cine a rezervat. */
  const accepted = json({ ok: true, email: data.email, validHours: TOKEN_HOURS }, 202);

  const existing = await env.DB.prepare("SELECT * FROM reservations WHERE email = ?1").bind(data.email).first();
  if (existing && Date.now() - Date.parse(existing.last_sent_at) < RESEND_COOLDOWN_MS) return accepted;

  const { token, hash } = await newToken();
  const site = siteUrl(env, request);

  try {
    if (existing && existing.status !== "pending") {
      await env.DB.prepare("UPDATE reservations SET token_hash = ?2, last_sent_at = ?3 WHERE id = ?1")
        .bind(existing.id, hash, now)
        .run();
      await sendStatus(env, site, existing, token);
      return accepted;
    }

    await env.DB.prepare(
      `INSERT INTO reservations
         (id, email, cui, role, firms_count, marketing_consent, token_hash, token_expires_at,
          last_sent_at, terms_version, created_at, plan, phone)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?9, ?11, ?12)
       ON CONFLICT (email) DO UPDATE SET
         cui = excluded.cui, role = excluded.role, firms_count = excluded.firms_count,
         marketing_consent = excluded.marketing_consent, token_hash = excluded.token_hash,
         token_expires_at = excluded.token_expires_at, last_sent_at = excluded.last_sent_at,
         terms_version = excluded.terms_version, created_at = excluded.created_at,
         plan = excluded.plan, phone = excluded.phone
       WHERE reservations.status = 'pending'`
    )
      .bind(
        crypto.randomUUID(), data.email, data.cui, data.role, data.firmsCount, data.marketing,
        hash, hours(TOKEN_HOURS), now, TERMS_VERSION, data.plan, data.phone
      )
      .run();
    await sendConfirmRequest(env, site, data, token);
    await count(env, "cereri");
  } catch (error) {
    console.error("reservation email failed", String(error?.message || error));
    /* Fără asta, o nouă încercare ar fi oprită de pauza dintre emailuri. */
    await env.DB.prepare("UPDATE reservations SET last_sent_at = ?2 WHERE email = ?1")
      .bind(data.email, new Date(0).toISOString())
      .run();
    return fail("EMAIL_FAILED", "Emailul de confirmare nu a putut fi trimis. Încearcă din nou.", 502);
  }
  return accepted;
}

async function findByToken(env, request, table = "reservations") {
  const token = text((await readJson(request)).token);
  if (!/^[0-9a-f]{64}$/.test(token)) return { token, row: null };
  const row = await env.DB.prepare(`SELECT * FROM ${table} WHERE token_hash = ?1`)
    .bind(await sha256(token))
    .first();
  return { token, row };
}

/** Dă primul loc liber. Întoarce rândul actualizat sau null dacă nu mai sunt locuri. */
function takeSeat(env, id) {
  return env.DB.prepare(
    `UPDATE reservations
        SET status = 'confirmed', seat_number = ${FREE_SEAT}, confirmed_at = COALESCE(confirmed_at, ?2)
      WHERE id = ?1 AND seat_number IS NULL AND ${FREE_SEAT} IS NOT NULL
      RETURNING *`
  )
    .bind(id, new Date().toISOString())
    .first();
}

const statusBody = async (env, row) => ({
  ok: true,
  status: row.status,
  seatNumber: row.seat_number,
  cui: row.cui,
  founder: await founderState(env)
});

async function confirmReservation(env, request) {
  const { token, row } = await findByToken(env, request);
  if (!row) return fail("INVALID_TOKEN", "Linkul nu mai este valabil. Fă o rezervare nouă.", 404);
  if (row.status !== "pending") return json(await statusBody(env, row));
  if (row.token_expires_at < new Date().toISOString()) {
    return fail("EXPIRED", "Linkul a expirat. Fă o rezervare nouă.", 410);
  }

  let updated;
  try {
    updated = await takeSeat(env, row.id);
    if (!updated) {
      updated = await env.DB.prepare(
        "UPDATE reservations SET status = 'waitlist', confirmed_at = ?2 WHERE id = ?1 AND status = 'pending' RETURNING *"
      )
        .bind(row.id, new Date().toISOString())
        .first();
    }
  } catch (error) {
    if (String(error?.message).includes("reservations.cui")) {
      return fail("CUI_TAKEN", `Firma cu CUI ${row.cui} are deja o rezervare, făcută cu altă adresă de email.`, 409);
    }
    throw error;
  }

  if (!updated) {
    /* Alt tab a confirmat între timp. */
    const current = await env.DB.prepare("SELECT * FROM reservations WHERE id = ?1").bind(row.id).first();
    if (!current) return fail("INVALID_TOKEN", "Linkul nu mai este valabil. Fă o rezervare nouă.", 404);
    return json(await statusBody(env, current));
  }

  await count(env, "rezervari");
  await sendStatus(env, siteUrl(env, request), updated, token).catch((error) =>
    console.error("status email failed", String(error?.message || error))
  );
  return json(await statusBody(env, updated));
}

async function cancelReservation(env, request) {
  const { row } = await findByToken(env, request);
  if (!row) return fail("INVALID_TOKEN", "Rezervarea nu există sau a fost deja anulată.", 404);
  await env.DB.prepare("DELETE FROM reservations WHERE id = ?1").bind(row.id).run();
  return json({ ok: true, founder: await founderState(env) });
}

/* -------------------------------------------------------------- launch list */

async function joinLaunchList(env, request) {
  if (hit("launch:" + ipOf(request)) > MAX_REQUESTS_PER_WINDOW) {
    return fail("TOO_MANY", "Prea multe încercări. Reia peste 10 minute.", 429);
  }
  const email = text((await readJson(request)).email).toLowerCase();
  if (!validEmail(email)) {
    return fail("VALIDATION", "Scrie o adresă de email completă, de exemplu ana@firma.ro.", 422);
  }
  if (!emailConfigured(env)) return fail("EMAIL_NOT_CONFIGURED", "Lista nu este deschisă încă. Revino în curând.", 503);

  await env.DB.prepare("DELETE FROM launch_list WHERE status = 'pending' AND created_at < ?1")
    .bind(hours(-24 * PENDING_RETENTION_DAYS))
    .run();

  /* Și aici răspunsul e identic pentru o adresă nouă și una deja înscrisă. */
  const accepted = json({ ok: true, email }, 202);
  const existing = await env.DB.prepare("SELECT * FROM launch_list WHERE email = ?1").bind(email).first();
  if (existing && (existing.status === "confirmed" || Date.now() - Date.parse(existing.last_sent_at) < RESEND_COOLDOWN_MS)) {
    return accepted;
  }

  const { token, hash } = await newToken();
  await env.DB.prepare(
    `INSERT INTO launch_list (id, email, token_hash, token_expires_at, last_sent_at, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?5)
     ON CONFLICT (email) DO UPDATE SET
       token_hash = excluded.token_hash, token_expires_at = excluded.token_expires_at,
       last_sent_at = excluded.last_sent_at, created_at = excluded.created_at
     WHERE launch_list.status = 'pending'`
  )
    .bind(crypto.randomUUID(), email, hash, hours(TOKEN_HOURS), new Date().toISOString())
    .run();
  try {
    await sendLaunchConfirm(env, siteUrl(env, request), email, token);
  } catch (error) {
    console.error("launch email failed", String(error?.message || error));
    await env.DB.prepare("DELETE FROM launch_list WHERE email = ?1 AND status = 'pending'").bind(email).run();
    return fail("EMAIL_FAILED", "Emailul de confirmare nu a putut fi trimis. Încearcă din nou.", 502);
  }
  return accepted;
}

async function confirmLaunchList(env, request) {
  const { row } = await findByToken(env, request, "launch_list");
  if (!row) return fail("INVALID_TOKEN", "Linkul nu mai este valabil. Înscrie-te din nou.", 404);
  if (row.status === "pending") {
    const now = new Date().toISOString();
    if (row.token_expires_at < now) return fail("EXPIRED", "Linkul a expirat. Înscrie-te din nou.", 410);
    const result = await env.DB.prepare(
      "UPDATE launch_list SET status = 'confirmed', confirmed_at = ?2 WHERE id = ?1 AND status = 'pending'"
    )
      .bind(row.id, now)
      .run();
    if (result.meta?.changes) await count(env, "anunt");
  }
  return json({ ok: true, email: row.email });
}

async function leaveLaunchList(env, request) {
  const { row } = await findByToken(env, request, "launch_list");
  if (!row) return fail("INVALID_TOKEN", "Adresa a fost deja ștearsă de pe listă.", 404);
  await env.DB.prepare("DELETE FROM launch_list WHERE id = ?1").bind(row.id).run();
  return json({ ok: true });
}

/* -------------------------------------------------------------------- admin */

async function adminDenied(env, request) {
  if (!env.ADMIN_TOKEN) {
    return fail("ADMIN_NOT_CONFIGURED", "Lipsește secretul ADMIN_TOKEN din setările Workerului.", 503);
  }
  const key = "admin:" + ipOf(request);
  if (hits(key) >= MAX_LOGIN_FAILURES) {
    return fail("TOO_MANY", "Prea multe încercări greșite. Reia peste 10 minute.", 429);
  }
  const provided = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!provided || !(await sameSecret(provided, env.ADMIN_TOKEN))) {
    hit(key);
    return fail("UNAUTHORIZED", "Token greșit.", 401);
  }
  return null;
}

async function adminList(env) {
  const { results } = await env.DB.prepare(
    `SELECT id, email, cui, role, firms_count AS firmsCount, plan, phone, marketing_consent AS marketing,
            status, seat_number AS seatNumber, created_at AS createdAt, confirmed_at AS confirmedAt
       FROM reservations
      ORDER BY seat_number IS NULL, seat_number, status DESC, created_at
      LIMIT 1000`
  ).all();
  const launch = await env.DB.prepare(
    "SELECT id, email, status, created_at AS createdAt, confirmed_at AS confirmedAt FROM launch_list ORDER BY created_at DESC LIMIT 5000"
  ).all();
  const since = hours(-24 * (STATS_DAYS - 1)).slice(0, 10);
  const stats = await env.DB.prepare(
    "SELECT event, SUM(total) AS total FROM daily_counts WHERE day >= ?1 GROUP BY event"
  )
    .bind(since)
    .all();
  return json({
    ok: true,
    founder: await founderState(env),
    reservations: results || [],
    launchList: launch.results || [],
    stats: { days: STATS_DAYS, ...Object.fromEntries((stats.results || []).map((r) => [r.event, r.total])) }
  });
}

/* Trimite adresele din sitemap la IndexNow. Google nu folosește acest protocol. */
async function adminIndexNow(env, request) {
  const site = siteUrl(env, request);
  const asset = async (name) => (await env.ASSETS.fetch(new Request(`${site}/${name}`))).text();
  const [key, sitemap] = await Promise.all([asset("indexnow.txt"), asset("sitemap.xml")]);
  const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/indexnow.txt`, urlList })
  });
  return json({ ok: response.ok, status: response.status, sent: urlList.length, answer: (await response.text()).slice(0, 300) });
}

async function adminSeat(env, request, id) {
  const row = await env.DB.prepare("SELECT status FROM reservations WHERE id = ?1").bind(id).first();
  if (!row) return fail("NOT_FOUND", "Rezervarea nu există.", 404);
  if (row.status !== "waitlist") {
    return fail("NOT_WAITLISTED", "Doar o rezervare de pe lista de așteptare poate primi un loc.", 409);
  }
  const updated = await takeSeat(env, id);
  if (!updated) return fail("SOLD_OUT", "Nu există niciun loc liber.", 409);

  let emailed = false;
  if (emailConfigured(env)) {
    const { token, hash } = await newToken();
    await env.DB.prepare("UPDATE reservations SET token_hash = ?2 WHERE id = ?1").bind(id, hash).run();
    emailed = await sendStatus(env, siteUrl(env, request), updated, token).then(() => true, () => false);
  }
  return json({ ok: true, seatNumber: updated.seat_number, emailed });
}

async function adminDelete(env, id, table = "reservations") {
  const result = await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?1`).bind(id).run();
  return result.meta?.changes ? json({ ok: true }) : fail("NOT_FOUND", "Înregistrarea nu există.", 404);
}

/* ------------------------------------------------------------------- router */

async function routeApi(env, request, path) {
  const route = request.method + " " + path;

  if (path.startsWith("/api/admin/")) {
    const denied = await adminDenied(env, request);
    if (denied) return denied;
  }

  await ensureSchema(env);

  if (route === "GET /api/founder") return json(await founderState(env));
  if (route === "POST /api/reservations") return createReservation(env, request);
  if (route === "POST /api/reservations/confirm") return confirmReservation(env, request);
  if (route === "POST /api/reservations/cancel") return cancelReservation(env, request);
  if (route === "POST /api/launch-list") return joinLaunchList(env, request);
  if (route === "POST /api/launch-list/confirm") return confirmLaunchList(env, request);
  if (route === "POST /api/launch-list/remove") return leaveLaunchList(env, request);
  if (route === "POST /api/count") return countPage(env, request);
  if (route === "GET /api/admin/reservations") return adminList(env);
  if (route === "POST /api/admin/indexnow") return adminIndexNow(env, request);

  const action = route.match(new RegExp(`^POST /api/admin/reservations/${ID_RE}/(seat|delete)$`));
  if (action) return action[2] === "seat" ? adminSeat(env, request, action[1]) : adminDelete(env, action[1]);

  const listed = route.match(new RegExp(`^POST /api/admin/launch-list/${ID_RE}/delete$`));
  if (listed) return adminDelete(env, listed[1], "launch_list");

  return fail("NOT_FOUND", "Ruta API nu există.", 404);
}

async function serveSite(env, request, url) {
  const path = url.pathname.replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  if (Object.hasOwn(REDIRECTS, path)) {
    return Response.redirect(url.origin + REDIRECTS[path], 301);
  }
  if (!env.ASSETS) return new Response("Not found", { status: 404 });

  const response = await env.ASSETS.fetch(request);
  if (response.status !== 404) return response;

  const page = await env.ASSETS.fetch(new Request(url.origin + "/404"));
  return new Response(page.ok ? page.body : "Pagina nu există.", {
    status: 404,
    headers: { "content-type": "text/html; charset=utf-8" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");
    if (path !== "/api" && !path.startsWith("/api/")) return serveSite(env, request, url);
    try {
      return await routeApi(env, request, path);
    } catch (error) {
      console.error("api error", path, String(error?.message || error));
      return fail("SERVER_ERROR", "Ceva nu a mers pe server. Încearcă din nou.", 500);
    }
  }
};
