/*
 * Planurile și prețurile, în EUR pe lună. Aceleași cifre apar ca text în src/pages/pret.html,
 * termeni.html, contabili.html, antreprenori.html și index.html (verificate în tests/data.test.mjs).
 */
export const PLANS = {
  firma: { name: "Firmă", price: 49, firms: 1, invoices: 300 },
  contabil: { name: "Contabil", price: 79, firms: 10, invoices: 500 },
  cabinet: { name: "Cabinet", price: 199, firms: 30, invoices: 2000 },
  /* Prețul pornește de aici; cel final se stabilește cu clientul, înainte de plată. */
  control: { name: "Control", price: 299, from: true, firms: 1, invoices: null }
};

/* Primii abonați care plătesc primesc reducerea cât timp rămân abonați. */
export const FOUNDER = { subscribers: 20, percent: 20 };

/**
 * Planul potrivit pentru câte firme și facturi are omul. `team` = cabinet cu mai mulți utilizatori.
 * `over` = depășește cel mai mare plan pentru contabili, deci prețul se discută.
 */
export function planFor({ firms = 1, invoices = 1, accountant = firms > 1, team = false }) {
  if (!accountant) return { id: invoices <= PLANS.firma.invoices ? "firma" : "control", over: false };
  const fits = (id) => firms <= PLANS[id].firms && invoices <= PLANS[id].invoices;
  if (!team && fits("contabil")) return { id: "contabil", over: false };
  return { id: "cabinet", over: !fits("cabinet") };
}

export const euro = (n) => n.toLocaleString("ro-RO", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2, useGrouping: "always" }) + " EUR";
export const priceLabel = (id) => (PLANS[id].from ? "de la " : "") + euro(PLANS[id].price);
export const founderPrice = (id) => Math.round(PLANS[id].price * (100 - FOUNDER.percent)) / 100;
export const validCount = (n) => Number.isInteger(n) && n >= 1 && n <= 5000;

/** Cât costă azi verificarea și câte ore ar trebui să economisească Orixas ca să-și acopere prețul. */
export function timeCost({ invoices, minutes, hourly, firms }) {
  const hours = (invoices * minutes) / 60;
  const plan = planFor({ firms, invoices });
  const price = PLANS[plan.id].price;
  return { hours, cost: hours * hourly, plan, price, hoursNeeded: price / hourly };
}
