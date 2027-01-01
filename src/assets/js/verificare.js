import { checkInvoice } from "./efactura.js";
import { readInvoice } from "./fisier.js";
import { left, use } from "./limita.js";

const MAX = 3;
const input = document.getElementById("fisier");
const zone = document.getElementById("zona");
const status = document.getElementById("stare");
const quota = document.getElementById("ramase");
const result = document.getElementById("rezultat");

const el = (tag, className, ...content) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...content.filter((c) => c !== undefined && c !== ""));
  return node;
};
const LABEL = { error: "Greșeală", warn: "De verificat", info: "De știut" };

function showQuota() {
  const n = left("verificari", MAX);
  quota.textContent = n ? `Mai ai ${n === 1 ? "o verificare gratuită" : `${n} verificări gratuite`} astăzi.` : "Ai folosit cele 3 verificări de astăzi. Mâine primești altele 3.";
  input.disabled = !n;
  zone.classList.toggle("off", !n);
  document.getElementById("limita").hidden = n > 0;
}

function row(f) {
  const values = el("div", "check-values");
  if (f.found !== undefined) values.append(el("p", "", el("span", "soft", "Scrie "), el("s", "", f.found)));
  if (f.expected !== undefined) values.append(el("p", "", el("span", "soft", "Corect "), el("strong", "pen", f.expected)));
  return el("li", "check-" + f.level, el("div", "", el("p", "check-code", `${LABEL[f.level]}. ${f.code}`), el("h3", "", f.title), el("p", "", f.text)), values);
}

function show({ info, findings }, example) {
  const errors = findings.filter((f) => f.level === "error").length;
  const warns = findings.filter((f) => f.level === "warn").length;
  const title = errors
    ? errors === 1 ? "Am găsit o greșeală" : `Am găsit ${errors} greșeli`
    : warns ? "Nicio greșeală de calcul, dar verifică" : "Calculele se potrivesc";
  const heading = el("h2", "", title);
  heading.tabIndex = -1;
  const facts = [example ? "Factură fictivă" : info.kind, info.id && `nr. ${info.id}`, info.date && `din ${info.date.split("-").reverse().join(".")}`].filter(Boolean).join(" ");
  const names = [info.seller && `Vânzător: ${info.seller}.`, info.buyer && `Cumpărător: ${info.buyer}.`, info.total && `Total: ${info.total}.`].filter(Boolean).join(" ");
  const advice = errors
    ? "Corectează în programul de facturare și generează fișierul din nou."
    : "Am verificat câmpurile principale, codurile de TVA, totalurile și cotele. SPV aplică și alte reguli, deci rezultatul nu garantează acceptarea.";
  result.replaceChildren(heading, el("p", "lead", `${facts}. ${names}`), el("p", "", advice));
  if (findings.length) result.append(el("ul", "checks", ...findings.map(row)));
  result.append(el("p", "soft", "Nu am verificat cât TVA poți deduce. Pentru asta ai ", Object.assign(el("a", "", "calculatorul de TVA"), { href: "/calculator-tva" }), "."));
  result.hidden = false;
  heading.focus({ preventScroll: true });
  result.scrollIntoView({ block: "start" });
}

async function run(buffer, example) {
  status.textContent = "";
  result.hidden = true;
  try {
    const outcome = checkInvoice(await readInvoice(buffer));
    if (outcome.problem) throw new Error(outcome.problem);
    if (!example) use("verificari");
    show(outcome, example);
  } catch (error) {
    status.textContent = error.message;
  }
  showQuota();
}

async function take(files) {
  if (!left("verificari", MAX)) return showQuota();
  if (files.length > 1) status.textContent = "Alege o singură factură.";
  else if (files[0]) await run(await files[0].arrayBuffer());
  input.value = "";
}

input.addEventListener("change", () => take([...input.files]));
for (const type of ["dragover", "dragleave", "drop"]) {
  zone.addEventListener(type, (event) => {
    event.preventDefault();
    zone.classList.toggle("over", type === "dragover");
    if (type === "drop") take([...event.dataTransfer.files]);
  });
}
document.getElementById("exemplu").addEventListener("click", async () => {
  const response = await fetch("/assets/exemplu-efactura.xml").catch(() => null);
  if (response?.ok) run(await response.arrayBuffer(), true);
  else status.textContent = "Exemplul nu s-a putut încărca. Încearcă din nou.";
});
document.getElementById("verificator").hidden = false;
showQuota();
