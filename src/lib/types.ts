// Shared types across the extraction → engine → UI pipeline.

export interface ProductRecord {
  id: string
  name: string
  company: string
  category: string
  description: string | null
  crops: string[]
  stages: string[]
  targets: string[]
  /** Matched by src/lib/engine.ts — contract documented in supabase/seed_products.sql */
  conditions: Record<string, string | number>
  dosage: string | null
  application: string | null
  precautions: string | null
}

export interface SoilFacts {
  ph?: number | null
  organic_matter_pct?: number | null
}

export interface WeatherSignals {
  humidity_avg?: number
  tmax_max?: number
  dry_streak_days?: number
  gdd_bollworm?: number | null
}

/** Strict output of the extraction step (LLM or manual chip picker). */
export interface ExtractedObservation {
  crop: string | null
  stage: string | null
  observed_targets: string[]
  soil_facts: SoilFacts
  summary: string
}

export type ReasonKind = 'crop' | 'stage' | 'target' | 'condition' | 'soil'

export interface ScoredReason {
  text: string
  kind: ReasonKind
}

export interface ScoredProduct {
  product: ProductRecord
  score: number
  confidence: number
  reasons: ScoredReason[]
  tradeoffs: string[]
}

// --- Day 3: environment, risk, reporting -----------------------------------

export type Lang = 'en' | 'te'

export interface WeatherWindow {
  date: string[] // past 7 days then next 7 (Open-Meteo ordering)
  tmax: number[]
  tmin: number[]
  precip: number[]
  /** per-day mean RH (%) derived from hourly */
  rhAvg: number[]
  /** per-day max wind speed (km/h) */
  windMax: number[]
}

export interface FarmCrop {
  name: string
  variety?: string
  stage: string
  sowingDate: string // ISO
}

export interface Farm {
  id: string
  name: string
  district: string
  lat: number
  lon: number
  areaAcres: number
  crops: FarmCrop[]
}

export type Severity = 'low' | 'medium' | 'high'

export interface AlertItem {
  id: string
  type: 'spray_window' | 'weather'
  severity: Severity
  message: string
  reasons: string[]
}

export interface RiskRow {
  key: 'fungal' | 'mites' | 'bollworm' | 'winter_carryover'
  label: string
  level: Severity
  reasons: string[]
}

/** Result of reading last winter (Nov–Feb) off the Open-Meteo archive. */
export interface WinterSummary {
  /** Mean daily Tmin across the season (°C). */
  minAvgC: number
  /** e.g. "Nov 2025 – Feb 2026" */
  label: string
}

export interface TimelineEvent {
  id: string
  time: number
  kind: 'observation' | 'recommendation' | 'application' | 'feedback' | 'alert'
  title: string
  detail?: string
}

/** Advice strings in a second language (Telugu) produced by one Gemini call. */
export interface TranslatedAdvice {
  summary: string
  reasons: string[]
  tradeoffs: string[]
}
