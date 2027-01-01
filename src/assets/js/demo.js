import { FIRMS, RULES, money } from "./demo-data.js";

const KEY = "orixasDemo";
const $ = (id) => document.getElementById(id);
const screen = $("ecran");
const FILTERS = { todo: "De verificat", approved: "Aprobate", rejected: "Respinse", all: "Toate" };
const day = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const clock = new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit" });
const narrow = matchMedia("(max-width: 800px)");

/* decisions: { [cheia facturii]: { action: "approved" | "rejected", override, at } } */
let state = { firm: 0, view: "facturi", filter: "todo", selected: null, decisions: {} };
try {
  const saved = JSON.parse(sessionStorage.getItem(KEY));
  if (saved?.decisions && FIRMS[saved.firm]) state = { ...state, ...saved };
} catch { /* începem de la zero */ }

function save() {
  try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* demo-ul merge și fără salvare */ }
}

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

function strike(value) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M2 60C32 48 60 46 98 32");
  svg.append(path);
  return h("del", { class: "fix" }, value, svg);
}

const firm = () => FIRMS[state.firm];
const decision = (i) => state.decisions[i.key];
const undecided = () => firm().invoices.filter((i) => !decision(i));
const deductible = (i) => (decision(i)?.action === "rejected" ? 0 : decision(i)?.override ? i.vat : i.deductible);
const headline = (i) => (i.rules.length ? RULES[i.rules[0]].title : "Fără observații");
const plural = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

function matches(i) {
  const action = decision(i)?.action;
  return state.filter === "all" || (state.filter === "todo" ? !action : action === state.filter);
}

function update(patch, { focus = false, say = "" } = {}) {
  state = { ...state, ...patch };
  save();
  render();
  $("status").textContent = say;
  if (focus) {
    const title = screen.querySelector("[data-focus]");
    title?.focus({ preventScroll: true });
    if (narrow.matches) $("demo-titlu").scrollIntoView();
  }
}

function decide(invoice, action, override = false) {
  const decisions = { ...state.decisions, [invoice.key]: { action, override, at: new Date().toISOString() } };
  const list = firm().invoices;
  const at = list.indexOf(invoice);
  const next = [...list.slice(at + 1), ...list.slice(0, at)].find((i) => !decisions[i.key]);
  const verb = action === "approved" ? "aprobată" : "respinsă";
  update(
    { decisions, selected: next?.key ?? null, filter: "todo" },
    { focus: true, say: `Factura ${invoice.id} a fost ${verb}. O poți schimba din Istoric.` }
  );
}

function undo(key) {
  const { [key]: removed, ...decisions } = state.decisions;
  const invoice = firm().invoices.find((i) => i.key === key);
  update({ decisions }, { say: `Decizia pentru ${invoice.id} a fost anulată.` });
}

/* --------------------------------------------------------------- facturi */

function invoiceList(shown, selected) {
  const clean = undecided().filter((i) => !i.rules.length);
  return h("div", { class: "list" },
    h("div", { class: "filters", role: "group", "aria-label": "Filtrează facturile" },
      Object.entries(FILTERS).map(([id, label]) =>
        h("button", { type: "button", "aria-pressed": String(state.filter === id), onclick: () => update({ filter: id, selected: null }) }, label))),
    shown.length
      ? h("ul", {}, shown.map((i) => {
          const d = decision(i)?.action;
          return h("li", {},
            h("button", { type: "button", class: "row", "aria-current": i === selected && "true", onclick: () => update({ selected: i.key }, { focus: true }) },
              h("span", { class: "row-main" }, h("b", {}, i.partner), h("span", {}, money(i.statedTotal))),
              h("span", { class: "row-sub" },
                h("span", {}, `${i.id}, ${i.issued ? "emisă" : "primită"}`),
                h("span", { class: d === "approved" ? "ok" : d || i.rules.length ? "bad" : "soft" },
                  d ? (d === "approved" ? "Aprobată" : "Respinsă") : headline(i)))));
        }))
      : h("p", { class: "empty" }, state.filter === "todo" ? "Ai verificat toate facturile." : "Nicio factură aici încă."),
    state.filter === "todo" && clean.length > 1 &&
      h("button", { type: "button", class: "btn ghost btn-small bulk", onclick: approveClean }, `Aprobă cele ${clean.length} fără observații`));
}

function approveClean() {
  const clean = undecided().filter((i) => !i.rules.length);
  const at = new Date().toISOString();
  const decisions = { ...state.decisions };
  for (const i of clean) decisions[i.key] = { action: "approved", override: false, at };
  update({ decisions, selected: null }, { focus: true, say: `${clean.length} facturi fără observații au fost aprobate.` });
}

function paper(i) {
  const d = decision(i);
  const marked = !d?.override;
  const vatCell = (line) =>
    marked && line.rule && !i.issued && line.deductible !== line.vat
      ? [strike(money(line.vat)), h("ins", { class: "pen" }, money(line.deductible))]
      : money(line.vat);
  const has = (rule) => marked && i.rules.includes(rule);

  return h("article", { class: "paper" },
    d && h("p", { class: "stamp " + d.action }, d.action === "approved" ? "Aprobată" : "Respinsă"),
    h("header", {},
      h("div", {}, h("h2", { tabindex: "-1", "data-focus": true }, "Factură " + i.id),
        h("p", {}, i.issued ? `Emisă către ${i.partner}` : `Primită de la ${i.partner}`)),
      h("p", {}, day.format(new Date(i.date)), h("br"), "TVA ",
        has("cota") ? [strike(i.rate + "%"), " ", h("ins", { class: "pen inline" }, "21%")] : i.rate + "%")),
    h("div", { class: "table-scroll" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Produs sau serviciu", "Cantitate", "Valoare", "TVA"].map((t, n) => h("th", { scope: "col", class: n && "right" }, t)))),
      h("tbody", {}, i.lines.map((l) => h("tr", {},
        h("th", { scope: "row" }, l.label),
        h("td", { class: "right" }, `${l.qty.toLocaleString("ro-RO")} ${l.unit}`),
        h("td", { class: "right" }, money(l.net)),
        h("td", { class: "right" }, vatCell(l))))),
      h("tfoot", {},
        h("tr", {}, h("th", { scope: "row", colspan: 2 }, "Total fără TVA și TVA"), h("td", { class: "right" }, money(i.net)),
          h("td", { class: "right" }, marked && !i.issued && i.deductible !== i.vat
            ? [strike(money(i.vat)), h("ins", { class: "pen" }, money(i.deductible))] : money(i.vat))),
        h("tr", { class: "grand" }, h("th", { scope: "row", colspan: 2 }, "Total de plată"),
          h("td", { class: "right", colspan: 2 }, has("total")
            ? [strike(money(i.statedTotal)), h("ins", { class: "pen" }, money(i.total))] : money(i.statedTotal) + " lei"))))));
}

function actions(i) {
  const d = decision(i);
  if (d) return h("button", { type: "button", class: "btn ghost", onclick: () => undo(i.key) }, "Anulează decizia");
  const button = (label, primary, ...args) =>
    h("button", { type: "button", class: "btn" + (primary ? "" : " ghost"), onclick: () => decide(i, ...args) }, label);
  if (i.issued) {
    return i.blocking
      ? button("Oprește trimiterea", true, "rejected")
      : [button("Aprobă trimiterea", true, "approved"), button("Oprește trimiterea", false, "rejected")];
  }
  if (i.blocking) {
    return [button(i.rules.includes("dublura") ? "Respinge dublura" : "Respinge și cere corectarea", true, "rejected"),
      button("Aprobă așa cum e", false, "approved", true)];
  }
  if (i.rules.length) {
    return [button("Aprobă cu corectura", true, "approved"), button("Aprobă fără corectură", false, "approved", true), button("Respinge", false, "rejected")];
  }
  return [button("Aprobă", true, "approved"), button("Respinge", false, "rejected")];
}

function detail(i) {
  return h("div", { class: "detail" },
    h("button", { type: "button", class: "back btn ghost btn-small", onclick: () => update({ selected: null }) }, "Înapoi la listă"),
    paper(i),
    h("aside", { class: "findings", "aria-label": "Observații" },
      i.rules.length
        ? i.rules.map((r) => h("section", {}, h("h3", {}, RULES[r].title), h("p", {}, RULES[r].plain), h("p", { class: "law" }, RULES[r].law)))
        : h("section", { class: "clean" }, h("h3", {}, "Fără observații"),
            h("p", {}, i.issued ? "Totalurile se adună și cota de TVA este corectă. Poate fi trimisă în SPV." : "Totalurile se adună, cota de TVA este corectă și TVA-ul se poate deduce integral.")),
      !i.issued && h("p", { class: "result-line" }, "TVA deductibil acum ", h("b", {}, money(deductible(i)) + " lei")),
      h("div", { class: "act" }, actions(i))));
}

function finished() {
  const nextFirm = FIRMS.findIndex((f) => f.invoices.some((i) => !decision(i)));
  const received = firm().invoices.filter((i) => !i.issued);
  const less = received.reduce((t, i) => t + i.vat - deductible(i), 0);
  return h("div", { class: "done" },
    h("h2", { tabindex: "-1", "data-focus": true }, "Gata cu " + firm().name),
    h("p", { class: "lead" }, less > 0.004
      ? `${money(less)} lei din TVA-ul scris pe facturi nu se deduc acum, după deciziile tale.`
      : "Ai acceptat tot TVA-ul scris pe facturi, fără corecturi."),
    h("div", { class: "btns" },
      nextFirm >= 0
        ? h("button", { type: "button", class: "btn white", onclick: () => update({ firm: nextFirm, selected: null, filter: "todo" }, { focus: true }) }, `Treci la ${FIRMS[nextFirm].name}`)
        : h("a", { class: "btn white", href: "/rezerva" }, "Rezervă gratuit un loc"),
      nextFirm < 0 && h("a", { class: "btn ghost", href: "/anunt" }, "Anunță-mă la lansare"),
      h("button", { type: "button", class: "btn ghost", onclick: exportCsv }, "Descarcă facturile aprobate")));
}

function invoicesView() {
  const shown = firm().invoices.filter(matches);
  const chosen = shown.find((i) => i.key === state.selected);
  if (state.filter === "todo" && !shown.length) {
    return h("div", { class: "panes" }, invoiceList(shown, null), h("div", { class: "detail red" }, finished()));
  }
  /* Pe ecran lat arătăm mereu o factură; pe telefon, întâi lista. */
  const selected = chosen || (narrow.matches ? null : shown[0]);
  return h("div", { class: "panes" + (chosen ? " open" : "") }, invoiceList(shown, selected), selected && detail(selected));
}

/* --------------------------------------------------------------- istoric */

function historyView() {
  const entries = firm().invoices.filter(decision).sort((a, b) => decision(b).at.localeCompare(decision(a).at));
  return h("div", { class: "page" },
    h("h2", { tabindex: "-1", "data-focus": true }, "Istoric"),
    entries.length
      ? h("table", { class: "cards" },
          h("thead", {}, h("tr", {}, ["Factură", "Decizie", "Motiv", "Ora", ""].map((t) => h("th", { scope: "col" }, t)))),
          h("tbody", {}, entries.map((i) => {
            const d = decision(i);
            return h("tr", {},
              h("th", { scope: "row" }, `${i.id}, ${i.partner}`),
              h("td", { class: d.action === "approved" ? "ok" : "bad" }, d.action === "approved" ? (d.override ? "Aprobată fără corectură" : "Aprobată") : "Respinsă"),
              h("td", {}, headline(i)),
              h("td", {}, clock.format(new Date(d.at))),
              h("td", { class: "right" }, h("button", { type: "button", class: "btn ghost btn-small", "aria-label": `Anulează decizia pentru ${i.id}`, onclick: () => undo(i.key) }, "Anulează decizia")));
          })))
      : h("p", { class: "lead" }, "Aici apar deciziile tale. Aprobă sau respinge o factură ca să începi."));
}

/* ------------------------------------------------------------------ lege */

/* Caută fără diacritice, ca „masina” să găsească „mașina”. */
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function lawView() {
  const list = h("div", { class: "qa" });
  const empty = h("p", { class: "lead", hidden: true }, "Simularea răspunde doar la întrebările pregătite. Încearcă „mașină”, „alcool” sau „SPV”.");
  const items = Object.values(RULES).map((r) => {
    const el = h("details", {}, h("summary", {}, r.question), h("p", {}, r.answer), h("p", { class: "law" }, r.law));
    list.append(el);
    return { el, text: fold([r.question, r.answer, r.title, r.law].join(" ")) };
  });
  const search = (event) => {
    /* Potrivire pe începutul cuvintelor, fără terminații: „mașină” găsește „mașina”. */
    const words = fold(event.target.value).split(/[^a-z0-9]+/).filter((w) => w.length > 2 || /\d/.test(w)).map((w) => (w.length > 5 ? w.slice(0, -1) : w));
    let found = 0;
    for (const { el, text } of items) {
      el.hidden = !words.every((w) => text.includes(w));
      if (!el.hidden) found += 1;
    }
    empty.hidden = found > 0;
  };
  return h("div", { class: "page" },
    h("h2", { tabindex: "-1", "data-focus": true }, "Întreabă legea"),
    h("div", { class: "field" }, h("label", { for: "intrebare" }, "Caută în întrebările pregătite"),
      h("input", { id: "intrebare", type: "search", placeholder: "mașină, alcool, SPV", autocomplete: "off", oninput: search })),
    list, empty);
}

/* ---------------------------------------------------------------- export */

function exportCsv() {
  const approved = firm().invoices.filter((i) => decision(i)?.action === "approved");
  if (!approved.length) {
    $("status").textContent = "Nu ai aprobat încă nicio factură pentru această firmă.";
    return;
  }
  const n = (v) => v.toFixed(2).replace(".", ",");
  const lines = [
    ["SIMULARE - date fictive"],
    ["Factură", "Data", "Tip", "Partener", "Fără TVA", "TVA", "TVA deductibil", "Total", "Observații"],
    ...approved.map((i) => [i.id, i.date, i.issued ? "emisă" : "primită", i.partner, n(i.net), n(i.vat), i.issued ? "" : n(deductible(i)), n(i.total),
      decision(i).override ? "Aprobată fără corectură" : i.rules.map((r) => RULES[r].law).join(", ")])
  ];
  const text = lines.map((l) => l.map((v) => `"${v.replaceAll('"', '""')}"`).join(";")).join("\r\n");
  const a = h("a", { href: URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv" })), download: "orixas-demo.csv" });
  a.click();
  URL.revokeObjectURL(a.href);
  $("status").textContent = `Fișierul conține ${plural(approved.length, "factură aprobată", "facturi aprobate")}.`;
}

/* ---------------------------------------------------------------- randare */

function render() {
  const select = $("firma");
  select.replaceChildren(...FIRMS.map((f, n) => {
    const left = f.invoices.filter((i) => !decision(i)).length;
    return h("option", { value: n, selected: n === state.firm }, `${f.name} (${left ? left + " de verificat" : "gata"})`);
  }));
  for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === state.view));

  const received = firm().invoices.filter((i) => !i.issued);
  const total = (fn) => money(received.reduce((t, i) => t + fn(i), 0)) + " lei";
  $("totaluri").replaceChildren(...[
    ["De verificat", `${undecided().length} din ${firm().invoices.length}`],
    ["TVA pe facturi primite", total((i) => i.vat)],
    ["TVA deductibil acum", total(deductible)]
  ].map(([label, value]) => h("div", {}, h("dt", {}, label), h("dd", {}, value))));

  screen.replaceChildren({ facturi: invoicesView, istoric: historyView, lege: lawView }[state.view]());
}

$("firma").addEventListener("change", (event) => update({ firm: Number(event.target.value), selected: null, filter: "todo" }));
for (const b of document.querySelectorAll("[data-view]")) b.addEventListener("click", () => update({ view: b.dataset.view }));
$("export").addEventListener("click", exportCsv);
$("reset").addEventListener("click", () =>
  update({ firm: 0, view: "facturi", filter: "todo", selected: null, decisions: {} }, { say: "Demo-ul a fost resetat." }));
narrow.addEventListener("change", render);
render();
