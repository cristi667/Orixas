import { parseCui } from "./cui.js";
import { post } from "./api.js";
import { referral } from "./site.js";
import { PLANS, planFor, validCount } from "./pricing.js";

const form = document.getElementById("rezervare");
const submit = form.querySelector("[type=submit]");
const status = document.getElementById("rezervare-status");
const firms = document.getElementById("camp-firme");

function syncRole() {
  const accountant = form.role.value === "contabil";
  firms.hidden = !accountant;
  form.firmsCount.required = accountant;
  document.getElementById("eticheta-cui").textContent = accountant ? "CUI-ul cabinetului" : "CUI-ul firmei";
}

const params = new URLSearchParams(location.search);
const fromUrl = params.get("rol");
if (Object.hasOwn(PLANS, params.get("plan") ?? "")) form.plan.value = params.get("plan");
form.ref.value = referral;
if (fromUrl === "contabil" || fromUrl === "antreprenor") form.role.value = fromUrl;
form.addEventListener("change", (event) => event.target.name === "role" && syncRole());
syncRole();

function setError(field, message) {
  const el = document.getElementById("eroare-" + field);
  if (!el) return;
  el.textContent = message || "";
  for (const input of form.querySelectorAll(`[name="${field}"]`)) {
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }
}

function showErrors(errors) {
  for (const { field, message } of errors) setError(field, message);
  const first = errors[0] && form.querySelector(`[name="${errors[0].field}"]`);
  first?.focus();
}

form.addEventListener("input", (event) => setError(event.target.name, ""));

form.firmsCount.addEventListener("input", () => {
  const n = Number(form.firmsCount.value);
  const { id, over } = planFor({ accountant: true, firms: n });
  document.getElementById("plan-potrivit").textContent = !validCount(n)
    ? ""
    : over
      ? "Peste 30 de firme, prețul îl stabilim împreună, pornind de la planul Cabinet."
      : `Ți se potrivește planul ${PLANS[id].name}.`;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  const data = {
    role: form.role.value,
    plan: form.plan.value,
    phone: form.phone.value.trim(),
    ref: form.ref.value.trim(),
    wantsTest: form.wantsTest.checked,
    email: form.email.value.trim(),
    cui: form.cui.value.trim(),
    firmsCount: Number(form.firmsCount.value),
    consentLegal: form.consentLegal.checked,
    marketingConsent: form.marketingConsent.checked
  };

  const errors = [];
  if (!data.role) errors.push({ field: "role", message: "Alege una dintre variante." });
  if (!data.plan) errors.push({ field: "plan", message: "Alege un plan. Îl poți schimba până la activare." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) {
    errors.push({ field: "email", message: "Scrie o adresă completă, de exemplu ana@firma.ro." });
  }
  if (!parseCui(data.cui)) {
    errors.push({ field: "cui", message: "CUI-ul nu este valid. Verifică cifrele de pe certificatul de înregistrare." });
  }
  if (data.role === "contabil" && !validCount(data.firmsCount)) {
    errors.push({ field: "firmsCount", message: "Scrie un număr între 1 și 5000." });
  }
  if (!data.consentLegal) errors.push({ field: "consentLegal", message: "Bifează acordul ca să poți rezerva." });
  ["role", "plan", "phone", "email", "cui", "firmsCount", "ref", "consentLegal"].forEach((f) => setError(f, ""));
  if (errors.length) return showErrors(errors);

  submit.disabled = true;
  submit.textContent = "Se trimite…";
  const result = await post("/api/reservations", data);
  submit.disabled = false;
  submit.textContent = "Rezervă gratuit";

  if (!result.ok) {
    if (result.details) showErrors(result.details);
    status.textContent = result.message || "Rezervarea nu a fost trimisă. Încearcă din nou.";
    return;
  }
  document.getElementById("trimis-email").textContent = result.email;
  form.hidden = true;
  const sent = document.getElementById("trimis");
  sent.hidden = false;
  sent.focus();
});

document.getElementById("alta-adresa").addEventListener("click", () => {
  document.getElementById("trimis").hidden = true;
  form.hidden = false;
  form.email.focus();
});
