/* Meniul pe mobil, codul de recomandare și numărarea paginilor. */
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

/* Codul ambasadorului (?de=cod) trece din pagină în pagină prin adresă, ca să nu salvăm nimic în browser. */
export const referral = new URLSearchParams(location.search).get("de") ?? "";
if (referral) {
  const carry = (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || link.origin !== location.origin || link.getAttribute("href").startsWith("#")) return;
    const url = new URL(link.href);
    url.searchParams.set("de", referral);
    link.href = url.href;
  };
  for (const type of ["click", "auxclick", "contextmenu"]) document.addEventListener(type, carry, true);
}

/* Numără deschiderea paginii: doar adresa ei, fără cookie și fără identificator. */
if (!/^\/(admin|confirmare|anulare)/.test(location.pathname)) {
  navigator.sendBeacon?.("/api/count", JSON.stringify({ page: location.pathname }));
}
