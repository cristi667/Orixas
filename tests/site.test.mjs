import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";

execFileSync("node", ["scripts/build-public.mjs"]);
const pages = readdirSync("public", { recursive: true })
  .filter((f) => f.endsWith(".html"))
  .map((f) => ({ f, html: readFileSync("public/" + f, "utf8") }));
const indexed = pages.filter((p) => !p.html.includes('content="noindex"'));
const pick = (html, re) => html.match(re)?.[1] ?? "";

test("căutare: titluri și descrieri unice, de lungime potrivită, un singur h1", () => {
  const titles = indexed.map((p) => pick(p.html, /<title>([^<]*)/));
  const descriptions = indexed.map((p) => pick(p.html, /name="description" content="([^"]*)/));
  assert.equal(new Set(titles).size, titles.length);
  assert.equal(new Set(descriptions).size, descriptions.length);
  indexed.forEach((p, i) => {
    assert.ok(titles[i].length <= 62, `${p.f}: titlu de ${titles[i].length}`);
    assert.ok(descriptions[i].length <= 160, `${p.f}: descriere de ${descriptions[i].length}`);
    assert.equal(p.html.match(/<h1/g)?.length, 1, p.f);
  });
});

test("căutare: linkurile interne există și datele structurate sunt JSON valid", () => {
  for (const { f, html } of pages) {
    for (const [, href] of html.matchAll(/href="(\/[^"#?]*)/g)) {
      const file = "public" + (href === "/" ? "/index" : href);
      assert.ok(existsSync(file) || existsSync(file + ".html"), `${f}: ${href}`);
    }
    for (const [, data] of html.matchAll(/ld\+json">(.*?)<\/script>/g)) assert.ok(JSON.parse(data)["@graph"].length, f);
  }
  const sitemap = readFileSync("public/sitemap.xml", "utf8");
  assert.equal(sitemap.match(/<loc>/g).length, indexed.length);
});
