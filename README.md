# CropFit AI

**Explainable biological product recommendations for smallholder farms.**
LLMs extract facts and write prose. A deterministic rule engine picks the products.

> Hackathon MVP. Scoped for demo: one seeded farmer, anon-key Supabase, no auth/RLS.

---

## Why

Generic "AI for agriculture" tools ask an LLM to pick products. The farmer gets a hallucinated bottle. CropFit splits the work:

| Step | Who | Why |
| --- | --- | --- |
| Read farmer input (text / photo / Soil Health Card PDF) | **LLM (Gemini Flash)** | Perception, OCR, translation. |
| Score every product in the biological DB | **Deterministic engine** | Auditable, reproducible, no hallucinations. |
| Translate advice into Telugu | **LLM (Gemini Flash)** | Prose only — never touches the ranking. |
| Surface weather-driven pest risk + spray windows | **Open-Meteo + rule set** | Same data, same output, every time. |

Every reason string in a recommendation traces back to a concrete fact — crop match, symptom match, soil threshold, GDD window.

---

## Features

- 🌱 **Rule-engine ranking** of 21 biological products (biofungicide, bioinsecticide, biofertilizer, biostimulant, soil conditioner, nematicide, biocontrol)
- 🐛 **4 weather-driven pest risk rules** — fungal (humidity), mites (heat), bollworm (GDD), mild-winter carryover
- ⛅ **Open-Meteo window fetch** — current + forecast + last winter archive, no API key
- 📷 **Multimodal input** — text, photo (auto-resized to base64), Soil Health Card PDF (OC% → OM% converted)
- 🌐 **Bilingual** — English ↔ Telugu (`src/lib/telugu.ts`)
- 📊 **Farm report** — combine observations, weather, scoring, and advice into one exportable view
- 🧪 **Smoke harness** — `node scripts/smoke.cjs` runs the engine + pest rules against fixture data

## Screenshots

| Workspace | After analysis | Soil card extracted | Report |
| --- | --- | --- | --- |
| ![workspace](screenshots/workspace.png) | ![workspace-analyzed](screenshots/workspace-analyzed.png) | ![workspace-soilcard](screenshots/workspace-soilcard.png) | ![report](screenshots/report.png) |

---

## Quick start

```bash
npm install
cp .env.example .env       # then fill in the three values below
```

`.env` keys (all free-tier):

```
VITE_SUPABASE_URL=...           # free project at supabase.com
VITE_SUPABASE_ANON_KEY=...
VITE_GEMINI_API_KEY=...         # free key at aistudio.google.com
```

Supabase setup — run in SQL editor, in order:

1. `supabase/schema.sql`
2. `supabase/seed_products.sql`   *(21 biological products)*
3. `supabase/seed_farm.sql`       *(demo farm with sowing date)*

```bash
npm run dev      # http://localhost:5173
npm run build    # tsc + vite build
```

If Supabase is unreachable, the product loader transparently falls back to the bundled `src/lib/products-fallback.ts` so the demo never breaks.

---

## Project layout

```
cropfit/
├─ supabase/
│  ├─ schema.sql            tables: products, farms, crops, observations, …
│  ├─ seed_products.sql     21 biological products + conditions jsonb
│  └─ seed_farm.sql         demo farm
├─ src/
│  ├─ App.tsx               main shell — workspace + report views, EN/TE toggle
│  ├─ store.ts              Zustand store — orchestrates the analyze pipeline
│  ├─ lib/
│  │  ├─ engine.ts          ★ deterministic product ranking (the auditable core)
│  │  ├─ products.ts        Supabase loader with fallback
│  │  ├─ products-fallback.ts  bundled 21-product copy
│  │  ├─ weather.ts         Open-Meteo fetch + 4 pest rules + spray windows
│  │  ├─ gemini.ts          LLM extraction (text, photo, Soil Health Card)
│  │  ├─ telugu.ts          EN → TE translation
│  │  ├─ image.ts           file → base64, auto-resize
│  │  ├─ persist.ts         save observations to Supabase
│  │  ├─ farm.ts            demo farm constants
│  │  ├─ types.ts           shared types
│  │  └─ vocab.ts           label helpers (EN/TE)
│  └─ components/           ObservationPanel, ExtractionCard, RecommendationCard,
│                           PestRiskPanel, AlertsStrip, TimelinePanel, FarmReport, SevTile
├─ scripts/
│  ├─ smoke.cjs             engine + pest-rule regression
│  ├─ engine.smoke.cjs      engine-only
│  ├─ weather.smoke.cjs     weather + pest rules
│  └─ fallback.smoke.cjs    fallback-product path
├─ screenshots/             workspace, analyzed, soilcard, report
├─ .env.example
├─ index.html
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

---

## The rule engine contract

Products carry a `conditions` jsonb blob (see the header comment in `supabase/seed_products.sql`):

- `crops[]` — exact match → broad match
- `stages[]` — sowing / vegetative / flowering / fruiting / …
- `targets[]` — pest / disease / nutrient symptom keywords
- `conditions` — soil pH, OC%, temperature, humidity, rainfall thresholds
- `gddWindow` — optional bollworm growing-degree-day window

`rankProducts(observation, products, weather?)` returns `ScoredProduct[]` where every entry has:

- numeric `score`
- `reasons[]` — each a `(kind, weight, fact)` triple
- `tradeoffs[]` — failed conditions the farmer should know about

The LLM never sees the score or the ranking. It only gets the structured `reasons` and writes a sentence per reason. You can read the output and trace every recommendation back to a fact.

## Pest risk rules

| Rule | Trigger | Source |
| --- | --- | --- |
| Fungal pressure | high humidity × recent rainfall | `weather.ts` |
| Mite pressure | sustained high temps (Tmax > threshold) | `weather.ts` |
| Bollworm hatch window | GDD accumulation since sowing crosses `BOLLWORM_GDD_THRESHOLD` (Tbase 11 °C) | `weather.ts` |
| Mild-winter carryover | last Nov–Feb mean Tmin > `WINTER_MILD_HIGH_C` (16 °C) → high, > 12 °C → medium | `weather.ts` (Open-Meteo archive) |

Spray-window alerts piggyback on the same window fetch.

## Smoke tests

```bash
node scripts/smoke.cjs            # full pipeline
node scripts/engine.smoke.cjs     # engine only
node scripts/weather.smoke.cjs    # weather + pest rules
node scripts/fallback.smoke.cjs   # fallback-product path
```

---

## Tech stack

- **Vite 8** + **React 19** + **TypeScript 7**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Zustand 5** for state
- **Supabase** (`@supabase/supabase-js 2.x`) — products, farms, observations
- **Open-Meteo** — current, forecast, historical (no API key)
- **Gemini 2.0 Flash** — extraction, OCR, translation (free tier)

## Design notes

- **LLM is a perception + prose layer, not a decision layer.** If the LLM goes down, the engine still ranks correctly against a manually-entered observation.
- **Bundled fallback products.** A missing Supabase must never break the demo.
- **Single-source weather.** One Open-Meteo window fetch feeds the engine, the pest panel, and the spray-window alerts — no duplicated API calls.
- **Agro constants are illustrative.** `BOLLWORM_TBASE_C`, `BOLLWORM_GDD_THRESHOLD`, `WINTER_MILD_*_C` are documented in `src/lib/weather.ts` and easy to swap once real regional values are sourced.

## Limitations (by design, for the demo)

- Single seeded farmer, anon key only — no auth, no RLS
- 21 products across 7 categories — the engine scales; the catalog doesn't yet
- GDD base temps are placeholders; need regional agronomy validation
- Telugu translation is a single-pass LLM call — no glossary lock

## License

MIT.
