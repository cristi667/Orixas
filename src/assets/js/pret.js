import { euro, firmsLabel, monthlyPrice, validCount } from "./pricing.js";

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
