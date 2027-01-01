/* Portofoliul se calculează din aceleași date ca demo-ul. */
import { FIRMS, money } from "./demo-data.js";

const body = document.querySelector("#portofoliu tbody");
for (const firm of FIRMS) {
  const received = firm.invoices.filter((i) => !i.issued);
  const sum = (field) => received.reduce((total, i) => total + i[field], 0);
  const tr = body.insertRow();
  const th = document.createElement("th");
  th.scope = "row";
  th.textContent = firm.name;
  tr.append(th);
  for (const [label, value, className] of [
    ["Facturi:", firm.invoices.length, ""],
    ["Cu observații:", firm.invoices.filter((i) => i.rules.length).length, "red-text"],
    ["TVA pe facturi primite:", money(sum("vat")), ""],
    ["TVA deductibil acum:", money(sum("deductible")), ""]
  ]) {
    const td = tr.insertCell();
    td.className = "right " + className;
    td.dataset.l = label;
    td.textContent = value;
  }
}
