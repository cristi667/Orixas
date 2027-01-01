import { FIRMS, QUESTIONS, RULES, assess, canRequest, corrected, money, overpaid, requestText, results, ruleOf, startCheck } from "./demo-data.js";

const KEY = "orixasDemo4";
const $ = (id) => document.getElementById(id);
const screen = $("ecran");
const FILTERS = { todo: "De verificat", approved: "Aprobate", rejected: "Respinse", all: "Toate" };
const day = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const clock = new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit" });
const narrow = matchMedia("(max-width: 800px)");

/* answers: { [CUI]: { [întrebare]: opțiune } }; cases: { [cheia facturii]: { step: "draft" | "sent" | "fixed" | "closed", text } } */
/* decisions: { [cheia facturii]: { action: "approved" | "rejected", override, at } } */
/* checked: { [CUI]: true } după controlul de pornire. */
const START = { checked: {}, firm: 0, view: "control", filter: "todo", selected: null, decisions: {}, answers: {}, cases: {} };
let state = START;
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

const answersOf = (f) => ({ ...f.known, ...state.answers[f.cui] });
const firm = () => {
  const f = FIRMS[state.firm];
  return { ...f, invoices: f.invoices.map((i) => assess(i, answersOf(f))) };
};
const date = (iso) => day.format(new Date(iso));
const openCases = () => firm().invoices.filter((i) => state.cases[i.key] && state.cases[i.key].step !== "closed");
const decision = (i) => state.decisions[i.key];
const undecided = () => firm().invoices.filter((i) => !decision(i));
const deductible = (i) => (state.cases[i.key]?.step === "closed" ? corrected(i).deductible : decision(i)?.action === "rejected" ? 0 : decision(i)?.override ? i.vat : i.deductible);
const headline = (i) => (i.rules.length ? ruleOf(i.rules[0]).title : "Fără observații");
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
  const at = list.findIndex((i) => i.key === invoice.key);
  const next = [...list.slice(at + 1), ...list.slice(0, at)].find((i) => !decisions[i.key]);
  if (action === "rejected" && canRequest(invoice)) {
    const cases = { ...state.cases, [invoice.key]: { step: "draft", text: requestText(invoice, firm().name, date) } };
    update({ decisions, cases, view: "urmariri", selected: next?.key ?? null, filter: "todo" },
      { focus: true, say: `Factura ${invoice.id} a fost respinsă. Mesajul către furnizor este pregătit.` });
    return;
  }
  const verb = action === "approved" ? "aprobată" : "respinsă";
  update(
    { decisions, selected: next?.key ?? null, filter: "todo" },
    { focus: true, say: `Factura ${invoice.id} a fost ${verb}. O poți schimba din Istoric.` }
  );
}

function undo(key) {
  const { [key]: removed, ...decisions } = state.decisions;
  const { [key]: dropped, ...cases } = state.cases;
  const invoice = firm().invoices.find((i) => i.key === key);
  update({ decisions, cases }, { say: `Decizia pentru ${invoice.id} a fost anulată.` });
}

/* ---------------------------------------------------- control de pornire */

const SCAN = ["Preiau facturile fictive", "Adun totalurile și verific TVA-ul", "Compar prețurile cu contractele", "Caut dubluri și furnizori necunoscuți"];
const calm = matchMedia("(prefers-reduced-motion: reduce)");

function startScan(event) {
  const { cui } = firm();
  const page = event.target.closest(".page");
  const done = () => update({ checked: { ...state.checked, [cui]: true } }, { focus: true, say: "Controlul este gata." });
  if (calm.matches) return done();
  page.querySelector(".scan-slot").replaceChildren(h("ol", { class: "scan" }, SCAN.map((t) => h("li", {}, t))));
  $("status").textContent = "Verific facturile.";
  /* Dacă omul a plecat între timp pe altă secțiune, nu îl întoarcem. */
  setTimeout(() => page.isConnected && done(), 2600);
}

function checkView() {
  const f = FIRMS[state.firm];
  const toInvoices = (label, primary) => h("button", { type: "button", class: "btn" + (primary ? "" : " ghost"), onclick: () => update({ view: "facturi", filter: "todo", selected: null }, { focus: true }) }, label);
  if (!state.checked[f.cui]) {
    return h("div", { class: "page" },
      h("h2", { tabindex: "-1", "data-focus": true }, "Ce s-a strecurat deja?"),
      h("p", { class: "lead" }, "Când îți vei conecta firma, Orixas va începe cu facturile recente din SPV. Încearcă acum, pe facturile fictive ale firmei " + f.name + "."),
      h("div", { class: "scan-slot" }, h("div", { class: "btns" },
        h("button", { type: "button", class: "btn", onclick: startScan }, "Pornește controlul"), toInvoices("Sari direct la facturi", false))));
  }
  const invoices = f.invoices.map((i) => assess(i, f.known ?? {}));
  const { found, stoppable, questions } = startCheck(invoices);
  return h("div", { class: "page" },
    h("h2", { tabindex: "-1", "data-focus": true }, `${money(stoppable)} lei de oprit de la plată`),
    h("p", { class: "lead" }, `Am verificat ${invoices.length} facturi fictive ale firmei ${f.name}. Alege o problemă ca să vezi factura.`),
    h("ul", { class: "found" }, found.map((g) => {
      /* Deschidem prima factură nerezolvată din grup. */
      const next = g.invoices.find((i) => !decision(i));
      const target = next ?? g.invoices[0];
      return h("li", {}, h("button", { type: "button", onclick: () => update({ view: "facturi", filter: next ? "todo" : "all", selected: target.key }, { focus: true }) },
        h("span", {}, h("b", {}, ruleOf(g.rule).title), h("span", {}, `${g.invoices.map((i) => i.partner).filter((p, n, all) => all.indexOf(p) === n).join(", ")} (${plural(g.invoices.length, "factură", "facturi")})`)),
        next ? h("span", { class: "found-sum" }, h("strong", {}, money(g.amount) + " lei"), h("span", {}, g.note)) : h("span", { class: "ok" }, "Ai decis")));
    })),
    questions.length > 0 && h("p", {}, `${questions.length === 1 ? "O întrebare așteaptă" : questions.length + " întrebări așteaptă"} răspunsul tău. `,
      h("button", { type: "button", class: "text-btn", onclick: () => update({ view: "memorie" }, { focus: true }) }, "Răspunde acum")),
    h("div", { class: "btns" }, toInvoices("Ia facturile pe rând", true)));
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
        h("td", { class: "right" }, has("contract") && l === i.lines[0]
          ? [strike(money(l.net)), h("ins", { class: "pen" }, money(corrected(i).lines[0].net))] : money(l.net)),
        h("td", { class: "right" }, vatCell(l))))),
      h("tfoot", {},
        h("tr", {}, h("th", { scope: "row", colspan: 2 }, "Total fără TVA și TVA"), h("td", { class: "right" }, money(i.net)),
          h("td", { class: "right" }, marked && !i.issued && i.deductible !== i.vat
            ? [strike(money(i.vat)), h("ins", { class: "pen" }, money(i.deductible))] : money(i.vat))),
        h("tr", { class: "grand" }, h("th", { scope: "row", colspan: 2 }, "Total de plată"),
          h("td", { class: "right", colspan: 2 }, has("total") || has("contract")
            ? [strike(money(i.statedTotal)), h("ins", { class: "pen" }, money(i.contract ? corrected(i).total : i.total))] : money(i.statedTotal) + " lei"))))));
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
    return [button(i.rules.includes("dublura") ? "Respinge dublura" : i.rules.includes("suspect") ? "Respinge și cere explicații" : "Respinge și cere corectarea", true, "rejected"),
      button("Aprobă așa cum e", false, "approved", true)];
  }
  if (i.rules.length) {
    return [button("Aprobă cu corectura", true, "approved"), button("Aprobă fără corectură", false, "approved", true), button("Respinge", false, "rejected")];
  }
  return [button("Aprobă", true, "approved"), button("Respinge", false, "rejected")];
}

/* Întrebarea despre ce nu scrie pe factură, sau răspunsul ținut minte. */
function factPanel(ask, option) {
  const q = QUESTIONS[ask];
  const answer = (id) => {
    const cui = firm().cui;
    const { [ask]: removed, ...rest } = answersOf(firm());
    const same = firm().invoices.filter((i) => i.facts.some((f) => f.ask === ask));
    const others = same.length;
    /* Dacă răspunsul se schimbă, o factură deja respinsă pentru el se judecă din nou. */
    const open = same.filter((i) => state.cases[i.key]).map((i) => i.key);
    const without = (all) => Object.fromEntries(Object.entries(all).filter(([key]) => !open.includes(key)));
    update({ decisions: without(state.decisions), cases: without(state.cases), answers: { ...state.answers, [cui]: id ? { ...rest, [ask]: id } : { ...rest, [ask]: null } } },
      { say: id ? `Am ținut minte. Răspunsul se aplică la ${plural(others, "factură", "facturi")}.` : "Răspunsul a fost șters. Alege din nou." });
  };
  return h("section", { class: "ask" + (option ? " known" : "") },
    h("h3", {}, option ? "Ținut minte de la tine" : q.text),
    h("p", {}, option ? option.fact : q.why),
    option?.note && h("p", { class: "law" }, option.note),
    h("div", { class: "btns" }, option
      ? h("button", { type: "button", class: "btn ghost btn-small", "aria-label": `Schimbă răspunsul: ${q.text}`, onclick: () => answer(null) }, "Schimbă răspunsul")
      : q.options.map((o) => h("button", { type: "button", class: "btn ghost btn-small", onclick: () => answer(o.id) }, o.label))));
}

function contractPanel(i) {
  const [line] = i.lines;
  return h("dl", { class: "compare" }, [
    ["Pe factură", `${money(line.price)} lei`],
    [`În contractul ${i.contract.id}`, `${money(i.contract.price)} lei`],
    ["În plus, cu TVA", `${money(overpaid(i))} lei`]
  ].map(([t, v]) => h("div", {}, h("dt", {}, t), h("dd", {}, v))));
}

function detail(i) {
  return h("div", { class: "detail" },
    h("button", { type: "button", class: "back btn ghost btn-small", onclick: () => update({ selected: null }) }, "Înapoi la listă"),
    paper(i),
    h("aside", { class: "findings", "aria-label": "Observații" },
      i.facts.map((f) => factPanel(f.ask, f.option)),
      i.rules.length
        ? i.rules.map((r) => h("section", {}, h("h3", {}, ruleOf(r).title), h("p", {}, ruleOf(r).plain), r === "contract" && contractPanel(i), h("p", { class: "law" }, ruleOf(r).law)))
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
      h("button", { type: "button", class: "btn ghost", onclick: () => update({ view: "rezumat" }, { focus: true }) }, "Vezi rezumatul"),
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

/* -------------------------------------------------------------- urmăriri */

const STEPS = { draft: "Mesaj pregătit", sent: "Trimis furnizorului", fixed: "Factura corectată a sosit", closed: "Rezolvat" };
const SUSPECT_STEPS = { ...STEPS, fixed: "Factura a fost stornată" };

function setCase(i, patch, say) {
  update({ cases: { ...state.cases, [i.key]: { ...state.cases[i.key], ...patch } } }, { say });
}

function caseCard(i) {
  const c = state.cases[i.key];
  const suspect = i.rules.includes("suspect");
  const at = Object.keys(STEPS).indexOf(c.step);
  const now = corrected(i);
  const id = "mesaj-" + i.key;
  const button = (label, primary, onclick) => h("button", { type: "button", class: "btn btn-small" + (primary ? "" : " ghost"), onclick }, label);
  const row = (label, before, after) => h("tr", {}, h("th", { scope: "row" }, label),
    h("td", { class: "right" }, before === after ? before : strike(before)), h("td", { class: "right" }, after));
  return h("article", { class: "case" },
    h("h3", {}, `${i.partner}, factura ${i.id}`),
    h("p", { class: "law" }, headline(i)),
    h("ol", { class: "steps" }, Object.values(suspect ? SUSPECT_STEPS : STEPS).map((label, n) =>
      h("li", { class: n <= at ? "done" : null, "aria-current": n === at && "step" }, label))),
    c.step === "draft" && [
      h("div", { class: "field" }, h("label", { for: id }, "Mesajul către furnizor"),
        h("textarea", { id, rows: 11, oninput: (e) => { state.cases[i.key].text = e.target.value; save(); } }, c.text)),
      h("div", { class: "btns" }, button("Aprobă și trimite", true, () => setCase(i, { step: "sent" }, "Simulare: mesajul a fost marcat ca trimis. Nu a plecat niciun email.")))],
    c.step === "sent" && [
      h("p", {}, `Orixas va urmări dacă vine ${suspect ? "stornarea sau contractul" : "factura corectată"}. Dacă furnizorul nu răspunde, îți va pregăti un nou mesaj.`),
      h("div", { class: "btns" }, button("Simulează răspunsul furnizorului", true, () => setCase(i, { step: "fixed" }, suspect ? `Factura ${i.id} a fost stornată. Verifică sumele.` : `Factura corectată pentru ${i.id} a sosit. Verific-o.`)))],
    (c.step === "fixed" || c.step === "closed") && [
      h("table", { class: "diff" },
        h("thead", {}, h("tr", {}, ["Sume în lei", "Înainte", "Corectat"].map((t, n) => h("th", { scope: "col", class: n && "right" }, t)))),
        h("tbody", {}, row("Fără TVA", money(i.net), money(now.net)), row(`TVA ${now.rate}%`, money(i.vat), money(now.vat)), row("Total", money(i.total), money(now.total)))),
      c.step === "fixed"
        ? h("div", { class: "btns" }, button(suspect ? "Aprobă stornarea" : "Aprobă factura corectată", true, () => setCase(i, { step: "closed" }, `Rezolvat: ${suspect ? "stornarea" : "factura corectată"} pentru ${i.id} a fost aprobată.`)))
        : h("p", { class: "ok" }, suspect ? `Rezolvat. Nu plătești ${money(i.total)} lei.` : i.contract ? `Rezolvat. Plătești cu ${money(overpaid(i))} lei mai puțin.` : `Rezolvat. Poți deduce ${money(now.deductible)} lei.`)]);
}

function casesView() {
  const list = firm().invoices.filter((i) => state.cases[i.key]);
  return h("div", { class: "page" },
    h("h2", { tabindex: "-1", "data-focus": true }, "Urmăriri"),
    list.length ? list.map(caseCard)
      : h("p", { class: "lead" }, "Când respingi o factură greșită, aici apare mesajul către furnizor și rămâne până vine factura corectată."),
    undecided().length > 0 && h("div", {}, h("button", { type: "button", class: "btn ghost", onclick: () => update({ view: "facturi" }, { focus: true }) }, "Înapoi la facturi")));
}

/* --------------------------------------------------------------- rezumat */

function summary() {
  const { name, invoices } = firm();
  const r = results(invoices, state.decisions, state.cases);
  const open = openCases().map((i) => `${i.partner}, factura ${i.id}: ${STEPS[state.cases[i.key].step].toLowerCase()}`);
  const questions = [...new Set(undecided().flatMap((i) => i.facts).filter((f) => !f.option).map((f) => QUESTIONS[f.ask].text))];
  return {
    name, open, questions,
    sums: [
      ["Bani opriți de la plată", r.stopped, r.waiting > 0 ? `Din ei, ${money(r.waiting)} lei așteaptă furnizorul.` : "Facturi duble, necerute sau peste contract."],
      ["TVA deductibil în plus", r.gained, "După răspunsurile tale și facturile corectate."],
      ["TVA care ar fi fost dedus greșit", r.avoided, "Corecturi pe care le-ai aprobat."]
    ]
  };
}

function summaryView() {
  const { name, open, questions, sums } = summary();
  const list = (title, items, none) => h("section", {}, h("h3", {}, title), items.length ? h("ul", {}, items.map((t) => h("li", {}, t))) : h("p", {}, none));
  return h("div", { class: "page" },
    h("h2", { tabindex: "-1", "data-focus": true }, "Rezumat, decembrie 2026"),
    h("p", { class: "lead" }, "Ce a ieșit din deciziile tale pentru " + name + "."),
    h("dl", { class: "gains" }, sums.map(([label, value, note]) => h("div", {}, h("dt", {}, label), h("dd", {}, h("strong", {}, money(value) + " lei"), h("span", {}, note))))),
    h("div", { class: "open-items" },
      list("Așteaptă furnizorul", open, "Nimic de urmărit acum."),
      list("Așteaptă răspunsul tău", questions, "Nicio întrebare deschisă.")),
    h("div", { class: "btns" }, h("button", { type: "button", class: "btn", onclick: downloadSummary }, "Descarcă rezumatul pentru contabil"),
      undecided().length > 0 && h("button", { type: "button", class: "btn ghost", onclick: () => update({ view: "facturi" }, { focus: true }) }, "Înapoi la facturi")));
}

function downloadSummary() {
  const { name, open, questions, sums } = summary();
  const section = (title, items) => ["", title, ...(items.length ? items.map((t) => "- " + t) : ["- nimic"])];
  download([
    "SIMULARE - date fictive", `${name}, decembrie 2026`, "",
    ...sums.map(([label, value]) => `${label}: ${money(value)} lei`),
    ...section("Așteaptă furnizorul", open), ...section("Așteaptă răspunsul tău", questions),
    ...section("Decizii", firm().invoices.filter(decision).map((i) =>
      `${i.id}, ${i.partner}: ${decision(i).action === "approved" ? (decision(i).override ? "aprobată fără corectură" : "aprobată") : "respinsă"}. ${i.rules.map((r) => `${ruleOf(r).title} (${ruleOf(r).law})`).join("; ") || "Fără observații"}`))
  ].join("\r\n"), "text/plain", "orixas-demo-rezumat.txt");
  $("status").textContent = "Rezumatul a fost descărcat.";
}

/* --------------------------------------------------------------- memorie */

function memoryView() {
  const { invoices } = firm();
  const facts = new Map(invoices.flatMap((i) => i.facts).map((f) => [f.ask, f.option]));
  return h("div", { class: "page" },
    h("h2", { tabindex: "-1", "data-focus": true }, "Ce știe despre firmă"),
    h("p", { class: "lead" }, "Lucruri care nu scriu pe factură. Răspunzi o dată, iar răspunsul se aplică și la facturile următoare."),
    facts.size
      ? h("div", { class: "findings" }, [...facts].map(([ask, option]) => factPanel(ask, option)))
      : h("p", {}, "Nicio întrebare pentru această firmă."));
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

function download(text, type, name) {
  const a = h("a", { href: URL.createObjectURL(new Blob(["\ufeff" + text], { type })), download: name });
  a.click();
  URL.revokeObjectURL(a.href);
}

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
      decision(i).override ? "Aprobată fără corectură" : i.rules.map((r) => ruleOf(r).law).join(", ")])
  ];
  const text = lines.map((l) => l.map((v) => `"${v.replaceAll('"', '""')}"`).join(";")).join("\r\n");
  download(text, "text/csv", "orixas-demo.csv");
  $("status").textContent = `Fișierul conține ${plural(approved.length, "factură aprobată", "facturi aprobate")}.`;
}

/* ---------------------------------------------------------------- randare */

function render() {
  const select = $("firma");
  select.replaceChildren(...FIRMS.map((f, n) => {
    const left = f.invoices.filter((i) => !decision(i)).length;
    return h("option", { value: n, selected: n === state.firm }, `${f.name} (${left || "gata"})`);
  }));
  for (const b of document.querySelectorAll("[data-view]")) {
    b.setAttribute("aria-pressed", String(b.dataset.view === state.view));
    if (b.dataset.view === "urmariri") b.textContent = openCases().length ? `Urmăriri (${openCases().length})` : "Urmăriri";
  }

  const received = firm().invoices.filter((i) => !i.issued);
  const total = (fn) => money(received.reduce((t, i) => t + fn(i), 0)) + " lei";
  $("totaluri").replaceChildren(...[
    ["De verificat", `${undecided().length} din ${firm().invoices.length}`],
    ["TVA pe facturi primite", total((i) => i.vat)],
    ["TVA deductibil acum", total(deductible)],
    ["Facturat peste contract", total(overpaid)]
  ].map(([label, value]) => h("div", {}, h("dt", {}, label), h("dd", {}, value))));

  screen.replaceChildren({ control: checkView, facturi: invoicesView, urmariri: casesView, rezumat: summaryView, memorie: memoryView, istoric: historyView, lege: lawView }[state.view]());
}

$("firma").addEventListener("change", (event) => update({ firm: Number(event.target.value), selected: null, filter: "todo" }));
for (const b of document.querySelectorAll("[data-view]")) b.addEventListener("click", () => update({ view: b.dataset.view }));
$("export").addEventListener("click", exportCsv);
$("reset").addEventListener("click", () =>
  update(START, { say: "Demo-ul a fost resetat." }));
narrow.addEventListener("change", render);
render();
