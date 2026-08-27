import { create } from 'zustand'
import { extractObservation, extractSoilReport, hasGeminiKey } from './lib/gemini'
import { translateAdvice } from './lib/telugu'
import { fileToBase64, fileToResizedBase64 } from './lib/image'
import { loadProducts, type ProductSource } from './lib/products'
import { rankProducts } from './lib/engine'
import {
  assessPestRisk,
  computeWeatherSignals,
  fetchWeatherWindow,
  fetchWinterWindow,
  sprayWindowAlerts,
} from './lib/weather'
import { DEMO_FARM } from './lib/farm'
import { isDbConfigured, saveRecord } from './lib/persist'
import type {
  AlertItem,
  ExtractedObservation,
  Lang,
  ProductRecord,
  RiskRow,
  ScoredProduct,
  SoilFacts,
  TimelineEvent,
  TranslatedAdvice,
  WeatherSignals,
  WeatherWindow,
} from './lib/types'

export interface AnalyzeRequest {
  text?: string
  file?: File | null
  chips: { crop?: string; stage?: string; targets: string[] }
}

type View = 'workspace' | 'report'

interface CropFitState {
  // data
  products: ProductRecord[]
  productSource: ProductSource
  weather: WeatherWindow | null
  signals: WeatherSignals | null
  risks: RiskRow[]
  alerts: AlertItem[]
  /** Parsed Soil Health Card values (or manual entry) — lab data beats prose. */
  soilCard: { facts: SoilFacts; source: 'soil report' | 'manual' } | null
  extraction: ExtractedObservation | null
  results: ScoredProduct[]
  adviceTe: TranslatedAdvice | null
  applied: boolean
  feedbackGiven: string | null
  timeline: TimelineEvent[]
  lang: Lang
  view: View
  busy: boolean
  error: string | null

  init: () => Promise<void>
  analyze: (req: AnalyzeRequest) => Promise<void>
  parseSoilReport: (file: File) => Promise<void>
  applySoilCard: (facts: SoilFacts, source: 'soil report' | 'manual') => void
  clearSoilCard: () => void
  applyTop: () => void
  giveFeedback: (level: 'excellent' | 'moderate' | 'none') => void
  toggleLang: () => Promise<void>
  setView: (v: View) => void
}

const uid = () =>
  typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : String(Math.random())

function chipsToHint(chips: AnalyzeRequest['chips']): string | undefined {
  const bits = [
    chips.crop ? `crop: ${chips.crop}` : null,
    chips.stage ? `stage: ${chips.stage}` : null,
    chips.targets.length ? `symptoms: ${chips.targets.join(', ')}` : null,
  ].filter(Boolean)
  return bits.length ? bits.join('; ') : undefined
}

export const useCropFit = create<CropFitState>((set, get) => ({
  products: [],
  productSource: 'fallback',
  weather: null,
  signals: null,
  risks: [],
  alerts: [],
  soilCard: null,
  extraction: null,
  results: [],
  adviceTe: null,
  applied: false,
  feedbackGiven: null,
  timeline: [],
  lang: 'en',
  view: 'workspace',
  busy: false,
  error: null,

  init: async () => {
    const [{ products, source }] = await Promise.all([
      loadProducts(),
      get().weather ? Promise.resolve() : loadWeather(set),
    ])
    set({ products, productSource: source })
    // log alerts once — React StrictMode runs init twice in dev
    const logged = new Set(get().timeline.filter((e) => e.kind === 'alert').map((e) => e.title))
    for (const a of get().alerts) {
      if (logged.has(a.message)) continue
      set((s) => ({
        timeline: [
          ...s.timeline,
          { id: uid(), time: Date.now(), kind: 'alert', title: a.message },
        ],
      }))
    }
  },

  analyze: async (req) => {
    set({ busy: true, error: null })
    try {
      let obs: ExtractedObservation

      if (hasGeminiKey() && ((req.text && req.text.trim()) || req.file)) {
        const photoBase64 = req.file ? await fileToResizedBase64(req.file) : undefined
        obs = await extractObservation({
          text: req.text?.trim() || undefined,
          photoBase64,
          hint: chipsToHint(req.chips),
        })
        // manual chips can add signal the model missed — merge, don't overwrite
        const merged = [...obs.observed_targets]
        for (const t of req.chips.targets) if (!merged.includes(t)) merged.push(t)
        obs = {
          ...obs,
          observed_targets: merged,
          crop: obs.crop ?? req.chips.crop ?? null,
          stage: obs.stage ?? req.chips.stage ?? null,
        }
      } else {
        const hint = req.chips
        if (!hint.targets.length && !hint.crop) {
          throw new Error(
            'Add a VITE_GEMINI_API_KEY to .env for photo/text analysis, or pick symptoms below.',
          )
        }
        obs = {
          crop: hint.crop ?? null,
          stage: hint.stage ?? null,
          observed_targets: hint.targets,
          soil_facts: {},
          summary: 'Manual symptom selection — no AI extraction used.',
        }
      }

      // Lab data beats prose — Soil Health Card values override text extraction,
      // and only defined values (never explicit nulls) may overwrite.
      const card = get().soilCard
      const cardVals = Object.fromEntries(
        Object.entries(card?.facts ?? {}).filter(([, v]) => v != null),
      )
      if (Object.keys(cardVals).length > 0) {
        obs = { ...obs, soil_facts: { ...obs.soil_facts, ...cardVals } }
      }

      const results = rankProducts(obs, get().products, get().signals ?? undefined)
      const top = results[0]
      set({
        extraction: obs,
        results,
        busy: false,
        applied: false,
        feedbackGiven: null,
        adviceTe: null,
      })

      void saveRecord('observations', {
        id: uid(),
        crop_id: DEMO_FARM.crops[0] && isDbConfigured() ? cropUuid() : null,
        kind: req.file ? 'photo' : req.text ? 'text' : 'manual',
        raw_text: req.text?.trim() ?? null,
        extracted: obs,
      }).catch(() => {})

      if (top) {
        set((s) => ({
          timeline: [
            ...s.timeline,
            {
              id: uid(),
              time: Date.now(),
              kind: 'observation',
              title: 'Field observation analyzed',
              detail: obs.summary,
            },
            {
              id: uid(),
              time: Date.now(),
              kind: 'recommendation',
              title: `Recommended ${top.product.name}`,
              detail: `${top.confidence}% confidence · ${top.reasons.length} checkable reasons`,
            },
          ],
        }))
        void saveRecord('recommendations', {
          id: uid(),
          crop_id: isDbConfigured() ? cropUuid() : null,
          observation_id: null,
          product_id: top.product.id,
          confidence: top.confidence,
          reasons: top.reasons.map((r) => r.text),
          alternatives: results.slice(1, 3).map((r) => r.product.id),
          status: 'proposed',
        }).catch(() => {})
      }
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : String(e) })
    }
  },

  parseSoilReport: async (file) => {
    set({ busy: true, error: null })
    try {
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
      const dataBase64 = isPdf ? await fileToBase64(file) : await fileToResizedBase64(file)
      const facts = await extractSoilReport({
        dataBase64,
        mimeType: isPdf ? 'application/pdf' : 'image/jpeg',
      })
      if (facts.ph == null && facts.organic_matter_pct == null) {
        throw new Error('No pH or organic matter found on that card — enter the values manually instead.')
      }
      get().applySoilCard(facts, 'soil report')
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : String(e) })
      return
    }
    set({ busy: false })
  },

  applySoilCard: (facts, source) => {
    set({ soilCard: { facts, source }, error: null })
    const bits = [
      facts.ph != null ? `pH ${facts.ph}` : null,
      facts.organic_matter_pct != null ? `${facts.organic_matter_pct}% OM` : null,
    ].filter(Boolean)
    if (!bits.length) return
    set((s) => ({
      timeline: [
        ...s.timeline,
        {
          id: uid(),
          time: Date.now(),
          kind: 'observation',
          title:
            source === 'soil report' ? 'Soil health card parsed' : 'Soil values entered manually',
          detail: bits.join(' · '),
        },
      ],
    }))
    if (source === 'soil report') {
      void saveRecord('observations', {
        id: uid(),
        crop_id: isDbConfigured() ? cropUuid() : null,
        kind: 'soil_report',
        raw_text: null,
        extracted: facts,
      }).catch(() => {})
    }
  },

  clearSoilCard: () => set({ soilCard: null }),

  applyTop: () => {
    const top = get().results[0]
    if (!top || get().applied) return
    set({ applied: true })
    set((s) => ({
      timeline: [
        ...s.timeline,
        {
          id: uid(),
          time: Date.now(),
          kind: 'application',
          title: `${top.product.name} marked as applied`,
          detail: top.product.dosage ?? undefined,
        },
      ],
    }))
    void saveRecord('recommendations', {
      id: uid(),
      crop_id: isDbConfigured() ? cropUuid() : null,
      product_id: top.product.id,
      confidence: top.confidence,
      reasons: [],
      alternatives: [],
      status: 'applied',
    }).catch(() => {})
  },

  giveFeedback: (level) => {
    if (!get().applied || get().feedbackGiven) return
    set({ feedbackGiven: level })
    set((s) => ({
      timeline: [
        ...s.timeline,
        {
          id: uid(),
          time: Date.now(),
          kind: 'feedback',
          title: `Farmer feedback: ${level}`,
          detail: 'Future recommendations weigh this outcome',
        },
      ],
    }))
    void saveRecord('feedback', {
      id: uid(),
      recommendation_id: null,
      result: level,
      notes: null,
    }).catch(() => {})
  },

  toggleLang: async () => {
    const next: Lang = get().lang === 'en' ? 'te' : 'en'
    set({ lang: next })

    const ex = get().extraction
    const top = get().results[0]
    if (next === 'te' && !get().adviceTe && ex && top && hasGeminiKey()) {
      try {
        const te = await translateAdvice(
          {
            summary: ex.summary,
            reasons: top.reasons.map((r) => r.text),
            tradeoffs: top.tradeoffs,
          },
          'te',
        )
        set({ adviceTe: te })
      } catch (e) {
        console.warn('[cropfit] Telugu translation failed', e)
      }
    }
  },

  setView: (v) => set({ view: v }),
}))

async function loadWeather(set: (partial: Partial<CropFitState>) => void): Promise<void> {
  try {
    // Archive fetch fails soft — a missing winter row just hides that panel line.
    const [w, winter] = await Promise.all([
      fetchWeatherWindow(DEMO_FARM.lat, DEMO_FARM.lon),
      fetchWinterWindow(DEMO_FARM.lat, DEMO_FARM.lon).catch(() => null),
    ])
    const signals = computeWeatherSignals(w, DEMO_FARM.crops[0]?.sowingDate)
    set({
      weather: w,
      signals,
      risks: assessPestRisk(signals, winter),
      alerts: sprayWindowAlerts(w),
    })
  } catch (e) {
    console.warn('[cropfit] Weather unavailable — panels degrade gracefully', e)
    set({ weather: null, risks: [], alerts: [] })
  }
}

/** Matches supabase/seed_farm.sql — only meaningful once the DB exists. */
function cropUuid(): string {
  return 'b0000000-0000-4000-8000-000000000001'
}
