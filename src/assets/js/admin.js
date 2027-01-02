import { PLANS } from "./pricing.js";
import { ANSWERS, FIRMS_COUNT, INVOICES, MODULES, PAINS, ROLES } from "./raspunsuri.js";

const KEY = "orixasAdminToken";
const login = document.getElementById("login");
const panel = document.getElementById("panou");
const message = document.getElementById("mesaj");
const rows = document.getElementById("randuri");
const search = document.getElementById("cauta");
const filter = document.getElementById("filtru");

const STATUS = { confirmed: "Confirmat", pending: "Email neconfirmat" };
const date = new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeStyle: "short" });
let token = sessionStorage.getItem(KEY) || "";
let list = [];

async function api(path, method = "GET", body) {
  try {
    const r = await fetch("/api/admin/" + path, { method, headers: { authorization: "Bearer " + token }, body: body && JSON.stringify(body) });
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
    cell(tr, r.email);
    cell(tr, r.cui, "num");
    cell(tr, r.role === "contabil" ? `Contabil, ${r.firmsCount} firme` : "Antreprenor");
    cell(tr, PLANS[r.plan]?.name ?? "–");
    cell(tr, r.phone || "–", "num");
    cell(tr, r.wantsTest ? "Da" : "Nu");
    cell(tr, r.ref || "–");
    cell(tr, r.marketing ? "Da" : "Nu");
    cell(tr, STATUS[r.status] || r.status);
    cell(tr, date.format(new Date(r.confirmedAt || r.createdAt)));
    const td = cell(tr, "", "actions");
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
    `${count("confirmed")} rezervări confirmate, din care ${list.filter((r) => r.status === "confirmed" && r.wantsTest).length} vor să testeze. ${count("pending")} cu emailul neconfirmat.`;
  render();
  renderAmbassadors(result.ambassadors, result.site);
  renderStats(result.stats);
  renderAnswers(result.stats);
  renderLaunch(result.launchList);
}

function renderAmbassadors(people, site) {
  const body = document.getElementById("ambasadori");
  body.replaceChildren();
  document.getElementById("fara-ambasadori").hidden = people.length > 0;
  for (const a of people) {
    const link = `${site}/r/${a.code}`;
    const tr = body.insertRow();
    cell(tr, a.name);
    cell(tr, link.replace("https://www.", ""));
    for (const key of ["opens", "reservations", "tests", "launch"]) cell(tr, a[key], "num");
    const td = cell(tr, "", "actions");
    action(td, "Copiază linkul", async () => {
      message.textContent = await navigator.clipboard.writeText(link).then(() => `Am copiat ${link}`, () => `Linkul este ${link}`);
    });
    if (!a.reservations && !a.launch) action(td, "Șterge", () => removeAmbassador(a));
  }
}

async function removeAmbassador(a) {
  if (!confirm(`Ștergi linkul pentru ${a.name}? Nu va mai număra nimic.`)) return;
  const result = await api(`ambassadors/${a.code}/delete`, "POST");
  message.textContent = result.ok ? `Linkul pentru ${a.name} a fost șters.` : result.message;
  load();
}

/* „Ana Pop” devine „ana-pop”. Codul se poate schimba înainte de salvare. */
const codeOf = (name) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);

const ambassadorForm = document.getElementById("ambasador-nou");
ambassadorForm.name.addEventListener("input", () => (ambassadorForm.code.value = codeOf(ambassadorForm.name.value)));
ambassadorForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const result = await api("ambassadors", "POST", { name: ambassadorForm.name.value, code: ambassadorForm.code.value });
  document.getElementById("ambasador-eroare").textContent = result.ok ? "" : result.message;
  if (!result.ok) return;
  message.textContent = `Linkul pentru ${ambassadorForm.name.value.trim()} este gata.`;
  ambassadorForm.reset();
  load();
});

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

async function remove(r) {
  if (!confirm(`Ștergi rezervarea ${r.email}? Datele nu pot fi recuperate.`)) return;
  const result = await api(`reservations/${r.id}/delete`, "POST");
  message.textContent = result.ok ? `Rezervarea ${r.email} a fost ștearsă.` : result.message;
  load();
}

/* Prefixul ' oprește Excel să execute ca formulă o valoare venită din formular. */
const csv = (v) => `"${String(v ?? "").replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""')}"`;

document.getElementById("export").addEventListener("click", () => {
  const lines = [["Email", "CUI", "Rol", "Firme", "Plan", "Telefon", "Vrea test", "Recomandare", "Noutăți", "Stare", "Creat"]]
    .concat(visible().map((r) => [r.email, r.cui, r.role, r.firmsCount, PLANS[r.plan]?.name, r.phone, r.wantsTest ? "da" : "nu", r.ref, r.marketing ? "da" : "nu", STATUS[r.status], r.createdAt]));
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
