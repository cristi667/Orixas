import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { checkInvoice } from "../src/assets/js/efactura.js";
import { xmlFromZip } from "../src/assets/js/fisier.js";
import { deductible } from "../src/assets/js/tva.js";

/* Cititor XML minimal, doar pentru fișierele simple din teste. */
function tree(xml) {
  const root = { children: [] };
  const stack = [root];
  for (const [, close, tag, attrs, text] of xml.replace(/<\?.*?\?>/, "").matchAll(/<(\/?)([\w:]+)([^>]*)>([^<]*)/g)) {
    if (close) stack.pop();
    else {
      const node = { name: tag.split(":").pop(), text, attrs: Object.fromEntries([...attrs.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]])), children: [] };
      stack.at(-1).children.push(node);
      stack.push(node);
    }
  }
  return root.children[0];
}
const sample = readFileSync("src/assets/exemplu-efactura.xml", "utf8");
const good = sample.replaceAll("2900.00", "2904.00").replace("10000001", "RO14399840");
const codes = (xml) => checkInvoice(tree(xml)).findings.map((f) => f.code);

test("verificator: factura corectă nu are observații, exemplul are exact două greșeli", () => {
  assert.deepEqual(codes(good), []);
  assert.deepEqual(codes(sample), ["BR-CO-09", "BR-CO-15"]);
  assert.ok(checkInvoice(tree("<a>x</a>")).problem);
});

test("verificator: fiecare regulă prinde greșeala ei", () => {
  const cases = [
    ["BR-02", good.replace("DEMO-118", "")],
    ["BR-03", good.replace("2026-12-29", "")],
    ["BR-16", good.replace(/<cac:InvoiceLine>[\s\S]*<\/cac:InvoiceLine>/, "")],
    ["BR-CO-10", good.replace(">400.00<", ">410.00<")],
    ["BR-CO-13", good.replace('<cbc:TaxExclusiveAmount currencyID="RON">2400.00', '<cbc:TaxExclusiveAmount currencyID="RON">2300.00')],
    ["BR-CO-14", good.replace('504.00</cbc:TaxAmount><cac:TaxSubtotal>', '505.00</cbc:TaxAmount><cac:TaxSubtotal>')],
    ["BR-CO-16", good.replace('<cbc:PayableAmount currencyID="RON">2904.00', '<cbc:PayableAmount currencyID="RON">2900.00')],
    ["BR-CO-17", good.replaceAll("504.00", "480.00")],
    ["BR-S-08", good.replace('<cbc:TaxableAmount currencyID="RON">2400.00', '<cbc:TaxableAmount currencyID="RON">2000.00')],
    ["BR-CO-11", good.replace("<cac:TaxTotal>", '<cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:Amount currencyID="RON">100.00</cbc:Amount></cac:AllowanceCharge><cac:TaxTotal>')],
    ["Art. 291, Codul fiscal", good.replaceAll("<cbc:Percent>21", "<cbc:Percent>19")],
    ["Preț × cantitate", good.replace(">100.00</cbc:PriceAmount>", ">90.00</cbc:PriceAmount>")],
    ["Cifra de control", good.replace("RO14399840", "RO14399841")],
    ["Art. 297 alin. (2), Codul fiscal", good.replace("Factură fictivă", "TVA la încasare")]
  ];
  for (const [code, xml] of cases) assert.ok(codes(xml).includes(code), `${code}: ${codes(xml)}`);
});

test("verificator: reducerea, avansul și nota de credit corecte sunt acceptate", () => {
  const paid = good.replace('<cbc:PayableAmount currencyID="RON">2904.00', '<cbc:PrepaidAmount currencyID="RON">904.00</cbc:PrepaidAmount><cbc:PayableAmount currencyID="RON">2000.00');
  assert.deepEqual(codes(paid), []);
  const credit = good.replaceAll("InvoiceLine", "CreditNoteLine").replaceAll("InvoicedQuantity", "CreditedQuantity").replace("<Invoice", "<CreditNote").replace("</Invoice>", "</CreditNote>");
  assert.deepEqual(codes(credit), []);
  /* Storno: toate sumele cu minus. */
  const minus = good.replace(/>(\d+\.\d\d)</g, ">-$1<").replace(/-(\d+\.\d\d)(<\/cbc:PriceAmount>)/g, "$1$2").replace(/(unitCode="H87">)/g, "$1-");
  assert.deepEqual(codes(minus), []);
});

test("verificator: din arhiva SPV alege factura, nu semnătura", async () => {
  const entry = (name, body, offset) => {
    const data = deflateRawSync(body);
    const n = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt16LE(n.length, 28);
    central.writeUInt32LE(offset, 42);
    return [Buffer.concat([local, n, data]), Buffer.concat([central, n])];
  };
  const a = entry("semnatura_1.xml", "<Signature/>", 0);
  const b = entry("1.xml", good, a[0].length);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(2, 10);
  end.writeUInt32LE(a[0].length + b[0].length, 16);
  const zip = Buffer.concat([a[0], b[0], a[1], b[1], end]);
  assert.equal(new TextDecoder().decode(await xmlFromZip(new Uint8Array(zip))), good);
});

test("calculator: exemplele din ghiduri", () => {
  const base = { rate: 21, gross: false, use: "firma", cash: false, paid: 0 };
  assert.deepEqual(deductible({ ...base, amount: 400, use: "masina" }), { net: 40000, vat: 8400, total: 48400, now: 4200, later: 0, lost: 4200 });
  assert.deepEqual(deductible({ ...base, amount: 1210, gross: true, cash: true, paid: 605 }), { net: 100000, vat: 21000, total: 121000, now: 10500, later: 10500, lost: 0 });
  assert.equal(deductible({ ...base, amount: 100, use: "alcool" }).now, 0);
  assert.equal(deductible({ ...base, amount: 100, cash: true, paid: 9999 }).now, 2100);
});
