# Orixas

Site static generat din `src/`, plus un Cloudflare Worker cu D1 pentru rezervări.

- `src/pages/`: paginile. Antetul și subsolul comun sunt în `scripts/build-public.mjs`.
- `src/assets/js/demo-data.js`: facturile fictive și regulile fiscale din demo.
- `src/site.config.json`: emailul și datele firmei, afișate în subsol și în paginile legale.
- `worker/index.js`: API-ul pentru rezervări și administrare.

## Comenzi

```bash
npm ci
npm run dev
npm test
```

## Publicare

Site-ul rulează pe Cloudflare la https://www.orixas.app, iar emailurile pleacă prin Resend de la `rezervari@updates.orixas.app`.

`npm run deploy` publică o versiune nouă (cere autentificare cu `npx wrangler login`).

Secrete, puse cu `npx wrangler secret put NUME`:

- `RESEND_API_KEY`: cheie doar pentru trimitere
- `ADMIN_TOKEN`: parola pentru `/admin`

## Când se înregistrează firma

În `src/site.config.json` completează `company` și pune `companyRegistered` pe `true`. Textele despre proiectul pre-revenue din `pret.html`, `despre.html` și `termeni.html` se schimbă manual.

## Ghiduri și unelte gratuite

- `src/pages/ghid/*.html`: ghidurile. În prima linie, `updated` este data verificării, `order` ordinea în liste, iar `tool` unealta recomandată la final (`verificare` sau `calculator`).
- `/verificare-efactura`: `efactura.js` (regulile), `fisier.js` (XML și ZIP), `verificare.js` (pagina). Fișierul rămâne în browser.
- `/calculator-tva`: `tva.js` (calculul) și `calculator.js` (pagina).
- Limitele pe zi sunt constanta `MAX` din `verificare.js` (3) și `calculator.js` (5). Se țin în `localStorage`, deci sunt orientative: cine șterge datele site-ului pornește din nou.
- După publicarea unor pagini noi: `POST /api/admin/indexnow`, cu antetul `Authorization: Bearer <ADMIN_TOKEN>`, trimite adresele din sitemap la Bing și la celelalte motoare IndexNow. Google nu participă: acolo harta se trimite din Search Console.

## Planuri și onboarding

- `src/assets/js/pricing.js`: planurile, prețurile și alegerea planului. Textele din pagini se schimbă manual; testele verifică dacă prețurile coincid.
- `/incepe`: `raspunsuri.js` (întrebările și modulele votate) și `incepe.js` (pagina). Răspunsurile ajung la server doar ca totaluri zilnice, prin `/api/count`, și se văd în `/admin`.

## Oferta și ambasadorii

- Rezervările nu au limită. Cine rezervă înainte de lansare are prima lună gratuită, iar primii 20 de clienți care plătesc au 20% reducere permanentă (`FOUNDER` din `pricing.js`).
- Un ambasador se adaugă din `/admin`, secțiunea „Ambasadori”. Linkul lui este `/r/cod`: numără deschiderea și duce la `/incepe?de=cod`. `site.js` păstrează codul în adresă, fără cookie, iar formularul îl completează în „Cod de recomandare”.
