/* Meniul pe mobil și contorul de locuri Founder. */
const button = document.querySelector(".menu-btn");
const nav = document.getElementById("meniu");

function toggle(open) {
  button.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("open", open);
}
button.addEventListener("click", () => toggle(button.getAttribute("aria-expanded") !== "true"));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    toggle(false);
    button.focus();
  }
});

/* Locurile: pagina arată implicit „20 de locuri”; numărul real apare doar dacă serverul răspunde. */
export function showSeats(state) {
  for (const el of document.querySelectorAll("[data-seats]")) {
    [...el.children].forEach((box, i) => box.classList.toggle("taken", i < state.taken));
  }
  for (const el of document.querySelectorAll("[data-seats-text]")) {
    el.textContent = state.soldOut
      ? "Toate cele 20 de locuri sunt ocupate. Te poți înscrie pe lista de așteptare."
      : state.remaining === 1
        ? "A mai rămas un singur loc din 20."
        : `${state.remaining} din ${state.total} locuri sunt libere.`;
  }
}

if (document.querySelector("[data-seats], [data-seats-text]")) {
  fetch("/api/founder")
    .then((r) => (r.ok ? r.json() : null))
    .then((state) => state && showSeats(state))
    .catch(() => {});
}

/* Numără deschiderea paginii: doar adresa ei, fără cookie și fără identificator. */
if (!/^\/(admin|confirmare|anulare)/.test(location.pathname)) {
  navigator.sendBeacon?.("/api/count", JSON.stringify({ page: location.pathname }));
}
