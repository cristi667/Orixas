import { post } from "./api.js";
import { showSeats } from "./site.js";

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
  showSeats(result.founder);
  document.getElementById("anuleaza").href = "/anulare#" + token;
  if (result.status === "confirmed") {
    document.getElementById("numar").textContent = result.seatNumber;
    show("Locul tău este rezervat", `Locul Founder este pe numele firmei cu CUI ${result.cui}. Nu ai nimic de plătit acum. Îți scriem înainte de lansare.`, "loc");
  } else {
    show("Ești pe lista de așteptare", "Toate cele 20 de locuri sunt ocupate. Îți scriem dacă se eliberează unul.", "asteptare");
  }
}
