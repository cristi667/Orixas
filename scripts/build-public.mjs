/*
 * Generează public/ din src/: fiecare pagină din src/pages primește antetul și subsolul comun.
 * Prima linie a unei pagini este un comentariu JSON: <!--{"title": "...", "description": "..."}-->
 * Cât timp companyRegistered este false în src/site.config.json, site-ul spune că proiectul este
 * pre-revenue și că firma nu este înregistrată. Când devine true, toate datele firmei sunt obligatorii.
 */
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const out = path.join(root, "public");
const site = JSON.parse(await readFile(path.join(src, "site.config.json"), "utf8"));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const registered = site.companyRegistered;
const missing = Object.entries(site.company).filter(([, v]) => !v).map(([k]) => k);
if (registered && missing.length) {
  throw new Error(`Datele firmei lipsesc din src/site.config.json: ${missing.join(", ")}`);
}

const c = site.company;
const company = !registered
  ? `<p class="callout">Orixas este un proiect pre-revenue: nu are încă venituri, clienți plătitori sau o firmă înregistrată. Până la înregistrarea firmei, de site și de datele tale răspunde inițiatorul proiectului, pe care îl poți contacta la <a href="mailto:${site.email}">${site.email}</a>.</p>`
  : `<p>${esc(c.name)} ${esc(c.form)}, CUI ${esc(c.cui)}, Registrul Comerțului ${esc(c.regCom)}, cu sediul în ${esc(c.address)}. Email: <a href="mailto:${site.email}">${site.email}</a>.</p>`;
const companyLine = !registered ? "<p>Proiect pre-revenue. Firma nu este încă înregistrată.</p>" : `<p>${esc(c.name)} ${esc(c.form)}, CUI ${esc(c.cui)}, ${esc(c.regCom)}, ${esc(c.address)}</p>`;

const logo = `<svg class="logo-mark" viewBox="0 0 48 40" aria-hidden="true"><path d="M30 7C23 2 10 4 6 14c-4 11 4 21 14 20 11-1 17-11 13-20-3-7-11-10-18-7M15 19l7 7L45 3" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const nav = [
  ["demo", "Demo"],
  ["verificare-efactura", "Verifică o factură"],
  ["de-ce-orixas", "De ce Orixas"],
  ["contabili", "Contabili"],
  ["antreprenori", "Antreprenori"],
  ["pret", "Preț"]
];

const ORGANIZATION = { "@type": "Organization", "@id": site.url + "/#orixas", name: "Orixas", alternateName: ["Orixas.app", "Orixas e-Factura"],
  description: "Proiect românesc pentru verificarea facturilor din SPV și e-Factura și a TVA-ului deductibil.",
  url: site.url + "/", logo: site.url + "/assets/img/logo-512.png", email: site.email, areaServed: "RO",
  knowsAbout: ["e-Factura", "SPV", "TVA deductibil", "Codul fiscal"]
};

/** Datele structurate citite de motoarele de căutare. */
function jsonLd(name, meta) {
  const url = site.url + (name === "index" ? "/" : "/" + name);
  let graph;
  if (name === "index") {
    graph = [ORGANIZATION, { "@type": "WebSite", name: "Orixas", alternateName: ["Orixas.app", "orixas.app"], url, inLanguage: "ro", publisher: { "@id": ORGANIZATION["@id"] } }];
  } else if (meta.app) {
    graph = [{
      "@type": "WebApplication", name: meta.app, description: meta.description, url, inLanguage: "ro",
      applicationCategory: "FinanceApplication", operatingSystem: "Web", isAccessibleForFree: true,
      offers: { "@type": "Offer", price: 0, priceCurrency: "RON" }, publisher: ORGANIZATION
    }];
  } else if (meta.updated) {
    const crumb = (position, label, item) => ({ "@type": "ListItem", position, name: label, item });
    graph = [
      {
        "@type": "Article", headline: meta.title, description: meta.description, inLanguage: "ro",
        datePublished: meta.published || meta.updated, dateModified: meta.updated,
        mainEntityOfPage: url, image: site.url + "/assets/img/og.png", author: ORGANIZATION, publisher: ORGANIZATION
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [crumb(1, "Orixas", site.url + "/"), crumb(2, "Ghiduri", site.url + "/ghid"), crumb(3, meta.title, url)]
      }
    ];
  } else return "";
  const data = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c");
  return `<script type="application/ld+json">${data}</script>\n`;
}

const dateLabel = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("ro-RO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const guideList = (guides, current) =>
  `<ul class="guides">${guides
    .filter((g) => g.name !== current)
    .map((g) => `<li><a href="/${g.name}">${esc(g.meta.title)}</a></li>`)
    .join("")}</ul>`;

/* Unealta gratuită recomandată la finalul fiecărui ghid. */
const TOOLS = {
  verificare: ["Verifică-ți factura", "Încarcă fișierul XML și vezi ce nu se potrivește. Gratuit, 3 facturi pe zi. Fișierul rămâne în browserul tău.", "/verificare-efactura", "Verifică o e-Factura"],
  calculator: ["Calculează pe sumele tale", "Scrie suma de pe factură și vezi cât TVA deduci. Gratuit, 5 calcule pe zi.", "/calculator-tva", "Deschide calculatorul"]
};

function guidePage(name, meta, body, guides) {
  const [heading, text, href, label] = TOOLS[meta.tool];
  return `<article class="wrap band text guide">
<p><a href="/ghid">Ghiduri</a></p>
<h1>${esc(meta.title).replace("e-Factura", '<span class="nowrap">e-Factura</span>')}</h1>
<p class="soft">Verificat pe <time datetime="${meta.updated}">${dateLabel(meta.updated)}</time></p>
${body.trim()}
<p class="soft">Ghidul este orientativ și nu ține loc de consultanță fiscală. Pentru situația ta, întreabă contabilul sau un consultant fiscal.</p>
</article>
<section class="band red">
<div class="wrap stack"><h2>${heading}</h2><p class="lead">${text}</p><div class="btns"><a class="btn white" href="${href}">${label}</a><a class="btn ghost" href="/demo">Vezi demo-ul Orixas</a></div></div>
</section>
<section class="band desk">
<div class="wrap stack"><h2>Alte ghiduri</h2>${guideList(guides, name)}</div>
</section>`;
}

const launchForm = `<section class="band desk" id="anunt-lansare">
<div class="wrap split">
<div><h2>Nu vrei să rezervi încă?</h2><p class="lead">Lasă-ne doar emailul. Îți scriem o singură dată, la lansare, apoi îl ștergem.</p></div>
<div>
<form class="launch" data-anunt novalidate>
<div class="field"><label for="anunt-email">Email</label><input id="anunt-email" name="email" type="email" autocomplete="email" inputmode="email" maxlength="120" required aria-describedby="anunt-ajutor anunt-eroare"></div>
<button class="btn" type="submit">Anunță-mă la lansare</button>
<p class="hint" id="anunt-ajutor">Fără CUI și fără reclame. Vezi <a href="/confidentialitate">ce facem cu adresa ta</a>.</p>
<p class="error" id="anunt-eroare" role="alert"></p>
</form>
<p class="lead" data-anunt-trimis tabindex="-1" hidden></p>
</div>
</div>
</section>`;

function layout(name, meta, body) {
  const url = name === "index" ? "/" : "/" + name;
  const links = nav
    .map(([id, label]) => `<a href="/${id}"${id === name ? ' aria-current="page"' : ""}>${label}</a>`)
    .join("");
  const scripts = ["site", ...(meta.scripts || []), ...(body.includes("data-anunt ") ? ["anunt"] : [])]
    .map((s) => `<script type="module" src="/assets/js/${s}.js"></script>`)
    .join("\n");
  const title = name === "index" || meta.title.length > 51 ? meta.title : `${meta.title} | Orixas`;
  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(meta.description)}">
${meta.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${site.url}${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:site_name" content="Orixas">
<meta property="og:type" content="${meta.updated ? "article" : "website"}">
<meta property="og:locale" content="ro_RO">
<meta property="og:url" content="${site.url}${url}">
<meta property="og:image" content="${site.url}/assets/img/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Orixas: un pix roșu pentru facturile tale">
<meta name="twitter:card" content="summary_large_image">`}
<meta name="theme-color" content="${meta.theme === "red" ? "#db0f2c" : "#ffffff"}">
${meta.noindex ? "" : jsonLd(name, meta)}<link rel="icon" href="/assets/img/logo.svg" type="image/svg+xml">
<link rel="icon" href="/assets/img/logo-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/assets/img/logo-512.png">
<link rel="preload" href="/assets/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/site.css">
${(meta.styles || []).map((s) => `<link rel="stylesheet" href="/assets/css/${s}.css">`).join("\n")}
</head>
<body class="page-${name}${meta.theme === "red" ? " on-red" : ""}">
<a class="skip" href="#continut">Sari la conținut</a>
<header class="top">
<div class="wrap top-in">
<a class="logo" href="/" aria-label="Orixas, pagina principală">${logo}<span>Orixas</span></a>
<button class="menu-btn" type="button" aria-expanded="false" aria-controls="meniu">Meniu</button>
<nav id="meniu" class="nav" aria-label="Meniu principal">${links}<a class="btn btn-nav" href="/incepe">Începe</a></nav>
</div>
</header>
<main id="continut">
${body.trim()}
</main>
<footer class="foot">
<div class="wrap foot-in">
<div>
<a class="logo" href="/" aria-label="Orixas, pagina principală">${logo}<span>Orixas</span></a>
<p>Demo-ul este o simulare cu date fictive.</p>
${companyLine}
<p><a href="mailto:${site.email}">${site.email}</a></p>
</div>
<nav aria-label="Produs"><a href="/incepe">Găsește planul potrivit</a><a href="/demo">Demo</a><a href="/de-ce-orixas">De ce Orixas</a><a href="/contabili">Contabili</a><a href="/antreprenori">Antreprenori</a><a href="/pret">Preț și întrebări</a><a href="/verificare-efactura">Verificare e-Factura</a><a href="/calculator-tva">Calculator TVA</a><a href="/ghid">Ghiduri TVA</a><a href="/rezerva">Rezervare gratuită</a><a href="/anunt">Anunț la lansare</a></nav>
<nav aria-label="Companie"><a href="/despre">Despre noi</a><a href="/securitate">Securitate și date</a><a href="/termeni">Termeni</a><a href="/confidentialitate">Confidențialitate</a><a href="/cookies">Cookie-uri</a></nav>
<nav aria-label="Protecția consumatorilor"><a href="https://anpc.ro" rel="noopener">ANPC</a><a href="https://reclamatiisal.anpc.ro" rel="noopener">Soluționarea alternativă a litigiilor</a></nav>
</div>
</footer>
${scripts}
</body>
</html>
`;
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(path.join(src, "assets"), path.join(out, "assets"), { recursive: true });

const urls = [];
const pages = [];
const files = (await readdir(path.join(src, "pages"), { recursive: true })).map((f) => f.replaceAll("\\", "/"));
for (const file of files.filter((f) => f.endsWith(".html")).sort()) {
  const source = await readFile(path.join(src, "pages", file), "utf8");
  const head = source.match(/^<!--(\{.*\})-->\n/);
  if (!head) throw new Error(`${file}: lipsește comentariul JSON de pe prima linie`);
  pages.push({ name: file.slice(0, -5), meta: JSON.parse(head[1]), source: source.slice(head[0].length) });
}
const guides = pages.filter((p) => p.name.startsWith("ghid/")).sort((a, b) => a.meta.order - b.meta.order);

await mkdir(path.join(out, "ghid"));
for (const { name, meta, source } of pages) {
  const body = source
    .replaceAll("{{company}}", company)
    .replaceAll("{{anunt}}", launchForm)
    .replaceAll("{{ghiduri}}", guideList(guides))
    .replaceAll("{{email}}", site.email)
    .replaceAll("{{updated}}", site.legalUpdated);
  const unknown = body.match(/\{\{\w+\}\}/);
  if (unknown) throw new Error(`${name}: marcaj necunoscut ${unknown[0]}`);
  const content = name.startsWith("ghid/") ? guidePage(name, meta, body, guides) : body;
  await writeFile(path.join(out, name + ".html"), layout(name, meta, content));
  if (!meta.noindex) {
    const lastmod = meta.updated ? `<lastmod>${meta.updated}</lastmod>` : "";
    urls.push(`<url><loc>${site.url}${name === "index" ? "/" : "/" + name}</loc>${lastmod}</url>`);
  }
}

await writeFile(
  path.join(out, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`
);
/* Dovada pentru IndexNow (Bing și altele). Cheia este publică prin definiție. */
await writeFile(path.join(out, "indexnow.txt"), site.indexNowKey);
await writeFile(path.join(out, "robots.txt"), `User-agent: *\nDisallow: /admin\nSitemap: ${site.url}/sitemap.xml\n`);
await writeFile(
  path.join(out, "_headers"),
  `/*
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable
`
);
console.log(`public/: ${urls.length} pagini publice`);
