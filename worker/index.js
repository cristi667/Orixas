/**
 * Orixas backend (Cloudflare Worker + D1).
 *
 * Public:
 *   POST /api/reservations            -> salvează cererea și trimite linkul de confirmare
 *   POST /api/reservations/confirm    -> { token } confirmă rezervarea
 *   POST /api/reservations/cancel     -> { token } șterge rezervarea și datele ei
 *   POST /api/launch-list             -> { email } trimite linkul de confirmare pentru anunțul de lansare
 *   POST /api/launch-list/confirm     -> { token }
 *   POST /api/launch-list/remove      -> { token } șterge adresa
 *   POST /api/count                   -> { page } sau { answer } adună 1 la contorul zilei, fără date despre vizitator
 *   GET  /r/<code>                    -> linkul unui ambasador: numără deschiderea și duce la /incepe?de=<code>
 *
 * Administrare (header `Authorization: Bearer <ADMIN_TOKEN>`):
 *   GET  /api/admin/reservations
 *   POST /api/admin/reservations/:id/delete   -> șterge rezervarea
 *   POST /api/admin/ambassadors               -> { name, code } creează linkul /r/<code>
 *   POST /api/admin/ambassadors/:code/delete  -> șterge linkul, dacă nu are înscrieri
 *   POST /api/admin/indexnow                  -> anunță Bing și alte motoare că paginile s-au schimbat
 *   POST /api/admin/launch-list/:id/delete    -> scoate adresa de pe lista de lansare
 *
 * Variabile: RESEND_API_KEY, ADMIN_TOKEN (secrete); EMAIL_FROM, EMAIL_REPLY_TO, SITE_URL (wrangler.jsonc);
 *            RESEND_API_BASE (doar pentru teste).
 */

import { parseCui } from "../src/assets/js/cui.js";
import { FOUNDER, PLANS, priceLabel } from "../src/assets/js/pricing.js";
import { ANSWERS } from "../src/assets/js/raspunsuri.js";

const TOKEN_HOURS = 48;
const PENDING_RETENTION_DAYS = 7;
const RESEND_COOLDOWN_MS = 60 * 1000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 8;
const MAX_COUNTS_PER_WINDOW = 120;
const STATS_DAYS = 30;
const MAX_LOGIN_FAILURES = 12;
const TERMS_VERSION = "2027-01-02-reduceri";

/* Paginile numărate separat; restul intră doar la „pagini”. */
const COUNTED_PAGES = { "/demo": "demo", "/incepe": "incepe", "/rezerva": "formular" };

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
const ID_RE = "([0-9a-f-]{36})";
const CODE_RE = "[a-z0-9-]{2,30}";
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
     token_hash TEXT NOT NULL,
     token_expires_at TEXT NOT NULL,
     last_sent_at TEXT NOT NULL,
     terms_version TEXT NOT NULL,
     created_at TEXT NOT NULL,
     confirmed_at TEXT,
     plan TEXT NOT NULL DEFAULT '',
     phone TEXT NOT NULL DEFAULT '',
     ref TEXT NOT NULL DEFAULT '',
     wants_test INTEGER NOT NULL DEFAULT 0
   )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_email ON reservations (email)",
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
     confirmed_at TEXT,
     ref TEXT NOT NULL DEFAULT ''
   )`,
  `CREATE TABLE IF NOT EXISTS ambassadors (
     code TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS daily_counts (
     day TEXT NOT NULL,
     event TEXT NOT NULL,
     total INTEGER NOT NULL,
     PRIMARY KEY (day, event)
   )`
];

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

/** Codul ambasadorului, dacă există; altfel text gol. */
async function knownCode(env, value) {
  const code = text(value).toLowerCase();
  if (!new RegExp(`^${CODE_RE}$`).test(code)) return "";
  return (await env.DB.prepare("SELECT code FROM ambassadors WHERE code = ?1").bind(code).first())?.code ?? "";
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
    "Confirmă rezervarea Orixas",
    emailHtml(
      [
        `Ai cerut o rezervare Orixas pentru firma cu CUI ${row.cui}.`,
        `Apasă butonul ca să confirmi. Linkul este valabil ${TOKEN_HOURS} de ore. Rezervarea este gratuită.`,
        "Dacă nu ai făcut tu cererea, ignoră mesajul. Rezervarea nu se face, iar datele se șterg automat."
      ],
      { url: `${site}/confirmare#${token}`, label: "Confirmă rezervarea" }
    ),
    "confirm/" + token.slice(0, 16)
  );
}

function sendStatus(env, site, row, token) {
  return sendEmail(
    env,
    row.email,
    "Rezervarea ta Orixas este confirmată",
    emailHtml([
      `Rezervarea pentru firma cu CUI ${row.cui} este confirmată.`,
      ...(PLANS[row.plan] ? [`Planul ales: ${PLANS[row.plan].name}, ${priceLabel(row.plan)} pe lună. Îl poți schimba până la activare.`] : []),
      `Ai prima lună gratuită. Primii ${FOUNDER.subscribers} de abonați care plătesc primesc și ${FOUNDER.percent}% reducere permanentă.`,
      ...(row.wants_test ? ["Ne-ai spus că vrei să testezi pe facturile tale. Îți scriem când putem face primele teste."] : []),
      "Nu ai nimic de plătit acum. Îți scriem înainte de lansare, iar atunci decizi dacă activezi abonamentul.",
      `Te-ai răzgândit? <a href="${site}/anulare#${token}">Anulează rezervarea</a> și îți ștergem datele.`
    ]),
    "confirmed/" + token.slice(0, 16)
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
  return { errors, data: { email, role, cui, firmsCount, plan, phone, wantsTest: body.wantsTest === true ? 1 : 0, marketing: body.marketingConsent === true ? 1 : 0 } };
}

async function createReservation(env, request) {
  if (hit("reserve:" + ipOf(request)) > MAX_REQUESTS_PER_WINDOW) {
    return fail("TOO_MANY", "Prea multe încercări. Reia peste 10 minute.", 429);
  }

  const body = await readJson(request);
  const { errors, data } = validate(body);
  const ref = await knownCode(env, body.ref);
  if (text(body.ref) && !ref) errors.push({ field: "ref", message: "Nu găsim codul. Verifică-l sau lasă câmpul gol." });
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
          last_sent_at, terms_version, created_at, plan, phone, ref, wants_test)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?9, ?11, ?12, ?13, ?14)
       ON CONFLICT (email) DO UPDATE SET
         cui = excluded.cui, role = excluded.role, firms_count = excluded.firms_count,
         marketing_consent = excluded.marketing_consent, token_hash = excluded.token_hash,
         token_expires_at = excluded.token_expires_at, last_sent_at = excluded.last_sent_at,
         terms_version = excluded.terms_version, created_at = excluded.created_at,
         plan = excluded.plan, phone = excluded.phone, ref = excluded.ref, wants_test = excluded.wants_test
       WHERE reservations.status = 'pending'`
    )
      .bind(
        crypto.randomUUID(), data.email, data.cui, data.role, data.firmsCount, data.marketing,
        hash, hours(TOKEN_HOURS), now, TERMS_VERSION, data.plan, data.phone, ref, data.wantsTest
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

const statusBody = (row) => ({ ok: true, status: row.status, cui: row.cui, wantsTest: row.wants_test === 1 });

async function confirmReservation(env, request) {
  const { token, row } = await findByToken(env, request);
  if (!row) return fail("INVALID_TOKEN", "Linkul nu mai este valabil. Fă o rezervare nouă.", 404);
  if (row.status !== "pending") return json(statusBody(row));
  if (row.token_expires_at < new Date().toISOString()) {
    return fail("EXPIRED", "Linkul a expirat. Fă o rezervare nouă.", 410);
  }

  let updated;
  try {
    updated = await env.DB.prepare(
      "UPDATE reservations SET status = 'confirmed', confirmed_at = ?2 WHERE id = ?1 AND status = 'pending' RETURNING *"
    )
      .bind(row.id, new Date().toISOString())
      .first();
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
    return json(statusBody(current));
  }

  await count(env, "rezervari");
  await sendStatus(env, siteUrl(env, request), updated, token).catch((error) =>
    console.error("status email failed", String(error?.message || error))
  );
  return json(statusBody(updated));
}

async function cancelReservation(env, request) {
  const { row } = await findByToken(env, request);
  if (!row) return fail("INVALID_TOKEN", "Rezervarea nu există sau a fost deja anulată.", 404);
  await env.DB.prepare("DELETE FROM reservations WHERE id = ?1").bind(row.id).run();
  return json({ ok: true });
}

/* -------------------------------------------------------------- launch list */

async function joinLaunchList(env, request) {
  if (hit("launch:" + ipOf(request)) > MAX_REQUESTS_PER_WINDOW) {
    return fail("TOO_MANY", "Prea multe încercări. Reia peste 10 minute.", 429);
  }
  const body = await readJson(request);
  const email = text(body.email).toLowerCase();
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
    `INSERT INTO launch_list (id, email, token_hash, token_expires_at, last_sent_at, created_at, ref)
     VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6)
     ON CONFLICT (email) DO UPDATE SET
       token_hash = excluded.token_hash, token_expires_at = excluded.token_expires_at,
       last_sent_at = excluded.last_sent_at, created_at = excluded.created_at, ref = excluded.ref
     WHERE launch_list.status = 'pending'`
  )
    .bind(crypto.randomUUID(), email, hash, hours(TOKEN_HOURS), new Date().toISOString(), await knownCode(env, body.ref))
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

async function adminList(env, request) {
  const { results } = await env.DB.prepare(
    `SELECT id, email, cui, role, firms_count AS firmsCount, plan, phone, marketing_consent AS marketing,
            status, ref, wants_test AS wantsTest, created_at AS createdAt, confirmed_at AS confirmedAt
       FROM reservations
      ORDER BY status, created_at DESC
      LIMIT 5000`
  ).all();
  const launch = await env.DB.prepare(
    "SELECT id, email, status, ref, created_at AS createdAt, confirmed_at AS confirmedAt FROM launch_list ORDER BY created_at DESC LIMIT 5000"
  ).all();
  const ambassadors = await env.DB.prepare(
    `SELECT code, name,
            (SELECT COALESCE(SUM(total), 0) FROM daily_counts WHERE event = 'r:' || code) AS opens,
            (SELECT COUNT(*) FROM reservations WHERE ref = code AND status = 'confirmed') AS reservations,
            (SELECT COUNT(*) FROM reservations WHERE ref = code AND status = 'confirmed' AND wants_test = 1) AS tests,
            (SELECT COUNT(*) FROM launch_list WHERE ref = code AND status = 'confirmed') AS launch
       FROM ambassadors ORDER BY reservations DESC, name`
  ).all();
  const since = hours(-24 * (STATS_DAYS - 1)).slice(0, 10);
  const stats = await env.DB.prepare(
    "SELECT event, SUM(total) AS total FROM daily_counts WHERE day >= ?1 GROUP BY event"
  )
    .bind(since)
    .all();
  return json({
    ok: true,
    site: siteUrl(env, request),
    ambassadors: ambassadors.results || [],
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

async function adminAddAmbassador(env, request) {
  const body = await readJson(request);
  const name = text(body.name);
  const code = text(body.code).toLowerCase();
  if (!name || name.length > 80) return fail("VALIDATION", "Scrie numele creatorului, în cel mult 80 de caractere.", 422);
  if (!new RegExp(`^${CODE_RE}$`).test(code)) {
    return fail("VALIDATION", "Codul are între 2 și 30 de caractere: litere fără diacritice, cifre și cratime.", 422);
  }
  const result = await env.DB.prepare("INSERT OR IGNORE INTO ambassadors (code, name, created_at) VALUES (?1, ?2, ?3)")
    .bind(code, name, new Date().toISOString())
    .run();
  return result.meta?.changes ? json({ ok: true, code }) : fail("CODE_TAKEN", `Codul ${code} este deja folosit.`, 409);
}

/** Un cod cu înscrieri rămâne: după el se calculează comisionul. */
async function adminDeleteAmbassador(env, code) {
  const result = await env.DB.prepare(
    `DELETE FROM ambassadors WHERE code = ?1
        AND NOT EXISTS (SELECT 1 FROM reservations WHERE ref = ?1)
        AND NOT EXISTS (SELECT 1 FROM launch_list WHERE ref = ?1)`
  )
    .bind(code)
    .run();
  return result.meta?.changes
    ? json({ ok: true })
    : fail("HAS_SIGNUPS", "Linkul are deja înscrieri sau nu mai există, deci nu îl ștergem.", 409);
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

  if (route === "POST /api/reservations") return createReservation(env, request);
  if (route === "POST /api/reservations/confirm") return confirmReservation(env, request);
  if (route === "POST /api/reservations/cancel") return cancelReservation(env, request);
  if (route === "POST /api/launch-list") return joinLaunchList(env, request);
  if (route === "POST /api/launch-list/confirm") return confirmLaunchList(env, request);
  if (route === "POST /api/launch-list/remove") return leaveLaunchList(env, request);
  if (route === "POST /api/count") return countPage(env, request);
  if (route === "GET /api/admin/reservations") return adminList(env, request);
  if (route === "POST /api/admin/indexnow") return adminIndexNow(env, request);

  if (route === "POST /api/admin/ambassadors") return adminAddAmbassador(env, request);

  const reserved = route.match(new RegExp(`^POST /api/admin/reservations/${ID_RE}/delete$`));
  if (reserved) return adminDelete(env, reserved[1]);

  const ambassador = route.match(new RegExp(`^POST /api/admin/ambassadors/(${CODE_RE})/delete$`));
  if (ambassador) return adminDeleteAmbassador(env, ambassador[1]);

  const listed = route.match(new RegExp(`^POST /api/admin/launch-list/${ID_RE}/delete$`));
  if (listed) return adminDelete(env, listed[1], "launch_list");

  return fail("NOT_FOUND", "Ruta API nu există.", 404);
}

/** Linkul unui ambasador. Codul merge mai departe în adresă, fără cookie. Un cod greșit duce tot la /incepe. */
async function openReferral(env, request, url, value) {
  let code = "";
  try {
    await ensureSchema(env);
    code = await knownCode(env, value);
    if (code && request.method === "GET") await count(env, "r:" + code);
  } catch (error) {
    console.error("referral failed", String(error?.message || error));
  }
  return new Response(null, {
    status: 302,
    headers: { location: `${url.origin}/incepe${code ? "?de=" + code : ""}`, "cache-control": "no-store" }
  });
}

async function serveSite(env, request, url) {
  const path = url.pathname.replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  if (Object.hasOwn(REDIRECTS, path)) {
    return Response.redirect(url.origin + REDIRECTS[path], 301);
  }
  if (path.startsWith("/r/")) return openReferral(env, request, url, path.slice(3));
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
