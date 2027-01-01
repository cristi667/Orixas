/* Poza de profil (1080×1080) și coperta de Facebook (1640×624). Folosire: node profil.mjs */
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const font = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url)).toString("base64");
const mark = (style) => `<svg viewBox="2 0 46 37.4" style="fill:none;stroke:#fff;stroke-width:5;stroke-linecap:round;stroke-linejoin:round;${style}"><path d="M30 7C23 2 10 4 6 14c-4 11 4 21 14 20 11-1 17-11 13-20-3-7-11-10-18-7M15 19l7 7L45 3"/></svg>`;
const css = `@font-face{font-family:A;src:url(data:font/woff2;base64,${font("archivo-latin-wdth-normal.woff2")});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:A;src:url(data:font/woff2;base64,${font("archivo-latin-ext-wdth-normal.woff2")});font-weight:100 900;font-stretch:62% 125%;unicode-range:U+0100-02BA}
body{margin:0;height:100vh;background:#db0f2c;color:#fff;display:flex;align-items:center;justify-content:center;gap:70px;font:800 84px/1 A;font-stretch:72%}p{margin:0}small{display:block;font:600 38px/1.3 A;margin-top:22px}`;
mkdirSync(new URL("out/profil/", import.meta.url), { recursive: true });
const browser = await chromium.launch();
for (const [name, width, height, html] of [
  ["poza-profil", 1080, 1080, mark("width:640px")],
  ["coperta-facebook", 1640, 624, `${mark("width:230px")}<p>Un pix roșu<br>pentru facturile tale<small>În pregătire. 20 de locuri Founder pe orixas.app</small></p>`],
]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><body>${html}</body>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: new URL(`out/profil/${name}.png`, import.meta.url).pathname });
}
await browser.close();
