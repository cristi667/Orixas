import test from "node:test";
import assert from "node:assert/strict";
import { parseCui } from "../src/assets/js/cui.js";
import { firmsLabel, monthlyPrice, timeCost } from "../src/assets/js/pricing.js";
import { FIRMS, QUESTIONS, assess, corrected, overpaid, requestText, results, ruleOf, startCheck } from "../src/assets/js/demo-data.js";

test("CUI: acceptă cifra de control corectă, cu sau fără RO", () => {
  assert.equal(parseCui("RO 14399840"), "14399840");
  assert.equal(parseCui("14399840"), "14399840");
});

test("CUI: respinge cifra de control greșită și formatele invalide", () => {
  for (const bad of ["14399841", "RO", "", "abc", "0123456", "12345678901"]) assert.equal(parseCui(bad), null, bad);
});

test("demo: firmele fictive nu au CUI valid și orice regulă folosită există", () => {
  for (const firm of FIRMS) {
    assert.equal(parseCui(firm.cui), null, firm.cui);
    for (const invoice of firm.invoices) for (const rule of invoice.rules) assert.ok(ruleOf(rule), rule);
  }
});

test("demo: sumele corespund exemplelor fiscale", () => {
  const find = (id) => FIRMS.flatMap((f) => f.invoices).find((i) => i.id === id);
  /* Cifrele de pe prima pagină. */
  assert.deepEqual([find("BD-7730").net, find("BD-7730").vat, find("BD-7730").deductible], [650, 136.5, 73.5]);
  assert.equal(find("BR-0305").total, 2904);
  assert.equal(find("LD-33").deductible, 0);
  for (const i of FIRMS.flatMap((f) => f.invoices)) assert.ok(i.deductible <= i.vat, i.id);
});

test("preț: fiecare firmă la tariful treptei ei", () => {
  const expected = { 1: 100, 2: 160, 5: 340, 6: 390, 10: 590, 15: 840, 16: 880, 30: 1440, 31: 1475, 50: 2140 };
  for (const [firms, price] of Object.entries(expected)) assert.equal(monthlyPrice(Number(firms)), price, firms);
  for (let n = 1; n < 200; n += 1) assert.ok(monthlyPrice(n + 1) > monthlyPrice(n));
  assert.deepEqual([1, 5, 20, 101, 120].map(firmsLabel), ["1 firmă", "5 firme", "20 de firme", "101 firme", "120 de firme"]);
});

test("merită: costul timpului și pragul de ore", () => {
  assert.deepEqual(timeCost({ invoices: 150, minutes: 5, hourly: 10, firms: 1 }), { hours: 12.5, cost: 125, price: 100, hoursNeeded: 10 });
});

test("demo: răspunsul omului schimbă TVA-ul pe toate facturile cu aceeași întrebare", () => {
  const all = FIRMS[1].invoices.filter((i) => i.lines.some((l) => l.ask === "director"));
  assert.equal(all.length, 2);
  for (const i of all) {
    const half = assess(i, {});
    assert.deepEqual(half.rules, ["auto"]);
    assert.deepEqual(assess(i, { director: "personal" }).deductible, half.deductible);
    const full = assess(i, { director: "firma" });
    assert.deepEqual([full.rules, full.deductible], [[], i.vat]);
  }
  for (const f of FIRMS) for (const l of f.invoices.flatMap((i) => i.lines)) if (l.ask) assert.ok(QUESTIONS[l.ask]);
});

test("demo: factura corectată și mesajul către furnizor", () => {
  const find = (id) => FIRMS.flatMap((f) => f.invoices).find((i) => i.id === id);
  /* 36 de ore x 10 lei în plus = 360 lei, plus TVA 21%. */
  assert.equal(overpaid(find("CU-086")), 435.6);
  assert.deepEqual([corrected(find("CU-086")).net, corrected(find("CU-086")).total], [1800, 2178]);
  assert.deepEqual([corrected(find("UD-118")).vat, corrected(find("UD-118")).deductible, corrected(find("UD-118")).rules], [178.5, 178.5, []]);
  const text = requestText(find("CU-086"), "Brutăria Demo SRL", (d) => d);
  for (const part of ["CU-086", "CT-12", "60,00", "50,00", "435,60"]) assert.ok(text.includes(part), part);
  assert.ok(requestText(find("UD-118"), "X", (d) => d).includes("19%"));
});

test("demo: furnizorul necunoscut blochează factura până răspunde omul", () => {
  const i = FIRMS[0].invoices.find((x) => x.id === "PM-007");
  assert.deepEqual([assess(i, {}).blocking, assess(i, {}).deductible], [true, 0]);
  assert.deepEqual([assess(i, { promovare: "da" }).blocking, assess(i, { promovare: "da" }).deductible], [false, 312.9]);
  assert.equal(corrected(assess(i, { promovare: "nu" })).total, 0);
  assert.match(requestText(assess(i, {}), "X", (d) => d), /1\.802,90 lei.*Nu găsim un contract/);
});

test("demo: rezumatul nu amestecă banii opriți cu TVA-ul", () => {
  const view = (n, answers) => FIRMS[n].invoices.map((i) => assess(i, answers));
  const no = { action: "rejected" };
  const yes = { action: "approved" };
  const bakery = view(0, {});
  const key = (id) => bakery.find((i) => i.id === id).key;
  const decisions = { [key("CU-086")]: no, [key("PM-007")]: no, [key("UD-118")]: no, [key("BD-7730")]: yes };
  const cases = { [key("CU-086")]: { step: "closed" }, [key("PM-007")]: { step: "sent" }, [key("UD-118")]: { step: "closed" } };
  assert.deepEqual(results(bakery, decisions, cases), { stopped: 2238.5, waiting: 1802.9, gained: 178.5, avoided: 63 });
  const transport = view(1, { director: "firma" });
  const all = Object.fromEntries(transport.map((i) => [i.key, i.rules.includes("dublura") ? no : yes]));
  /* Dublura de 6.534 lei se oprește; jumătate din TVA-ul celor două facturi auto se câștigă; TVA la încasare doar se amână. */
  assert.deepEqual(results(transport, all, {}), { stopped: 6534, waiting: 0, gained: 115.5, avoided: 0 });
});

test("demo: controlul de pornire adună doar banii care se pot opri de la plată", () => {
  const check = (n) => startCheck(FIRMS[n].invoices.map((i) => assess(i, FIRMS[n].known ?? {})));
  assert.deepEqual([0, 1, 2].map((n) => check(n).stoppable), [2238.5, 6534, 237.16]);
  const by = Object.fromEntries(check(0).found.map((f) => [f.rule, f.amount]));
  /* Motorina: 42 lei. Vinul: 21 lei + 47,88 lei. */
  assert.deepEqual([by.auto, by.alcool, by.total], [42, 68.88, 36]);
  assert.deepEqual(check(0).questions.sort(), ["promovare", "vin"]);
});
