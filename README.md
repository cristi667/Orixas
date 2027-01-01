# Orixas

Site static generat din `src/`, plus un Cloudflare Worker cu D1 pentru rezervările Founder.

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
