/* Calculul TVA-ului deductibil pentru o singură factură. Sumele sunt în bani (întregi). */
export const SHARE = { firma: 1, masina: 0.5, alcool: 0 };

/** amount și paid în lei; gross = suma include TVA; cash = furnizorul aplică TVA la încasare. */
export function deductible({ amount, rate, gross, use, cash, paid }) {
  const value = Math.round(amount * 100);
  const net = gross ? Math.round((value * 100) / (100 + rate)) : value;
  const vat = gross ? value - net : Math.round((value * rate) / 100);
  const total = net + vat;
  const allowed = Math.round(vat * SHARE[use]);
  const ratio = cash ? Math.min(1, Math.max(0, Math.round(paid * 100) / total)) : 1;
  const now = Math.round(allowed * ratio);
  return { net, vat, total, now, later: allowed - now, lost: vat - allowed };
}
