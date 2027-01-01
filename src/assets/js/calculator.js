import { left, use } from "./limita.js";
import { deductible } from "./tva.js";

const MAX = 5;
const form = document.getElementById("calc-tva");
const field = form.elements;
const result = document.getElementById("calc-rezultat");
const quota = document.getElementById("calc-ramase");
const lei = (bani) => (bani / 100).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " lei";

const WHY = {
  firma: ["Cumpărătura este pentru activitatea taxabilă a firmei, deci TVA-ul se deduce integral.", "Art. 297 alin. (4), Codul fiscal"],
  masina: ["Mașina nu este folosită exclusiv în firmă, deci deduci jumătate din TVA.", "Art. 298 alin. (1), Codul fiscal"],
  alcool: ["TVA-ul pentru alcool și tutun nu se deduce, decât dacă le revinzi sau le folosești în serviciile tale.", "Art. 297 alin. (7) lit. b), Codul fiscal"]
};

function showQuota() {
  const n = left("calcule", MAX);
  quota.textContent = n ? `Mai ai ${n === 1 ? "un calcul gratuit" : `${n} calcule gratuite`} astăzi.` : "Ai folosit cele 5 calcule de astăzi. Mâine primești altele 5.";
  form.querySelector("button").disabled = !n;
  document.getElementById("limita").hidden = n > 0;
}

/** Acceptă „1.234,50”, „1234,50” și „1234.50”. */
function parse(text) {
  const clean = text.replace(/\s|lei/gi, "");
  const normal = clean.includes(",") ? clean.replaceAll(".", "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(clean) ? clean.replaceAll(".", "") : clean;
  return /^\d+(\.\d+)?$/.test(normal) ? Number(normal) : NaN;
}

function check(input, ok) {
  input.toggleAttribute("aria-invalid", !ok);
  document.getElementById(input.id + "-eroare").textContent = ok ? "" : "Scrie o sumă, de exemplu 1.250,50.";
  if (!ok) input.focus();
  return ok;
}

const syncPaid = () => (document.getElementById("camp-platit").hidden = !field.cash.checked);
field.cash.addEventListener("change", syncPaid);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!left("calcule", MAX)) return showQuota();
  const amount = parse(field.amount.value);
  const cash = field.cash.checked;
  const paid = parse(field.paid.value);
  if (!check(field.amount, amount > 0 && amount < 1e9)) return;
  if (cash && !check(field.paid, paid >= 0)) return;
  const r = deductible({ amount, rate: Number(field.rate.value), gross: field.gross.value === "da", use: field.use.value, cash, paid });
  document.getElementById("calc-acum").textContent = lei(r.now);
  const rows = [["TVA pe factură", r.vat], ...(r.later ? [["De dedus când plătești restul", r.later]] : []), ["Nu se deduce", r.lost], ["Total factură cu TVA", r.total]];
  document.getElementById("calc-detalii").replaceChildren(
    ...rows.map(([label, value]) => {
      const tr = document.createElement("tr");
      const th = Object.assign(document.createElement("th"), { scope: "row", textContent: label });
      const td = Object.assign(document.createElement("td"), { className: "right", textContent: lei(value) });
      tr.append(th, td);
      return tr;
    })
  );
  const [why, law] = WHY[field.use.value];
  document.getElementById("calc-motiv").textContent = why + (cash && r.now + r.later > 0 ? " Furnizorul aplică TVA la încasare, deci deduci pe măsură ce plătești." : "");
  document.getElementById("calc-temei").textContent = law + (cash && r.now + r.later > 0 ? "; art. 297 alin. (2)" : "");
  result.hidden = false;
  use("calcule");
  showQuota();
});

form.hidden = false;
syncPaid();
showQuota();
