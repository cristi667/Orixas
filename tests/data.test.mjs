import test from "node:test";
import assert from "node:assert/strict";
import { parseCui } from "../src/assets/js/cui.js";
import { firmsLabel, monthlyPrice, timeCost } from "../src/assets/js/pricing.js";
import { FIRMS, RULES } from "../src/assets/js/demo-data.js";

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
    for (const invoice of firm.invoices) for (const rule of invoice.rules) assert.ok(RULES[rule], rule);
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
