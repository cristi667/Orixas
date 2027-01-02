import { post } from "./api.js";

const title = document.getElementById("titlu");
const detail = document.getElementById("detaliu");
const token = location.hash.slice(1);

function show(heading, message, link) {
  title.textContent = heading;
  detail.textContent = message;
  for (const el of document.querySelectorAll("[data-stare]")) el.hidden = el.dataset.stare !== link;
}

const result = token
  ? await post("/api/reservations/confirm", { token })
  : { ok: false, message: "Deschide pagina din linkul primit pe email." };

if (!result.ok) {
  show("Rezervarea nu este confirmată", result.message, "eroare");
} else {
  document.getElementById("anuleaza").href = "/anulare#" + token;
  show(
    "Rezervarea este confirmată",
    `Este pe numele firmei cu CUI ${result.cui}. Ai prima lună gratuită și nimic de plătit acum. Îți scriem înainte de lansare${result.wantsTest ? " și când începem testele" : ""}.`,
    "gata"
  );
}
