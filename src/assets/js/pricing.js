/*
 * Prețul Founder, în EUR pe lună: prima firmă 100, apoi fiecare firmă la tariful treptei ei.
 * Aceleași cifre apar ca text în src/pages/pret.html și termeni.html.
 */
export const BASE = 100;
export const TIERS = [
  { upTo: 5, each: 60 },
  { upTo: 15, each: 50 },
  { upTo: 30, each: 40 },
  { upTo: Infinity, each: 35 }
];

export function monthlyPrice(firms) {
  let total = BASE;
  let counted = 1;
  for (const { upTo, each } of TIERS) {
    const inTier = Math.max(0, Math.min(firms, upTo) - counted);
    total += inTier * each;
    counted += inTier;
  }
  return total;
}

/** „1 firmă”, „5 firme”, „20 de firme” */
export function firmsLabel(n) {
  if (n === 1) return "1 firmă";
  return `${n.toLocaleString("ro-RO")} ${n % 100 === 0 || n % 100 > 19 ? "de firme" : "firme"}`;
}

export const euro = (n) => n.toLocaleString("ro-RO", { maximumFractionDigits: 2, useGrouping: "always" }) + " EUR";
export const validCount = (n) => Number.isInteger(n) && n >= 1 && n <= 5000;

/** Cât costă azi verificarea și câte ore ar trebui să economisească Orixas ca să-și acopere prețul. */
export function timeCost({ invoices, minutes, hourly, firms }) {
  const hours = (invoices * minutes) / 60;
  const price = monthlyPrice(firms);
  return { hours, cost: hours * hourly, price, hoursNeeded: price / hourly };
}
