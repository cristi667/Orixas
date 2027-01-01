import { PLANS } from "./pricing.js";
import { ANSWERS, FIRMS_COUNT, INVOICES, MODULES, PAINS, ROLES } from "./raspunsuri.js";

const KEY = "orixasAdminToken";
const login = document.getElementById("login");
const panel = document.getElementById("panou");
const message = document.getElementById("mesaj");
const rows = document.getElementById("randuri");
const search = document.getElementById("cauta");
const filter = document.getElementById("filtru");

const STATUS = { confirmed: "Confirmat", waitlist: "În așteptare", pending: "Email neconfirmat" };
const date = new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeStyle: "short" });
let token = sessionStorage.getItem(KEY) || "";
let list = [];

async function api(path, method = "GET") {
  try {
    const r = await fetch("/api/admin/" + path, { method, headers: { authorization: "Bearer " + token } });
    return { ...(await r.json()), ok: r.ok, code: r.status };
  } catch {
    return { ok: false, message: "Nu ne putem conecta la server." };
  }
}

function cell(tr, value, className) {
  const td = tr.insertCell();
  td.textContent = value;
  if (className) td.className = className;
  return td;
}

function action(td, label, run) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-small";
  b.textContent = label;
  b.addEventListener("click", run);
  td.append(b);
}

const visible = () => {
  const q = search.value.trim().toLowerCase();
  return list.filter((r) => (!filter.value || r.status === filter.value) && (r.email + " " + r.cui).toLowerCase().includes(q));
};

function render() {
  rows.replaceChildren();
  const shown = visible();
  for (const r of shown) {
    const tr = rows.insertRow();
    cell(tr, r.seatNumber ?? "–", "num");
    cell(tr, r.email);
    cell(tr, r.cui, "num");
    cell(tr, r.role === "contabil" ? `Contabil, ${r.firmsCount} firme` : "Antreprenor");
    cell(tr, PLANS[r.plan]?.name ?? "–");
    cell(tr, r.phone || "–", "num");
    cell(tr, r.marketing ? "Da" : "Nu");
    cell(tr, STATUS[r.status] || r.status);
    cell(tr, date.format(new Date(r.confirmedAt || r.createdAt)));
    const td = cell(tr, "", "actions");
    if (r.status === "waitlist") action(td, "Dă-i un loc", () => seat(r));
    action(td, "Șterge", () => remove(r));
  }
  document.getElementById("gol").hidden = shown.length > 0;
}

async function load() {
  const result = await api("reservations");
  if (!result.ok) {
    if (result.code === 401) {
      token = "";
      sessionStorage.removeItem(KEY);
    }
    login.hidden = false;
    panel.hidden = true;
    document.getElementById("login-mesaj").textContent = result.message;
    return;
  }
  sessionStorage.setItem(KEY, token);
  login.hidden = true;
  panel.hidden = false;
  list = result.reservations;
  const count = (s) => list.filter((r) => r.status === s).length;
  document.getElementById("sumar").textContent =
    `${result.founder.taken} din ${result.founder.total} locuri ocupate. ${count("waitlist")} în așteptare, ${count("pending")} cu emailul neconfirmat.`;
  render();
  renderStats(result.stats);
  renderAnswers(result.stats);
  renderLaunch(result.launchList);
}

function renderStats(stats) {
  document.getElementById("cifre-perioada").textContent =
    `Ultimele ${stats.days} de zile. Sunt deschideri, nu persoane: cine revine se numără din nou.`;
  const tr = document.getElementById("cifre");
  tr.replaceChildren();
  for (const key of ["pagini", "demo", "incepe", "formular", "cereri", "rezervari", "anunt"]) cell(tr, stats[key] || 0, "num");
}

/* Răspunsurile din /incepe, ca totaluri pe fiecare întrebare. */
const GROUPS = {
  rol: ["Cine sunt", ROLES], facturi: ["Facturi pe lună", INVOICES], firme: ["Firme în grijă", FIRMS_COUNT],
  problema: ["Ce îi supără", PAINS], plan: ["Plan recomandat", PLANS], modul: ["Modulul votat", MODULES]
};

function renderAnswers(stats) {
  const body = document.getElementById("raspunsuri");
  body.replaceChildren();
  for (const key of ANSWERS) {
    const [group, id] = key.split(":");
    const [title, options] = GROUPS[group];
    const option = options[id];
    const tr = body.insertRow();
    cell(tr, title);
    cell(tr, option.name ?? (Array.isArray(option) ? option[0] : option));
    cell(tr, stats[key] || 0, "num");
  }
}

function renderLaunch(people) {
  const body = document.getElementById("lansare-randuri");
  const confirmed = people.filter((p) => p.status === "confirmed").length;
  document.getElementById("lansare-sumar").textContent =
    `${confirmed} confirmați, ${people.length - confirmed} cu emailul neconfirmat. Scrie doar celor confirmați.`;
  body.replaceChildren();
  for (const p of people) {
    const tr = body.insertRow();
    cell(tr, p.email);
    cell(tr, STATUS[p.status] || p.status);
    cell(tr, date.format(new Date(p.confirmedAt || p.createdAt)));
    action(cell(tr, "", "actions"), "Șterge", () => removeLaunch(p));
  }
}

async function removeLaunch(p) {
  if (!confirm(`Ștergi adresa ${p.email} de pe lista de lansare?`)) return;
  const result = await api(`launch-list/${p.id}/delete`, "POST");
  message.textContent = result.ok ? `Adresa ${p.email} a fost ștearsă.` : result.message;
  load();
}

async function seat(r) {
  const result = await api(`reservations/${r.id}/seat`, "POST");
  message.textContent = result.ok
    ? `${r.email} a primit locul ${result.seatNumber}.` + (result.emailed ? "" : " Emailul nu a fost trimis, anunță-l manual.")
    : result.message;
  load();
}

async function remove(r) {
  if (!confirm(`Ștergi rezervarea ${r.email}? Locul se eliberează, iar datele nu pot fi recuperate.`)) return;
  const result = await api(`reservations/${r.id}/delete`, "POST");
  message.textContent = result.ok ? `Rezervarea ${r.email} a fost ștearsă.` : result.message;
  load();
}

/* Prefixul ' oprește Excel să execute ca formulă o valoare venită din formular. */
const csv = (v) => `"${String(v ?? "").replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""')}"`;

document.getElementById("export").addEventListener("click", () => {
  const lines = [["Loc", "Email", "CUI", "Rol", "Firme", "Plan", "Telefon", "Noutăți", "Stare", "Creat"]]
    .concat(visible().map((r) => [r.seatNumber, r.email, r.cui, r.role, r.firmsCount, PLANS[r.plan]?.name, r.phone, r.marketing ? "da" : "nu", STATUS[r.status], r.createdAt]));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.map((l) => l.map(csv).join(";")).join("\r\n")], { type: "text/csv" }));
  a.download = "rezervari-orixas.csv";
  a.click();
  URL.revokeObjectURL(a.href);
});

login.querySelector("form").addEventListener("submit", (event) => {
  event.preventDefault();
  token = event.target.token.value.trim();
  event.target.reset();
  load();
});
document.getElementById("reincarca").addEventListener("click", load);
document.getElementById("iesi").addEventListener("click", () => {
  token = "";
  sessionStorage.removeItem(KEY);
  location.reload();
});
search.addEventListener("input", render);
filter.addEventListener("change", render);

if (token) load();
else login.hidden = false;
