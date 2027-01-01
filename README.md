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

## Înainte de publicare

1. Completează firma în `src/site.config.json`. `npm run deploy` se oprește dacă lipsește.
2. Pune `database_id` real în `wrangler.jsonc` (`npx wrangler d1 create orixas-accounts`).
3. Adaugă secretele cu `npx wrangler secret put NUME`:
   - `RESEND_API_KEY`: cheia Resend
   - `EMAIL_FROM`: de exemplu `Orixas <rezervari@orixas.app>`, pe un domeniu verificat în Resend
   - `ADMIN_TOKEN`: un text lung și aleator, pentru `/admin`
4. `npm run deploy`

Fără Resend, formularul răspunde că rezervările nu sunt deschise încă.
