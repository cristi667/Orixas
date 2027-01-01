/* Validarea CUI-ului, folosită și în browser, și în Worker. */
const WEIGHTS = [7, 5, 3, 2, 1, 7, 5, 3, 2];

/** Întoarce cifrele CUI-ului (fără RO) dacă cifra de control e corectă, altfel null. */
export function parseCui(value) {
  const digits = String(value).toUpperCase().replace(/[\s.-]/g, "").replace(/^RO/, "");
  if (!/^[1-9]\d{1,9}$/.test(digits)) return null;
  const body = digits.slice(0, -1).padStart(9, "0");
  const sum = WEIGHTS.reduce((total, weight, i) => total + weight * Number(body[i]), 0);
  return ((sum * 10) % 11) % 10 === Number(digits.at(-1)) ? digits : null;
}
