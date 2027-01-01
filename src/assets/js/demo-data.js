/*
 * Date fictive pentru demo. Sumele se calculează din linii, niciodată scrise de mână.
 * CUI-urile au intenționat cifra de control greșită, ca să nu aparțină unei firme reale.
 */

/* Regulile pe care le explică demo-ul. Textele sunt rezumate, nu citate din lege. */
export const RULES = {
  auto: {
    title: "TVA deductibil doar 50%",
    law: "Art. 298 alin. (1), Codul fiscal",
    plain: "Pentru un autoturism folosit și în interes personal, firma recuperează doar jumătate din TVA. La fel pentru combustibil, reparații și leasing.",
    question: "Cât TVA deduc pentru mașina firmei?",
    answer: "Jumătate, dacă mașina are cel mult 3.500 kg și nouă locuri și nu este folosită exclusiv pentru activitatea firmei. Regula acoperă cumpărarea, leasingul și cheltuielile legate de mașină: motorină, benzină, reparații. Pentru folosirea exclusivă în firmă există excepții, iar foaia de parcurs este dovada obișnuită."
  },
  alcool: {
    title: "TVA nedeductibil la alcool",
    law: "Art. 297 alin. (7) lit. b), Codul fiscal",
    plain: "TVA-ul pentru băuturi alcoolice și tutun nu se recuperează, decât dacă firma le revinde sau le folosește în serviciile pe care le prestează.",
    question: "Pot deduce TVA pentru alcoolul cumpărat de firmă?",
    answer: "Nu, cu excepția cazului în care îl revinzi sau îl folosești într-un serviciu pe care îl prestezi, de exemplu într-un restaurant. Regula este aceeași pentru tutun. Celelalte produse de pe aceeași factură se judecă separat."
  },
  cota: {
    title: "Cotă de TVA veche",
    law: "Art. 291 alin. (1), Codul fiscal",
    plain: "Factura folosește 19%, dar cota standard este 21% de la 1 august 2025. Furnizorul trebuie să corecteze factura.",
    question: "Ce fac cu o factură care are TVA 19%?",
    answer: "Verifică data livrării. De la 1 august 2025 cota standard este 21%, așa că o livrare ulterioară cu 19% este, de regulă, greșită. Cere furnizorului să corecteze factura înainte să o înregistrezi."
  },
  incasare: {
    title: "TVA deductibil abia la plată",
    law: "Art. 297 alin. (2), Codul fiscal",
    plain: "Furnizorul aplică TVA la încasare. Recuperezi TVA-ul când plătești factura, nu când o primești.",
    question: "Când deduc TVA dacă furnizorul aplică TVA la încasare?",
    answer: "În momentul în care plătești. Dacă plătești o parte din factură, deduci partea corespunzătoare. Factura trebuie să conțină mențiunea „TVA la încasare”."
  },
  total: {
    title: "Totalul nu se potrivește",
    law: "Regula BR-CO-15, standardul EN 16931 (CIUS-RO)",
    plain: "Totalul cu TVA trebuie să fie exact suma dintre valoarea fără TVA și TVA. SPV ar respinge factura, așa că o corectezi înainte de trimitere.",
    question: "De ce îmi respinge SPV o factură emisă?",
    answer: "Cel mai des pentru că datele nu respectă regulile tehnice CIUS-RO: totaluri care nu se adună, cod de țară lipsă sau o cotă de TVA declarată greșit. Regula BR-CO-15, de exemplu, cere ca totalul cu TVA să fie valoarea fără TVA plus TVA."
  },
  dublura: {
    title: "Factură primită de două ori",
    law: "Verificare internă, fără temei legal",
    plain: "Același furnizor, același număr și aceeași sumă ca la o factură deja existentă. Înregistrată de două ori, ar dubla cheltuiala și TVA-ul.",
    question: "Ce fac cu o factură care apare de două ori?",
    answer: "Păstrezi un singur exemplar în evidență. Dacă furnizorul a emis din greșeală două facturi cu numere diferite pentru aceeași livrare, îi ceri să o storneze pe una."
  }
};

/* line: [descriere, cantitate, unitate, preț unitar, regulă?] */
const inv = (id, date, partner, lines, extra = {}) => ({ id, date, partner, lines, ...extra });

const SOURCE = [
  {
    cui: "RO 10000001",
    name: "Brutăria Demo SRL",
    invoices: [
      inv("MD-2041", "2026-12-28", "Moara Demo SRL", [["Făină albă tip 650, sac 25 kg", 40, "saci", 62.5], ["Făină integrală, sac 25 kg", 12, "saci", 71]], { rate: 11 }),
      /* Aceeași factură ca pe prima pagină (src/pages/index.html). */
      inv("BD-7730", "2026-12-27", "Benzinăria Demo SRL", [["Motorină, autoturism folosit și personal", 62.5, "l", 6.4, "auto"], ["Vin roșu", 2, "sticle", 50, "alcool"], ["Hârtie A4", 6, "topuri", 25]]),
      inv("AD-0912", "2026-12-23", "Alimentara Demo SRL", [["Cafea boabe 1 kg", 4, "buc", 68], ["Vin roșu 0,75 l", 6, "sticle", 38, "alcool"]]),
      inv("UD-118", "2026-12-22", "Utilaje Demo SRL", [["Revizie cuptor", 1, "serv", 850]], { rate: 19, rule: "cota" }),
      inv("BR-0305", "2026-12-29", "Cofetăria Exemplu SRL", [["Servicii de coacere, decembrie", 1, "serv", 2400]], { issued: true, rule: "total", statedTotal: 2940 }),
      inv("PD-4410", "2026-12-19", "Papetăria Demo SRL", [["Role casă de marcat", 50, "buc", 2.8], ["Etichete autocolante", 10, "seturi", 14.5]])
    ]
  },
  {
    cui: "RO 20000001",
    name: "Transport Demo SRL",
    invoices: [
      inv("BD-7802", "2026-12-29", "Benzinăria Demo SRL", [["Motorină, camion peste 3.500 kg", 410, "l", 6.4]]),
      inv("SD-556", "2026-12-28", "Service Auto Demo SRL", [["Plăcuțe de frână, autoturism director", 1, "set", 420, "auto"], ["Manoperă", 2, "ore", 180, "auto"]]),
      inv("SD-551", "2026-12-20", "Service Auto Demo SRL", [["Anvelope camion", 4, "buc", 1350]]),
      inv("SD-551", "2026-12-21", "Service Auto Demo SRL", [["Anvelope camion", 4, "buc", 1350]], { rule: "dublura" }),
      inv("LD-33", "2026-12-18", "Logistică Demo PFA", [["Servicii de dispecerat", 1, "lună", 1900]], { rule: "incasare" }),
      inv("TD-1190", "2026-12-30", "Depozit Exemplu SRL", [["Transport intern, 3 curse", 3, "curse", 1150]], { issued: true })
    ]
  },
  {
    cui: "RO 30000001",
    name: "Atelier Demo SRL",
    invoices: [
      inv("LM-804", "2026-12-28", "Lemn Demo SRL", [["Placaj mesteacăn 18 mm", 14, "foi", 212]]),
      inv("CD-2207", "2026-12-24", "Cadouri Demo SRL", [["Coș cadou, produse alimentare", 5, "buc", 95], ["Whisky 0,7 l", 5, "sticle", 110, "alcool"]]),
      inv("ID-64", "2026-12-22", "Instalații Demo SRL", [["Înlocuire exhaustor", 1, "serv", 1280]], { rule: "incasare" }),
      inv("FD-019", "2026-12-17", "Ferometal Demo SRL", [["Balamale inox", 120, "buc", 9.5], ["Șuruburi 4x40", 8, "cutii", 31]], { rate: 19, rule: "cota" }),
      inv("AT-0077", "2026-12-30", "Cafenea Exemplu SRL", [["Mese la comandă", 6, "buc", 740]], { issued: true })
    ]
  }
];

const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
/* Cât din TVA se poate deduce acum, pe fiecare regulă. */
const SHARE = { auto: 0.5, alcool: 0, incasare: 0, cota: 0, dublura: 0 };
/* Regulile care cer respingerea facturii, nu aprobarea cu TVA corectat. */
const BLOCKING = new Set(["cota", "total", "dublura"]);

function compute(source, key) {
  const rate = source.rate ?? 21;
  const lines = source.lines.map(([label, qty, unit, price, rule]) => {
    const net = round(qty * price);
    const vat = round((net * rate) / 100);
    const applied = rule || source.rule;
    return { label, qty, unit, price, rule, net, vat, deductible: applied in SHARE ? round(vat * SHARE[applied]) : vat };
  });
  const sum = (field) => round(lines.reduce((total, line) => total + line[field], 0));
  const net = sum("net");
  const vat = sum("vat");
  const total = round(net + vat);
  const rules = [...new Set([source.rule, ...lines.map((l) => l.rule)].filter(Boolean))];
  return {
    ...source, key, rate, lines, net, vat, total, rules,
    statedTotal: source.statedTotal ?? total,
    deductible: source.issued ? 0 : sum("deductible"),
    blocking: rules.some((r) => BLOCKING.has(r))
  };
}

export const FIRMS = SOURCE.map((firm) => ({
  ...firm,
  invoices: firm.invoices.map((i, n) => compute(i, `${firm.cui.slice(3)}-${n}`))
}));

const number = new Intl.NumberFormat("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });
export const money = (n) => number.format(n);
