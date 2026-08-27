// Extraction step — Gemini turns free text / photos into strict JSON on our
// controlled vocabulary. The LLM never picks products; it only reads the field.

import { CROPS, STAGES, TARGETS, isCrop, isStage, isTarget } from './vocab'
import type { ExtractedObservation, SoilFacts } from './types'

const KEY = import.meta.env.VITE_GEMINI_API_KEY as string | undefined
const MODEL = (import.meta.env.VITE_GEMINI_MODEL as string | undefined) ?? 'gemini-2.5-flash'

export const hasGeminiKey = () => Boolean(KEY)

function buildPrompt(withPhoto: boolean): string {
  return [
    "You are CropFit's field scout. Read the farmer's report (English or Telugu)" +
      (withPhoto ? ' together with the attached field photo' : '') +
      ' and reply with ONLY a JSON object:',
    '{"crop": string|null, "stage": string|null, "observed_targets": string[], ' +
      '"soil_facts": {"ph": number|null, "organic_matter_pct": number|null}, "summary": string}',
    '',
    'Rules:',
    `- "crop" MUST be exactly one of: ${CROPS.join(', ')} — or null. Common aliases: paddy=rice, bhindi=okra, chana=chickpea.`,
    `- "stage" MUST be one of: ${STAGES.join(', ')} — or null.`,
    `- "observed_targets": only values from this list: ${TARGETS.join(', ')}.`,
    '  Map described symptoms to their most likely cause(s); return [] when unclear.',
    '- "soil_facts": only numbers explicitly stated in text/reports; otherwise null.',
    '- "summary": one short sentence restating the situation, in the same language as the farmer wrote.',
    '- Never invent values. Never add extra fields.',
  ].join('\n')
}

interface GeminiPart {
  text?: string
  inline_data?: { mime_type: string; data: string }
}

export async function extractObservation(input: {
  text?: string
  photoBase64?: string
  mimeType?: string
  hint?: string
}): Promise<ExtractedObservation> {
  if (!KEY) throw new Error('GEMINI_KEY_MISSING')

  const parts: GeminiPart[] = [{ text: buildPrompt(Boolean(input.photoBase64)) }]
  if (input.text) parts.push({ text: `Farmer report: ${input.text}` })
  if (input.hint) parts.push({ text: `Farmer also selected: ${input.hint}` })
  if (input.photoBase64) {
    parts.push({ inline_data: { mime_type: input.mimeType ?? 'image/jpeg', data: input.photoBase64 } })
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
      }),
    },
  )
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Gemini ${res.status} — ${body.slice(0, 180)}`)
  }

  const data = await res.json()
  const raw: string =
    data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? ''
  return sanitize(parseJson(raw))
}

function stripFences(s: string): string {
  return s.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(stripFences(raw))
  } catch {
    throw new Error('Gemini returned malformed JSON — try rephrasing the report.')
  }
}

/** Guardrail: anything outside our vocabulary gets dropped, never guessed around. */
function sanitize(x: unknown): ExtractedObservation {
  const o = (x ?? {}) as Record<string, unknown>
  const crop = typeof o.crop === 'string' && isCrop(o.crop) ? o.crop : null
  const stage = typeof o.stage === 'string' && isStage(o.stage) ? o.stage : null
  const observed_targets = Array.isArray(o.observed_targets)
    ? [...new Set(o.observed_targets.filter((t): t is string => typeof t === 'string' && isTarget(t)))]
    : []
  const sf = (o.soil_facts ?? {}) as Record<string, unknown>
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  return {
    crop,
    stage,
    observed_targets,
    soil_facts: { ph: num(sf.ph), organic_matter_pct: num(sf.organic_matter_pct) },
    summary: typeof o.summary === 'string' ? o.summary : 'Field report analyzed.',
  }
}

// --- Soil Health Card reading -------------------------------------------------
// Gemini reads PDFs and photos natively — no OCR pipeline needed. Indian cards
// print Organic Carbon %, so the prompt does the OC→OM conversion explicitly.

export async function extractSoilReport(input: {
  dataBase64: string
  mimeType: string
}): Promise<SoilFacts> {
  if (!KEY) throw new Error('GEMINI_KEY_MISSING')

  const prompt = [
    'You are CropFit\'s soil-lab reader. Read this Soil Health Card / soil test',
    'report (photo or PDF, English or Telugu) and reply with ONLY a JSON object:',
    '{"ph": number|null, "organic_matter_pct": number|null}',
    '',
    'Rules:',
    '- "ph": the soil pH exactly as printed.',
    '- "organic_matter_pct": Organic Matter in percent. Indian Soil Health Cards',
    '  print Organic Carbon (OC %) instead — if so, multiply by 1.724',
    '  (Van Bemmelen factor) and round to 1 decimal.',
    '- Never invent values; missing → null. No extra fields.',
  ].join('\n')

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { parts: [{ text: prompt }, { inline_data: { mime_type: input.mimeType, data: input.dataBase64 } }] },
        ],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
      }),
    },
  )
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Gemini ${res.status} — ${body.slice(0, 180)}`)
  }

  const data = await res.json()
  const raw: string =
    data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? ''
  return sanitizeSoil(parseJson(raw))
}

/** Guardrail: plausible ranges only — a hallucinated pH 90 must never reach the engine. */
function sanitizeSoil(x: unknown): SoilFacts {
  const o = (x ?? {}) as Record<string, unknown>
  const inRange = (v: unknown, lo: number, hi: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null
  return {
    ph: inRange(o.ph, 0, 14),
    organic_matter_pct: inRange(o.organic_matter_pct, 0, 15),
  }
}
