/* Postări cu imagini de glisat, 1080×1350. Folosire: node postari.mjs */
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const font = (f) => `data:font/woff2;base64,${readFileSync(new URL(`../public/${f}`, import.meta.url)).toString("base64")}`;

const pen = (w = 116) => `<svg class="pen" viewBox="0 0 100 100" preserveAspectRatio="none" style="width:${w}%"><path d="M2 66C30 50 60 44 98 28"/></svg>`;
const ring = `<svg class="ring" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M62 6C30 0 3 22 3 52c0 30 26 44 52 43 26-1 43-18 42-46C96 20 74 6 40 10"/></svg>`;
const strike = (t) => `<span class="mk">${t}${pen()}</span>`;
const circle = (t) => `<span class="mk">${t}${ring}</span>`;
const row = (a, b, c = "") => `<div class="row ${c}"><span>${a}</span><b>${b}</b></div>`;
const bill = (title, rows, style = "") => `<div class="bill" style="${style}"><h3>${title}</h3><p>Factură fictivă, sume în lei</p>${rows}</div>`;
const logo = `<div class="logo"><svg viewBox="0 0 48 40"><path d="M30 7C23 2 10 4 6 14c-4 11 4 21 14 20 11-1 17-11 13-20-3-7-11-10-18-7M15 19l7 7L45 3"/></svg>Orixas</div>`;
const steps = (l) => `<ol>${l.map(([a, b], i) => `<li><i>${i + 1}</i><div><strong>${a}</strong><span>${b}</span></div></li>`).join("")}</ol>`;
const end = (h, p) => ["ink", `<h1>${h}</h1><p class="lead">${p}</p><div class="foot">${logo}<div class="url">orixas.app/verificare-efactura</div><small>Gratuit, 3 verificări pe zi. Rezultat orientativ.</small></div>`];

const sets = {
  "factura-4-lei": [
    ["red", `<h1 class="xl">Factură respinsă pentru 4 lei</h1>${bill("Atelier Demo SRL", row("Valoare fără TVA", "2.400,00") + row("TVA 21%", "504,00") + row("Total", circle("2.900,00"), "sum"), "left:80px;top:745px;rotate:-3deg")}`],
    ["desk", `<h1>La prima vedere, totul pare în regulă</h1>${bill("Atelier Demo SRL", row("Montaj mobilier", "2.400,00") + row("TVA 21%", "504,00") + row("Total", "2.900,00", "sum"), "left:80px;top:560px")}`],
    ["red", `<h1>Acum adună</h1><div class="math"><div>2.400</div><div>+ 504</div><hr><div class="old">${strike("2.900")}</div><div class="new">2.904</div></div>`],
    ["copy", `<h1>De aici vine eroarea BR-CO-15</h1><p class="lead">Totalul cu TVA trebuie să fie exact totalul fără TVA plus TVA.</p><p class="lead">Cineva a rotunjit totalul sau l-a scris de mână. Diferența de 4 lei ajunge pentru respingere.</p>${bill("Ce verifică sistemul", row("Fără TVA + TVA", "2.904,00") + row("Total pe factură", circle("2.900,00")), "left:80px;top:840px")}`],
    ["desk", `<h1>Cum o repari</h1>${steps([["Caută codul erorii", "Îl găsești în mesajul primit în SPV."], ["Corectează în programul de facturare", "Nu direct în fișierul XML, ca evidența ta să rămână la fel."], ["Trimite factura din nou", "Ai 5 zile lucrătoare de la emitere. Respingerea nu prelungește termenul."]])}`],
    end("Vezi greșeala înainte să trimiți factura", "Încarci fișierul XML și afli ce nu se potrivește."),
  ],
  "tva-19": [
    ["red", `<h1 class="xl">Ai primit o factură cu TVA 19%?</h1><p class="lead">Nu o înregistra încă.</p>${bill("Furnizor Demo SRL", row("Servicii", "1.000,00") + row(circle("TVA 19%"), "190,00") + row("Total", "1.190,00", "sum"), "left:80px;top:755px;rotate:-3deg")}`],
    ["desk", `<h1>Uită-te la data livrării, nu la data facturii</h1>${bill("Furnizor Demo SRL", row("Data facturii", strike("5 august 2025")) + row("Data livrării", circle("28 iulie 2025")) + row("TVA 19%", "corect", "sum"), "left:80px;top:640px")}`],
    ["split", `<div class="half a"><p>Livrare până la 31 iulie 2025</p><b>19%</b></div><div class="half b"><p>Livrare de la 1 august 2025</p><b>21%</b><small>Cota standard. Există și cota redusă de 11%.</small></div>`],
    ["red", `<h1>Serviciu din noiembrie 2026? 19% e greșit</h1><div class="math small"><p>TVA la 1.000 de lei</p><div class="old">${strike("190")}</div><div class="new">210</div></div>`],
    ["copy", `<h1>Ce faci cu ea</h1>${steps([["Verifică data livrării", "Pe factură, pe aviz sau în contract."], ["Întreabă dacă e un avans", "Avansul din iulie 2025 rămâne cu 19%. Diferența se regularizează la livrare."], ["Cere corectarea facturii", "O face furnizorul. Nu recalcula tu TVA-ul."]])}`],
    end("Nu ești sigur de o factură primită?", "Încarci fișierul XML și vezi ce e de verificat."),
  ],
};

const css = `
@font-face{font-family:Archivo;src:url(${font("archivo-latin-wdth-normal.woff2")});font-weight:100 900;font-stretch:62% 125%;unicode-range:U+0000-00FF,U+2000-206F,U+2212}
@font-face{font-family:Archivo;src:url(${font("archivo-latin-ext-wdth-normal.woff2")});font-weight:100 900;font-stretch:62% 125%;unicode-range:U+0100-02BA,U+1E00-1E9F}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;position:relative;overflow:hidden;font-family:Archivo;color:#15173d;padding:100px 80px}
.red{background:#db0f2c;color:#fff}.copy{background:#ffe3e3}.desk{background:#eceef5}.ink{background:#15173d;color:#fff}
h1,.math,.half b,.logo,h3{font-stretch:72%;font-weight:800;line-height:.98;letter-spacing:-.012em}
h1{font-size:118px;text-wrap:balance}h1.xl{font-size:172px;line-height:.93}
.lead{font-size:52px;line-height:1.3;margin-top:44px;font-weight:500;text-wrap:pretty}
.bill{position:absolute;width:920px;background:#fff;color:#15173d;padding:50px 60px 54px}.bill h3{font-size:68px}.bill p{font-size:36px;color:#50536f;margin:10px 0 28px}
.row{display:flex;justify-content:space-between;align-items:baseline;border-top:2px solid #c9ccdb;padding:28px 0;font-size:50px}.row b{font-weight:750;font-variant-numeric:tabular-nums}.row.sum{border-top:5px solid #15173d;font-weight:750;padding-bottom:0}
.mk{position:relative;display:inline-block}.mk svg{position:absolute;overflow:visible;fill:none;stroke:#db0f2c;stroke-width:12;stroke-linecap:round}.mk path{vector-effect:non-scaling-stroke}
.pen{left:-8%;top:5%;height:90%}.ring{left:-11%;top:-30%;width:122%;height:160%}.ring path{stroke-width:9}
.math{background:#fff;color:#15173d;padding:60px 80px;margin-top:70px;text-align:right;font-size:170px;font-variant-numeric:tabular-nums}.math hr{border:0;border-top:8px solid #15173d;margin:26px 0}.math .old{font-size:130px}.math .new{font-size:270px;color:#db0f2c;margin-top:16px}.math p{font:500 48px Archivo;text-align:left}.math.small .old{font-size:190px;margin-top:20px}.math.small .new{font-size:380px}
ol{list-style:none;padding:0;margin-top:70px;display:grid;gap:56px}li{display:flex;gap:40px}li i{flex:none;width:96px;height:96px;background:#db0f2c;color:#fff;display:grid;place-items:center;font:800 64px Archivo;font-stretch:72%}li strong{display:block;font-size:56px;line-height:1.1;font-weight:750}li span{display:block;font-size:42px;line-height:1.3;margin-top:12px;color:#40435f}
.split{padding:0}.half{height:675px;padding:80px}.half p{font-size:58px;font-weight:650}.half b{display:block;font-size:390px;line-height:1}.a{background:#eceef5}.b{background:#db0f2c;color:#fff}.b small{font-size:38px}
.foot{position:absolute;left:80px;bottom:110px}.logo{display:flex;align-items:center;gap:26px;font-size:130px}.logo svg{width:160px;fill:none;stroke:#ff5a6e;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}.url{font-size:54px;font-weight:700;margin-top:44px}.foot small{display:block;font-size:38px;color:#d4d6ea;margin-top:16px}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
for (const [name, slides] of Object.entries(sets)) {
  mkdirSync(new URL(`out/${name}/`, import.meta.url), { recursive: true });
  for (const [i, [theme, html]] of slides.entries()) {
    await page.setContent(`<!doctype html><html lang="ro"><meta charset="utf-8"><style>${css}</style><body class="${theme}">${html}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: new URL(`out/${name}/${i + 1}.jpg`, import.meta.url).pathname, type: "jpeg", quality: 94 });
  }
}
await browser.close();
