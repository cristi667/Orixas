/* Onboarding: trei întrebări, primul rezultat, planul potrivit, votul pentru următorul modul. */
import { FIRMS, QUESTIONS, assess, money, requestText, ruleOf, startCheck } from "./demo-data.js";
import { FOUNDER, euro, founderPrice, PLANS, planFor, priceLabel } from "./pricing.js";
import { FIRMS_COUNT, INVOICES, MODULES, PAINS, ROLES } from "./raspunsuri.js";

const screen = document.getElementById("pas");
const KEY = "orixasIncepe";
const day = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const read = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
let state = { answers: {}, counted: [], ...read() };
const save = () => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* fără stocare, pagina merge până la reîncărcare */ }
};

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

/* Trimite doar răspunsul ales, ca să adune 1 la total. O singură dată pe grup în aceeași vizită. */
function count(group, id) {
  if (state.counted.includes(group)) return;
  state.counted.push(group);
  save();
  navigator.sendBeacon?.("/api/count", JSON.stringify({ answer: `${group}:${id}` }));
}

const isAccountant = () => state.answers.rol !== "antreprenor";
const label = (v) => (Array.isArray(v) ? v[0] : v);

const STEPS = [
  { key: "rol", title: () => "Ce te descrie?", options: () => ROLES },
  {
    key: "volum",
    title: () => (isAccountant() ? "Câte firme ai în grijă?" : "Câte facturi primești pe lună?"),
    options: () => (isAccountant() ? FIRMS_COUNT : INVOICES)
  },
  { key: "problema", title: () => "Ce te supără cel mai tare?", options: () => PAINS }
];
const LAST = STEPS.length + 1;

/* Un pas se deschide doar dacă răspunsurile dinaintea lui există. */
const reachable = (n) => STEPS.slice(0, n).every((s) => Object.hasOwn(s.options(), state.answers[s.key] ?? "")) ? n : 0;

function go(n, { push = true } = {}) {
  if (push) history.pushState({ step: n }, "");
  render(n, true);
}

function ring() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("ring");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M62 4C30 0 2 20 2 52c0 32 26 45 52 44 27-1 45-18 44-47C97 18 74 4 38 9");
  svg.append(path);
  return svg;
}

function questionView(n) {
  const step = STEPS[n];
  const chosen = state.answers[step.key];
  const list = h("div", { class: "answers", role: "group", "aria-labelledby": "intrebare" });
  for (const [id, value] of Object.entries(step.options())) {
    const text = h("span", { class: "answer-text" }, label(value));
    const button = h("button", { type: "button", class: "answer", "aria-pressed": String(id === chosen) }, text);
    if (id === chosen) text.append(ring());
    button.addEventListener("click", () => {
      if (list.classList.contains("done")) return;
      list.classList.add("done");
      for (const other of list.children) {
        other.setAttribute("aria-pressed", String(other === button));
        other.querySelector(".ring")?.remove();
      }
      text.append(ring());
      if (step.key === "rol" && id !== chosen) delete state.answers.volum;
      state.answers[step.key] = id;
      save();
      count(step.key === "volum" ? (isAccountant() ? "firme" : "facturi") : step.key, id);
      setTimeout(() => go(n + 1), calm.matches ? 0 : 480);
    });
    list.append(button);
  }
  return [
    h("p", { class: "step" }, `Întrebarea ${n + 1} din ${STEPS.length}`),
    h("h2", { id: "intrebare", tabindex: "-1" }, step.title()),
    list,
    n > 0 && back()
  ];
}

const back = () => h("button", { type: "button", class: "text-btn", onclick: () => history.back() }, "Înapoi");
const next = (text) => h("button", { type: "button", class: "btn", onclick: () => go(LAST) }, text);

/* ------------------------------------------------------- primul rezultat */

function foundList(firms, rules) {
  const shown = firms.flatMap((firm) =>
    startCheck(firm.invoices.map((i) => assess(i, firm.known ?? {}))).found
      .filter((f) => rules.includes(f.rule))
      .map((f) => ({ ...f, where: (firms.length > 1 ? `${firm.name}, factură de la ` : "") + f.invoices.map((i) => i.partner).join(", ") })));
  const total = shown.reduce((t, f) => t + f.amount, 0);
  const list = h("ul", { class: "finds" }, shown.map((f) =>
    h("li", {}, h("span", {}, h("b", {}, ruleOf(f.rule).title), h("span", { class: "soft" }, f.where)),
      h("span", { class: "amount" }, h("strong", {}, money(f.amount) + " lei"), h("span", { class: "soft" }, f.note)))));
  return { total, list };
}

const RESULTS = {
  plati() {
    /* Comparația cu contractul apare doar la planurile care o includ. */
    const withContract = ["cabinet", "control"].includes(planNow().id);
    const { total, list } = foundList(isAccountant() ? FIRMS : FIRMS.slice(0, 1), ["suspect", "dublura", ...(withContract ? ["contract"] : [])]);
    return [`${money(total)} lei, opriți înainte de plată`, isAccountant()
      ? "Plăți de verificat la mai multe firme, într-o singură listă. Le vezi înainte să plătească clientul, nu după."
      : "Orixas te va întreba înainte să plătești, nu după.", list];
  },
  tva() {
    const { total, list } = foundList(isAccountant() ? FIRMS : FIRMS.slice(0, 1), ["cota", "auto", "alcool"]);
    return [`${money(total)} lei TVA de lămurit`, "Dacă treceai tot TVA-ul de pe facturi la deducere, declarai prea mult. Fiecare corectură vine cu articolul de lege.", list];
  },
  timp() {
    const q = QUESTIONS.director;
    const invoices = FIRMS[1].invoices.filter((i) => i.lines.some((l) => l.ask === "director"));
    const sum = h("strong", { class: "big" });
    const note = h("p", {});
    const buttons = q.options.map((o) => h("button", { type: "button", class: "btn ghost", "aria-pressed": "false", onclick: () => show(o) }, o.label));
    function show(option) {
      const vat = invoices.reduce((t, i) => t + assess(i, option ? { director: option.id } : {}).deductible, 0);
      sum.textContent = money(vat) + " lei";
      note.textContent = option ? `TVA deductibil pe ambele facturi. ${option.fact} Nu te mai întrebăm.` : "TVA deductibil acum. Alege un răspuns și vezi ce se schimbă.";
      buttons.forEach((b, k) => b.setAttribute("aria-pressed", String(q.options[k] === option)));
    }
    show(null);
    return ["Răspunzi o dată, nu la fiecare factură", `Aceeași mașină apare pe ${invoices.length} facturi. Orixas te va întreba o singură dată și va ține minte.`,
      h("div", { class: "slip" }, h("p", { class: "slip-q" }, q.text), h("div", { class: "btns" }, buttons), h("div", { "aria-live": "polite" }, sum, note))];
  },
  furnizori() {
    const invoice = FIRMS[0].invoices.find((i) => i.rules.includes("cota"));
    return ["Mesajul e scris. Tu doar îl aprobi.", `${invoice.partner} a folosit cota veche de TVA. Factura va rămâne pe listă până vine cea corectată.`,
      h("blockquote", { class: "slip letter" }, requestText(invoice, FIRMS[0].name, (d) => day.format(new Date(d))))];
  }
};

function resultView() {
  const [title, lead, content] = RESULTS[state.answers.problema]();
  return [
    h("p", { class: "step" }, "Exemplu cu facturi fictive"),
    h("h2", { tabindex: "-1" }, title),
    h("p", { class: "lead" }, lead),
    content,
    h("div", { class: "btns" }, next("Vezi planul potrivit"), h("a", { class: "btn ghost", href: "/demo" }, "Încearcă tot demo-ul")),
    back()
  ];
}

/* ---------------------------------------------------- planul și votul */

const INCLUDES = {
  firma: ["O firmă și până la 300 de facturi pe lună", "Alerte la dubluri și la furnizori necunoscuți", "Întrebări cu memorie și mesaje către furnizori", "Rezumat lunar cu banii opriți de la plată"],
  contabil: ["Până la 10 firme și 500 de facturi pe lună", "O singură listă cu facturile care cer atenție", "Întrebări trimise clienților", "Istoric separat pentru fiecare firmă"],
  cabinet: ["Până la 30 de firme și 2.000 de facturi pe lună", "Mai mulți utilizatori, cu istoricul deciziilor", "Comparația dintre preț și contract", "Întrebări trimise clienților"],
  control: ["O firmă cu peste 300 de facturi pe lună", "Comparația dintre preț și contract", "Mai mulți utilizatori, cu istoricul deciziilor", "Alerte, întrebări cu memorie și mesaje către furnizori"]
};

function planNow() {
  const { rol, volum } = state.answers;
  return rol === "antreprenor"
    ? planFor({ invoices: INVOICES[volum][1] })
    : planFor({ accountant: true, team: rol === "cabinet", firms: FIRMS_COUNT[volum][1] });
}

function voteView() {
  const box = h("div", { class: "vote" });
  const thanks = (id) => box.replaceChildren(
    h("h3", { tabindex: "-1" }, `Am notat: ${MODULES[id][0]}.`),
    h("p", {}, "Construim întâi verificarea facturilor. Apoi începem cu modulul cerut de cei mai mulți.")
  );
  if (state.vote) {
    thanks(state.vote);
    return box;
  }
  box.append(
    h("h3", {}, "Ce ai vrea să rezolvăm după facturi?"),
    h("p", {}, "Modulele de mai jos nu există încă. Votul tău ne spune cu care începem."),
    h("div", { class: "modules" }, Object.entries(MODULES).map(([id, [name, text]]) =>
      h("button", { type: "button", onclick: () => {
        state.vote = id;
        count("modul", id);
        save();
        thanks(id);
        box.firstElementChild.focus();
      } }, h("b", {}, name), h("span", {}, text))))
  );
  return box;
}

function planView() {
  const { id, over } = planNow();
  count("plan", id);
  const reserve = new URLSearchParams({ rol: isAccountant() ? "contabil" : "antreprenor", plan: id });
  return [
    h("p", { class: "step" }, over ? "Peste 30 de firme" : "Ți se potrivește"),
    h("h2", { tabindex: "-1" }, over ? "Pornim de la Cabinet" : `Planul ${PLANS[id].name}`),
    h("div", { class: "plan-in" },
      h("div", {},
        h("p", { class: "plan-price" }, priceLabel(id), h("span", {}, "pe lună, abia după lansare")),
        over && h("p", {}, "Prețul acoperă 30 de firme. Pentru câte ai tu îl stabilim împreună, înainte de orice plată."),
        h("p", {}, `Rezervi înainte de lansare și ai prima lună gratuită. Primii ${FOUNDER.subscribers} de abonați plătesc cu ${FOUNDER.percent}% mai puțin, permanent: la prețul de acum, ${PLANS[id].from ? "de la " : ""}${euro(founderPrice(id))} pe lună.`),
        h("div", { class: "btns" }, h("a", { class: "btn", href: "/rezerva?" + reserve }, "Rezervă gratuit"), h("a", { class: "btn ghost", href: "/pret" }, "Compară planurile")),
        h("p", {}, "Fără card. Nu vrei să lași CUI-ul? ", h("a", { href: "/anunt" }, "Lasă doar emailul"), ".")),
      h("ul", { class: "plain lead" }, INCLUDES[id].map((t) => h("li", {}, t)))),
    voteView(),
    h("button", { type: "button", class: "text-btn", onclick: () => { state.answers = {}; save(); go(0); } }, "Răspunde din nou")
  ];
}

function render(n, focus) {
  const step = reachable(Math.min(n, STEPS.length)) === 0 ? 0 : n;
  const view = step < STEPS.length ? questionView(step) : step === LAST ? planView() : resultView();
  screen.replaceChildren(...view.filter(Boolean));
  screen.dataset.step = step;
  if (!focus) return;
  scrollTo(0, 0);
  screen.querySelector("h2").focus({ preventScroll: true });
}

addEventListener("popstate", (event) => render(event.state?.step ?? 0, true));
const start = history.state?.step ?? 0;
history.replaceState({ step: start }, "");
render(start, false);
