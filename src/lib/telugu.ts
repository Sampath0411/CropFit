// LLM #2 — translation only. It renders the ENGINE's words in Telugu; it never
// changes what was recommended or why.

import type { TranslatedAdvice } from './types'

const KEY = import.meta.env.VITE_GEMINI_API_KEY as string | undefined
const MODEL = (import.meta.env.VITE_GEMINI_MODEL as string | undefined) ?? 'gemini-2.5-flash'

const LANG_NAME = { en: 'English', te: 'Telugu (తెలుగు)' } as const

export async function translateAdvice(
  payload: TranslatedAdvice,
  lang: keyof typeof LANG_NAME,
): Promise<TranslatedAdvice> {
  if (lang === 'en') return payload
  if (!KEY) throw new Error('GEMINI_KEY_MISSING')

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text:
                  `Translate this agricultural advisory into natural ${LANG_NAME[lang]} a farmer would trust. ` +
                  'Keep product names, numbers and units exactly as they are. Reply with ONLY JSON: ' +
                  '{"summary": string, "reasons": string[], "tradeoffs": string[]} — same lengths, same order.\n\n' +
                  JSON.stringify(payload),
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    },
  )
  if (!res.ok) throw new Error(`Gemini ${res.status}`)

  const data = await res.json()
  const raw: string =
    data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? ''
  const out = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')) as TranslatedAdvice
  if (!Array.isArray(out.reasons)) throw new Error('Malformed translation')
  return out
}
