import { useCropFit } from '../store'
import { label } from '../lib/vocab'

/** Transparency panel — show exactly what the AI understood before advice. */
export function ExtractionCard() {
  const extraction = useCropFit((s) => s.extraction)
  const adviceTe = useCropFit((s) => s.adviceTe)
  const lang = useCropFit((s) => s.lang)
  if (!extraction) return null

  const summary =
    lang === 'te' && adviceTe ? adviceTe.summary : extraction.summary

  const facts: Array<[string, string]> = [
    ['Crop', extraction.crop ? label(extraction.crop) : '—'],
    ['Stage', extraction.stage ? label(extraction.stage) : '—'],
    ['Signals', extraction.observed_targets.length ? extraction.observed_targets.map(label).join(' · ') : 'none detected'],
    [
      'Soil',
      [
        extraction.soil_facts.ph != null ? `pH ${extraction.soil_facts.ph}` : null,
        extraction.soil_facts.organic_matter_pct != null
          ? `${extraction.soil_facts.organic_matter_pct}% OM`
          : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'no data',
    ],
  ]

  return (
    <section className="border-2 border-ink bg-white shadow-[4px_4px_0_0_#111]">
      <header className="bg-ink px-4 py-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-paper">
          02 · What the AI understood
        </span>
      </header>
      <div className="p-4">
        <p className="text-sm italic">“{summary}”</p>
        <dl className="mt-3 grid grid-cols-[80px_1fr] gap-x-3 gap-y-1.5 text-sm">
          {facts.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-[11px] font-bold uppercase tracking-widest text-ink/50">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <details className="mt-3">
          <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-widest text-ink/40 hover:text-ink">
            Raw JSON ▾
          </summary>
          <pre className="mt-2 overflow-x-auto border-2 border-dashed border-ink/30 bg-paper p-2 text-[11px] leading-snug">
            {JSON.stringify(extraction, null, 2)}
          </pre>
        </details>
      </div>
    </section>
  )
}
