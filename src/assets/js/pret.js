import { euro, firmsLabel, monthlyPrice, timeCost, validCount } from "./pricing.js";

const input = document.getElementById("cate-firme");
const result = document.getElementById("pret-total");
const detail = document.getElementById("pret-detaliu");

function show() {
  const n = Number(input.value);
  if (!validCount(n)) {
    result.textContent = "–";
    detail.textContent = "Scrie un număr între 1 și 5000.";
    return;
  }
  const total = monthlyPrice(n);
  result.textContent = euro(total);
  detail.textContent = n === 1 ? "pe lună, pentru 1 firmă" : `pe lună, pentru ${firmsLabel(n)}. În medie ${euro(total / n)} de firmă.`;
}

input.addEventListener("input", show);
document.getElementById("calculator").hidden = false;
show();

/* „Merită pentru mine?”: doar cifrele vizitatorului. */
const worth = document.getElementById("merita");
const hoursText = (n) => n.toLocaleString("ro-RO", { maximumFractionDigits: 1 }) + " ore";

function showWorth() {
  const v = Object.fromEntries(["invoices", "minutes", "hourly", "firms"].map((k) => [k, Number(worth.elements[k].value)]));
  const total = document.getElementById("merita-cost");
  const verdict = document.getElementById("merita-verdict");
  if (!(v.invoices > 0 && v.minutes > 0 && v.hourly > 0 && validCount(v.firms))) {
    total.textContent = "–";
    verdict.textContent = "Completează toate câmpurile cu numere mai mari decât 0.";
    return;
  }
  const r = timeCost(v);
  total.textContent = euro(Math.round(r.cost));
  const now = `Atât te costă acum verificarea, pe lună: ${hoursText(r.hours)} de lucru. Orixas ar costa ${euro(r.price)}.`;
  verdict.textContent = r.hoursNeeded <= r.hours
    ? `${now} Își acoperă prețul dacă îți economisește cel puțin ${hoursText(r.hoursNeeded)}.`
    : `${now} Doar ca timp economisit, nu merită.`;
}

worth.addEventListener("input", showWorth);
worth.addEventListener("submit", (event) => event.preventDefault());
document.getElementById("merita-sectiune").hidden = false;
showWorth();
