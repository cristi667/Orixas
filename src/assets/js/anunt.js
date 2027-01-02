/* Formularul „Anunță-mă la lansare”. Pe /anunt#token confirmă adresa și permite ștergerea ei. */
import { post } from "./api.js";
import { referral } from "./site.js";

const form = document.querySelector("[data-anunt]");
const sent = document.querySelector("[data-anunt-trimis]");
const error = document.getElementById("anunt-eroare");
const submit = form.querySelector("button");

function showError(message) {
  error.textContent = message;
  if (message) form.email.setAttribute("aria-invalid", "true");
  else form.email.removeAttribute("aria-invalid");
}

form.email.addEventListener("input", () => showError(""));
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = form.email.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    showError("Scrie o adresă completă, de exemplu ana@firma.ro.");
    form.email.focus();
    return;
  }
  submit.disabled = true;
  const result = await post("/api/launch-list", { email, ref: referral });
  submit.disabled = false;
  if (!result.ok) return showError(result.message);
  form.hidden = true;
  sent.textContent = `Mai e un pas: deschide linkul trimis la ${result.email}. Dacă nu apare, verifică în Spam. Dacă erai deja pe listă, nu mai ai nimic de făcut.`;
  sent.hidden = false;
  sent.focus();
});

const token = location.hash.slice(1);
const title = document.getElementById("anunt-titlu");
if (title && /^[0-9a-f]{64}$/.test(token)) {
  const detail = document.getElementById("anunt-detaliu");
  const leave = document.getElementById("anunt-iesi");
  const section = document.getElementById("anunt-lansare");
  const show = (heading, message) => {
    title.textContent = heading;
    detail.textContent = message;
  };

  section.hidden = true;
  show("Confirmăm adresa…", "");
  const result = await post("/api/launch-list/confirm", { token });
  if (result.ok) {
    show("Te anunțăm la lansare.", `Scriem o singură dată, la ${result.email}. Păstrează emailul primit dacă vrei să te scoți mai târziu de pe listă.`);
    leave.hidden = false;
  } else {
    show("Adresa nu este confirmată", result.message);
    section.hidden = false;
  }

  leave.addEventListener("click", async () => {
    leave.disabled = true;
    const removed = await post("/api/launch-list/remove", { token });
    leave.disabled = false;
    if (!removed.ok) {
      detail.textContent = removed.message;
      return;
    }
    leave.hidden = true;
    show("Nu mai ești pe listă", "Ți-am șters adresa.");
  });
}
