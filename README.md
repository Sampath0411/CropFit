# CropFit AI

AI farm OS with explainable biological product recommendations. Hackathon MVP —
scoped plan lives in `../cropfit_mvp_scope.md`, full idea doc in
`../cropfit_idea.md`.

## Stack

Vite · React · TS · Tailwind v4 · Supabase · Open-Meteo (no key) · Gemini Flash

## Setup

1. `npm install`
2. Copy `.env.example` → `.env` and fill:
   - `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` — free project at supabase.com
   - `VITE_GEMINI_API_KEY` — free key at aistudio.google.com
3. Supabase SQL editor → run `supabase/schema.sql`, then `supabase/seed_products.sql`
4. `npm run dev`

## Layout

- `supabase/` — schema + 21-product biological DB + demo-farm seed
- `src/lib/weather.ts` — Open-Meteo window fetch, weather signals, 4 pest rules
  (fungal / mites / bollworm GDD / mild-winter carryover via the archive API), spray alerts
- `src/lib/engine.ts` — deterministic product ranking (the auditable core)
- `src/lib/gemini.ts` / `telugu.ts` — LLM extraction (text, photos, Soil Health
  Card PDFs — OC% → OM% conversion included) & translation only
- `scripts/smoke.cjs` — engine + pest-rule regression harness (`node scripts/smoke.cjs`)
- `src/components/` — observation panel, recommendation cards, pest panel, report, timeline

## Rule engine contract

Products carry a `conditions` jsonb blob the deterministic engine matches
against extracted farm context — see the header comment in
`supabase/seed_products.sql`. The LLM extracts facts and writes prose;
it never picks products itself.
