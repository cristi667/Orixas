import test from "node:test";
import assert from "node:assert/strict";
import { parseCui } from "../src/assets/js/cui.js";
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
