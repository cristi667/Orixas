import { post } from "./api.js";

const token = location.hash.slice(1);
const button = document.getElementById("confirma-anularea");
const detail = document.getElementById("detaliu");

if (token) {
  button.hidden = false;
  detail.textContent = "Locul devine liber pentru altcineva, iar emailul și CUI-ul tău se șterg definitiv.";
}

button.addEventListener("click", async () => {
  button.disabled = true;
  button.textContent = "Se anulează…";
  const result = await post("/api/reservations/cancel", { token });
  if (result.ok) {
    button.hidden = true;
    document.getElementById("titlu").textContent = "Rezervarea este anulată";
    detail.textContent = "Ți-am șters datele. Poți rezerva din nou oricând mai sunt locuri libere.";
  } else {
    button.disabled = false;
    button.textContent = "Anulează rezervarea";
    detail.textContent = result.message;
  }
});
