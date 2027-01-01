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

/* Regula depinde de contractul facturii, deci nu apare la „Întreabă legea”. */
export const CONTRACT_RULE = {
  title: "Preț peste contract",
  law: "Verificare după contractul încărcat, fără temei fiscal",
  plain: "Prețul de pe factură este mai mare decât cel din contract. Cere corectarea sau actul adițional care schimbă prețul."
};
export const SUSPECT_RULE = {
  title: "Furnizor necunoscut",
  law: "Verificare internă, fără temei fiscal",
  plain: "Este prima factură de la acest furnizor și nu există un contract sau o comandă. Confirmă că ai cerut serviciul înainte să plătești."
};
export const ruleOf = (id) => ({ contract: CONTRACT_RULE, suspect: SUSPECT_RULE })[id] ?? RULES[id];

/* Ce nu scrie pe factură. Opțiunea cu `full` înseamnă TVA deductibil integral. */
export const QUESTIONS = {
  masina: {
    text: "Mașina B 00 DMO este folosită doar pentru firmă?",
    why: "Pe factură nu scrie. Până răspunzi, calculăm prudent, cu 50%.",
    options: [
      { id: "firma", label: "Doar pentru firmă", full: true, fact: "Mașina B 00 DMO este folosită doar pentru firmă.", note: "Păstrează foile de parcurs, sunt dovada obișnuită." },
      { id: "personal", label: "Și personal", fact: "Mașina B 00 DMO este folosită și personal." }
    ]
  },
  director: {
    text: "Mașina B 00 TST este folosită doar pentru firmă?",
    why: "Pe factură nu scrie. Până răspunzi, calculăm prudent, cu 50%.",
    options: [
      { id: "firma", label: "Doar pentru firmă", full: true, fact: "Mașina B 00 TST este folosită doar pentru firmă.", note: "Păstrează foile de parcurs, sunt dovada obișnuită." },
      { id: "personal", label: "Și personal", fact: "Mașina B 00 TST este folosită și personal." }
    ]
  },
  vin: {
    text: "Vinul de la Alimentara Demo este cumpărat ca să îl revinzi?",
    why: "Pe factură nu scrie. Până răspunzi, calculăm prudent, fără TVA dedus.",
    options: [
      { id: "revanzare", label: "Da, îl revând", full: true, fact: "Vinul de la Alimentara Demo este cumpărat pentru revânzare.", note: "Trebuie să apară și în facturile sau bonurile tale de vânzare." },
      { id: "protocol", label: "Nu, e pentru protocol", fact: "Vinul de la Alimentara Demo este pentru protocol." }
    ]
  },
  promovare: {
    text: "Ai comandat ceva de la Promovare Demo SRL?",
    why: "Nu găsim un contract sau o comandă. Până răspunzi, nu includem factura la TVA deductibil.",
    options: [
      { id: "da", label: "Da, am comandat", full: true, fact: "Promovare Demo SRL este un furnizor confirmat de tine.", note: "Încarcă și contractul, ca să putem compara prețul data viitoare." },
      { id: "nu", label: "Nu, nu știu de ea", fact: "Nu ai comandat nimic de la Promovare Demo SRL." }
    ]
  }
};

/* line: [descriere, cantitate, unitate, preț unitar, regulă?, întrebare?] */
const inv = (id, date, partner, lines, extra = {}) => ({ id, date, partner, lines, ...extra });

const SOURCE = [
  {
    cui: "RO 10000001",
    name: "Brutăria Demo SRL",
    /* Un răspuns dat „mai demult”, ca memoria să se vadă de la început. */
    known: { masina: "personal" },
    invoices: [
      inv("MD-2041", "2026-12-28", "Moara Demo SRL", [["Făină albă tip 650, sac 25 kg", 40, "saci", 62.5], ["Făină integrală, sac 25 kg", 12, "saci", 71]], { rate: 11 }),
      /* Aceeași factură ca pe prima pagină (src/pages/index.html). */
      inv("BD-7730", "2026-12-27", "Benzinăria Demo SRL", [["Motorină, autoturism B 00 DMO", 62.5, "l", 6.4, "auto", "masina"], ["Vin roșu", 2, "sticle", 50, "alcool"], ["Hârtie A4", 6, "topuri", 25]]),
      inv("AD-0912", "2026-12-23", "Alimentara Demo SRL", [["Cafea boabe 1 kg", 4, "buc", 68], ["Vin roșu 0,75 l", 6, "sticle", 38, "alcool", "vin"]]),
      inv("CU-086", "2026-12-23", "Curățenie Demo SRL", [["Curățenie spațiu de producție", 36, "ore", 60]], { rule: "contract", contract: { id: "CT-12", date: "2026-09-15", price: 50 } }),
      inv("PM-007", "2026-12-22", "Promovare Demo SRL", [["Pachet promovare online", 1, "buc", 1490, "suspect", "promovare"]]),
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
      inv("SD-556", "2026-12-28", "Service Auto Demo SRL", [["Plăcuțe de frână, autoturism B 00 TST", 1, "set", 420, "auto", "director"], ["Manoperă, B 00 TST", 2, "ore", 180, "auto", "director"]]),
      inv("BD-7815", "2026-12-27", "Benzinăria Demo SRL", [["Motorină, autoturism B 00 TST", 50, "l", 6.4, "auto", "director"]]),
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
      inv("LM-804", "2026-12-28", "Lemn Demo SRL", [["Placaj mesteacăn 18 mm", 14, "foi", 212]], { rule: "contract", contract: { id: "CT-31", date: "2026-10-01", price: 198 } }),
      inv("CD-2207", "2026-12-24", "Cadouri Demo SRL", [["Coș cadou, produse alimentare", 5, "buc", 95], ["Whisky 0,7 l", 5, "sticle", 110, "alcool"]]),
      inv("ID-64", "2026-12-22", "Instalații Demo SRL", [["Înlocuire exhaustor", 1, "serv", 1280]], { rule: "incasare" }),
      inv("FD-019", "2026-12-17", "Ferometal Demo SRL", [["Balamale inox", 120, "buc", 9.5], ["Șuruburi 4x40", 8, "cutii", 31]], { rate: 19, rule: "cota" }),
      inv("AT-0077", "2026-12-30", "Cafenea Exemplu SRL", [["Mese la comandă", 6, "buc", 740]], { issued: true })
    ]
  }
];

const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
/* Cât din TVA se poate deduce acum, pe fiecare regulă. */
const SHARE = { auto: 0.5, alcool: 0, incasare: 0, cota: 0, dublura: 0, suspect: 0 };
/* Regulile care cer respingerea facturii, nu aprobarea cu TVA corectat. */
const BLOCKING = new Set(["cota", "total", "dublura", "contract", "suspect"]);

function compute(source, key) {
  const rate = source.rate ?? 21;
  const lines = source.lines.map(([label, qty, unit, price, rule, ask]) => {
    const net = round(qty * price);
    const vat = round((net * rate) / 100);
    const applied = rule || source.rule;
    return { label, qty, unit, price, rule, ask, net, vat, deductible: applied in SHARE ? round(vat * SHARE[applied]) : vat };
  });
  const sum = (field) => round(lines.reduce((total, line) => total + line[field], 0));
  const net = sum("net");
  const vat = sum("vat");
  const total = round(net + vat);
  const rules = [...new Set([source.rule, ...lines.map((l) => l.rule)].filter(Boolean))];
  return {
    ...source, source, key, rate, lines, net, vat, total, rules,
    statedTotal: source.statedTotal ?? total,
    deductible: source.issued ? 0 : sum("deductible"),
    blocking: rules.some((r) => BLOCKING.has(r))
  };
}

/* Factura văzută prin răspunsurile date de om: un răspuns poate scoate o corectură. */
export function assess(invoice, answers) {
  const facts = [...new Set(invoice.lines.map((l) => l.ask).filter(Boolean))]
    .map((ask) => ({ ask, option: QUESTIONS[ask].options.find((o) => o.id === answers[ask]) }));
  const full = new Set(facts.filter((f) => f.option?.full).map((f) => f.ask));
  const lines = invoice.lines.map((l) => (full.has(l.ask) ? { ...l, rule: undefined, deductible: l.vat } : l));
  const rules = [...new Set([invoice.rule, ...lines.map((l) => l.rule)].filter(Boolean))];
  return {
    ...invoice, lines, facts, rules,
    blocking: rules.some((r) => BLOCKING.has(r)),
    deductible: invoice.issued ? 0 : round(lines.reduce((t, l) => t + l.deductible, 0))
  };
}

const isSuspect = (i) => i.rules.includes("suspect");

/* Cum ar arăta factura corectată de furnizor. Contractul se aplică primului rând, iar factura necerută se stornează. */
export function corrected({ source, key, rules }) {
  if (rules.includes("suspect")) return compute({ ...source, lines: source.lines.map(([label, , unit, price]) => [label, 0, unit, price]) }, key);
  const lines = source.contract
    ? source.lines.map((l, n) => (n ? l : [l[0], l[1], l[2], source.contract.price, ...l.slice(4)]))
    : source.lines;
  return compute({ ...source, lines, rule: undefined, rate: source.rule === "cota" ? 21 : source.rate }, key);
}

/* Cât s-a facturat peste contract, cu TVA. */
export const overpaid = (i) => (i.contract ? round(i.total - corrected(i).total) : 0);

/* Regulile pe care le rezolvă furnizorul, nu noi. */
export const canRequest = (i) => !i.issued && (i.rule === "cota" || i.rule === "contract" || isSuspect(i));

export function requestText(i, firm, date) {
  const [line] = i.lines;
  const reason = isSuspect(i)
    ? `Am primit factura ${i.id} din ${date(i.date)}, în valoare de ${money(i.total)} lei, pentru „${line.label}”. Nu găsim un contract sau o comandă pentru acest serviciu.\n\nVă rugăm să ne trimiteți documentul pe baza căruia ați emis factura. Dacă a fost emisă din greșeală, vă rugăm să o stornați.`
    : i.contract
    ? `Pe factura ${i.id} din ${date(i.date)}, prețul pentru „${line.label}” este de ${money(line.price)} lei. În contractul ${i.contract.id} din ${date(i.contract.date)}, prețul este de ${money(i.contract.price)} lei.\n\nDiferența este de ${money(overpaid(i))} lei, cu TVA. Vă rugăm să ne trimiteți factura corectată sau actul adițional care schimbă prețul.`
    : `Factura ${i.id} din ${date(i.date)} are TVA de ${i.rate}%. Pentru livrările de după 1 august 2025, cota standard este de 21%, conform art. 291 alin. (1) din Codul fiscal.\n\nVă rugăm să ne trimiteți factura corectată. Dacă factura se referă la o livrare mai veche, spuneți-ne data livrării.`;
  return `Bună ziua,\n\n${reason}\n\nMulțumim,\n${firm}`;
}

/*
 * Ce a ieșit din deciziile omului. Sumele sunt separate, pentru că nu sunt același fel de bani:
 * stopped = bani de plată opriți; waiting = partea din ei care depinde încă de furnizor;
 * gained = TVA deductibil în plus, după răspunsuri și facturi corectate; avoided = TVA care ar fi fost dedus greșit.
 */
export function results(invoices, decisions, cases) {
  const r = { stopped: 0, waiting: 0, gained: 0, avoided: 0 };
  for (const i of invoices) {
    const d = decisions[i.key];
    if (!d || i.issued) continue;
    const closed = cases[i.key]?.step === "closed";
    if (d.action === "rejected") {
      const stopped = isSuspect(i) || i.rules.includes("dublura") ? i.total : overpaid(i);
      r.stopped += stopped;
      if (cases[i.key] && !closed) r.waiting += stopped;
      if (closed && i.rule === "cota") r.gained += corrected(i).deductible;
    } else if (!d.override) {
      const before = compute(i.source, i.key);
      if (!isSuspect(before)) r.gained += i.deductible - before.deductible;
      /* La TVA la încasare deducerea doar se amână, deci nu o numărăm. */
      if (i.rule !== "incasare") r.avoided += i.vat - i.deductible;
    }
  }
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, round(v)]));
}

/* Controlul de pornire: ce se găsește în facturile existente, grupat pe regulă, înainte de orice decizie. */
const IMPACT = {
  suspect: ["de confirmat înainte de plată", (i) => i.total],
  dublura: ["ceruți a doua oară", (i) => i.total],
  contract: ["peste prețul din contract", overpaid],
  cota: ["TVA blocat până la corectare", (i) => i.vat],
  total: ["diferență la total, SPV ar respinge factura", (i) => Math.abs(i.statedTotal - i.total)],
  auto: ["TVA care nu se deduce", (i) => lost(i, "auto")],
  alcool: ["TVA care nu se deduce", (i) => lost(i, "alcool")],
  incasare: ["TVA care se deduce abia la plată", (i) => i.vat]
};
const lost = (i, rule) => i.lines.reduce((t, l) => t + (l.rule === rule ? l.vat - l.deductible : 0), 0);

export function startCheck(invoices) {
  const found = Object.entries(IMPACT).map(([rule, [note, amount]]) => {
    const hits = invoices.filter((i) => i.rules.includes(rule));
    return { rule, note, invoices: hits, amount: round(hits.reduce((t, i) => t + amount(i), 0)) };
  }).filter((f) => f.invoices.length);
  const payment = new Set(["suspect", "dublura", "contract"]);
  return {
    found,
    stoppable: round(found.filter((f) => payment.has(f.rule)).reduce((t, f) => t + f.amount, 0)),
    questions: [...new Set(invoices.flatMap((i) => i.facts).filter((f) => !f.option).map((f) => f.ask))]
  };
}

export const FIRMS = SOURCE.map((firm) => ({
  ...firm,
  invoices: firm.invoices.map((i, n) => compute(i, `${firm.cui.slice(3)}-${n}`))
}));

const number = new Intl.NumberFormat("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });
export const money = (n) => number.format(n);
