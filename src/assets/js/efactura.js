/*
 * Verificarea unui fișier e-Factura (UBL), pe regulile de calcul din EN 16931.
 * Lucrează pe un arbore simplu { name, text, attrs, children }, ca să poată fi testată și fără browser.
 */
import { parseCui } from "./cui.js";

const kids = (node, name) => (node ? node.children.filter((c) => c.name === name) : []);
const at = (node, path) => path.split("/").reduce((n, name) => kids(n, name)[0], node);
const textAt = (node, path) => at(node, path)?.text.trim() ?? "";
/** Suma în bani, sau null dacă lipsește ori nu e număr. */
const number = (text) => (/^[+-]?\d*\.?\d+$/.test(text) ? Number(text) : null);
const cents = (value) => Math.sign(value) * Math.round(Math.abs(value) * 100 + 1e-7);
const amount = (node, path) => {
  const value = number(textAt(node, path));
  return value === null ? null : cents(value);
};
const sum = (list) => list.reduce((a, b) => a + b, 0);

export const lei = (value, currency = "RON") =>
  (value / 100).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (currency === "RON" ? " lei" : " " + currency);

const REQUIRED = [
  ["BR-02", "ID", "Lipsește numărul facturii"],
  ["BR-03", "IssueDate", "Lipsește data emiterii"],
  ["BR-05", "DocumentCurrencyCode", "Lipsește moneda facturii"],
  ["BR-06", "AccountingSupplierParty/Party/PartyLegalEntity/RegistrationName", "Lipsește denumirea vânzătorului"],
  ["BR-07", "AccountingCustomerParty/Party/PartyLegalEntity/RegistrationName", "Lipsește denumirea cumpărătorului"]
];
const TOTALS = [
  ["BR-12", "LineExtensionAmount", "Lipsește suma rândurilor"],
  ["BR-13", "TaxExclusiveAmount", "Lipsește totalul fără TVA"],
  ["BR-14", "TaxInclusiveAmount", "Lipsește totalul cu TVA"],
  ["BR-15", "PayableAmount", "Lipsește suma de plată"]
];
const NEW_RATES_FROM = "2025-08-01";

/** Întoarce { info, findings } sau { problem } dacă fișierul nu este o e-Factura. */
export function checkInvoice(root) {
  if (root?.name !== "Invoice" && root?.name !== "CreditNote") {
    return { problem: "Fișierul este XML, dar nu este o e-Factura. Caută fișierul facturii, nu pe cel al semnăturii." };
  }
  const findings = [];
  const add = (level, code, title, text, found, expected) => findings.push({ level, code, title, text, found, expected });
  const currency = textAt(root, "DocumentCurrencyCode") || "RON";
  const money = (value) => lei(value, currency);
  const lines = [...kids(root, "InvoiceLine"), ...kids(root, "CreditNoteLine")];

  for (const [code, path, title] of REQUIRED) {
    if (!textAt(root, path)) add("error", code, title, "Câmpul este obligatoriu. Completează-l în programul de facturare și generează fișierul din nou.");
  }
  if (!lines.length) add("error", "BR-16", "Factura nu are niciun rând", "O e-Factura trebuie să conțină cel puțin un produs sau serviciu.");

  const totals = at(root, "LegalMonetaryTotal");
  for (const [code, path, title] of TOTALS) {
    if (amount(totals, path) === null) add("error", code, title, "Câmpul este obligatoriu și trebuie să fie un număr cu punct la zecimale.");
  }

  /* Codurile de TVA */
  for (const [party, who] of [["AccountingSupplierParty", "vânzătorului"], ["AccountingCustomerParty", "cumpărătorului"]]) {
    const scheme = kids(at(root, party + "/Party"), "PartyTaxScheme").find((s) => textAt(s, "TaxScheme/ID").toUpperCase() === "VAT");
    const id = textAt(scheme, "CompanyID").replace(/\s/g, "");
    if (!id) continue;
    if (!/^[A-Z]{2}/i.test(id)) {
      add("error", "BR-CO-09", `Codul de TVA al ${who} nu are prefixul țării`, "Pentru o firmă din România, codul începe cu RO.", id, parseCui(id) ? "RO" + parseCui(id) : undefined);
    } else if (/^RO/i.test(id) && !parseCui(id)) {
      add("warn", "Cifra de control", `CUI-ul ${who} pare greșit`, "Ultima cifră nu corespunde celorlalte. Compară CUI-ul cu cel din contract sau de pe site-ul ANAF.", id);
    }
  }

  /* Totalurile */
  const lineSums = lines.map((l) => amount(l, "LineExtensionAmount"));
  const lineTotal = amount(totals, "LineExtensionAmount");
  const net = amount(totals, "TaxExclusiveAmount");
  const gross = amount(totals, "TaxInclusiveAmount");
  const payable = amount(totals, "PayableAmount");
  const compare = (code, title, text, found, expected) => {
    if (found !== null && expected !== null && found !== expected) add("error", code, title, text, money(found), money(expected));
  };

  if (lines.length && lineSums.every((v) => v !== null)) {
    compare("BR-CO-10", "Suma rândurilor nu se potrivește", "Totalul rândurilor trebuie să fie egal cu suma lor. Caută un rând lipsă sau o rotunjire diferită.", lineTotal, sum(lineSums));
  }
  const charges = kids(root, "AllowanceCharge").map((c) => ({ plus: textAt(c, "ChargeIndicator") === "true", value: amount(c, "Amount") ?? 0, rate: number(textAt(c, "TaxCategory/Percent")), category: textAt(c, "TaxCategory/ID") }));
  const totalOf = (plus) => sum(charges.filter((c) => c.plus === plus).map((c) => c.value));
  const allowance = amount(totals, "AllowanceTotalAmount");
  const charge = amount(totals, "ChargeTotalAmount");
  compare("BR-CO-11", "Totalul reducerilor nu se potrivește", "Trebuie să fie suma reducerilor aplicate pe toată factura.", allowance ?? 0, totalOf(false));
  compare("BR-CO-12", "Totalul taxelor suplimentare nu se potrivește", "Trebuie să fie suma taxelor adăugate pe toată factura, de exemplu transportul.", charge ?? 0, totalOf(true));
  compare("BR-CO-13", "Totalul fără TVA nu se potrivește", "Se calculează astfel: suma rândurilor, minus reduceri, plus taxe suplimentare.", net, lineTotal === null ? null : lineTotal - (allowance ?? 0) + (charge ?? 0));

  const taxTotals = kids(root, "TaxTotal").filter((t) => (at(t, "TaxAmount")?.attrs.currencyID ?? currency) === currency);
  const taxTotal = taxTotals[0];
  const vat = amount(taxTotal, "TaxAmount");
  if (taxTotals.length !== 1 || vat === null) {
    add("error", "BR-CO-15", "Totalul TVA lipsește sau apare de mai multe ori", `Factura trebuie să aibă un singur total de TVA în moneda ${currency}.`);
  } else {
    compare("BR-CO-15", "Totalul cu TVA nu se potrivește", "Trebuie să fie totalul fără TVA plus TVA.", gross, net === null ? null : net + vat);
  }
  const rounding = amount(totals, "PayableRoundingAmount") ?? 0;
  compare("BR-CO-16", "Suma de plată nu se potrivește", "Trebuie să fie totalul cu TVA, minus ce s-a plătit deja, plus rotunjirea.", payable, gross === null ? null : gross - (amount(totals, "PrepaidAmount") ?? 0) + rounding);

  /* TVA pe fiecare cotă */
  const groups = kids(taxTotal, "TaxSubtotal").map((s) => ({ base: amount(s, "TaxableAmount"), tax: amount(s, "TaxAmount"), rate: number(textAt(s, "TaxCategory/Percent")), category: textAt(s, "TaxCategory/ID") }));
  if (groups.length && groups.every((g) => g.tax !== null)) {
    compare("BR-CO-14", "Totalul TVA nu se potrivește", "Trebuie să fie suma TVA-ului de la toate cotele.", vat, sum(groups.map((g) => g.tax)));
  }
  for (const g of groups) {
    if (g.base === null || g.tax === null || g.rate === null) continue;
    const expected = cents((g.base * g.rate) / 10000);
    const diff = Math.abs(Math.abs(g.tax) - Math.abs(expected));
    /* Testul oficial acceptă diferențe mai mici de 1, pentru rotunjiri. */
    if (diff >= 100) add("error", "BR-CO-17", `TVA-ul la cota ${g.rate}% nu se potrivește`, "Trebuie să fie baza înmulțită cu cota, rotunjită la două zecimale.", money(g.tax), money(expected));
    else if (diff > 1) add("warn", "BR-CO-17", `TVA-ul la cota ${g.rate}% diferă puțin`, "Diferența poate veni din rotunjirea pe rânduri. Regula o acceptă dacă este mai mică de 1.", money(g.tax), money(expected));
    if (g.category === "S") {
      const same = (category, rate) => category === "S" && rate === g.rate;
      const parts = lines.filter((l) => same(textAt(l, "Item/ClassifiedTaxCategory/ID"), number(textAt(l, "Item/ClassifiedTaxCategory/Percent")))).map((l) => amount(l, "LineExtensionAmount") ?? 0);
      const extra = charges.filter((c) => same(c.category, c.rate)).map((c) => (c.plus ? c.value : -c.value));
      const base = sum(parts) + sum(extra);
      if (Math.abs(base - g.base) >= 100) add("error", "BR-S-08", `Baza de calcul la cota ${g.rate}% nu se potrivește`, "Trebuie să fie suma rândurilor cu aceeași cotă, minus reduceri, plus taxe suplimentare.", money(g.base), money(base));
    }
  }

  /* Rândurile: preț × cantitate */
  lines.forEach((line, i) => {
    const quantity = number(textAt(line, "InvoicedQuantity") || textAt(line, "CreditedQuantity"));
    const price = number(textAt(line, "Price/PriceAmount"));
    const found = lineSums[i];
    if (quantity === null || price === null || found === null) return;
    const per = number(textAt(line, "Price/BaseQuantity")) || 1;
    const extra = sum(kids(line, "AllowanceCharge").map((c) => (textAt(c, "ChargeIndicator") === "true" ? 1 : -1) * (amount(c, "Amount") ?? 0)));
    const expected = cents((quantity * price) / per) + extra;
    if (Math.abs(found - expected) > 2) {
      add("warn", "Preț × cantitate", `Rândul ${i + 1} nu se potrivește`, `„${textAt(line, "Item/Name") || "Fără denumire"}”: valoarea diferă de preț înmulțit cu cantitate.`, money(found), money(expected));
    }
  });

  /* Cota și data */
  const issued = textAt(root, "IssueDate");
  const delivered = textAt(root, "Delivery/ActualDeliveryDate") || issued;
  const rates = [...new Set(groups.filter((g) => g.category === "S").map((g) => g.rate))];
  const old = rates.filter((r) => [19, 9, 5].includes(r));
  const early = rates.filter((r) => [21, 11].includes(r));
  if (old.length && delivered >= NEW_RATES_FROM) {
    add("warn", "Art. 291, Codul fiscal", `Cotă de TVA veche: ${old.join("% și ")}%`, "De la 1 august 2025, cotele sunt 21% și 11%. Cota veche rămâne corectă doar în câteva situații, de exemplu dacă livrarea a avut loc înainte.");
  } else if (early.length && delivered && delivered < NEW_RATES_FROM) {
    add("warn", "Art. 291, Codul fiscal", `Cota de ${early.join("% și ")}% nu exista la data facturii`, "Cotele de 21% și 11% se aplică de la 1 august 2025. Verifică data livrării.");
  }

  const notes = kids(root, "Note").map((n) => n.text).join(" ");
  if (textAt(root, "InvoicePeriod/DescriptionCode") === "432" || /tva la [iî]ncasare/i.test(notes)) {
    add("info", "Art. 297 alin. (2), Codul fiscal", "Factura are TVA la încasare", "Dacă tu ești cumpărătorul, deduci TVA-ul când o plătești.");
  }

  const order = { error: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.level] - order[b.level]);
  return {
    info: {
      kind: root.name === "CreditNote" ? "Notă de credit" : "Factură",
      id: textAt(root, "ID"), date: issued,
      seller: textAt(root, "AccountingSupplierParty/Party/PartyLegalEntity/RegistrationName"),
      buyer: textAt(root, "AccountingCustomerParty/Party/PartyLegalEntity/RegistrationName"),
      lines: lines.length, total: gross === null ? "" : money(gross)
    },
    findings
  };
}
