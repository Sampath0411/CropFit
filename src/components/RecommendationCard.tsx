import { useCropFit } from '../store'
import { label } from '../lib/vocab'
import type { ScoredProduct } from '../lib/types'

function ConfidenceBar({ value }: { value: number }) {
  return (
    <div className="w-full">
      <div className="text-right text-3xl leading-none font-bold">
        {value}
        <span className="text-base text-ink/40">%</span>
      </div>
      <div className="mt-1 h-2 w-full border-2 border-ink">
        <div className="h-full bg-acid" style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

function TopPick({ s }: { s: ScoredProduct }) {
  const lang = useCropFit((st) => st.lang)
  const adviceTe = useCropFit((st) => st.adviceTe)
  const applied = useCropFit((st) => st.applied)
  const feedbackGiven = useCropFit((st) => st.feedbackGiven)
  const applyTop = useCropFit((st) => st.applyTop)
  const giveFeedback = useCropFit((st) => st.giveFeedback)

  // Telugu variant is a straight index-aligned translation of the engine's words.
  const te = lang === 'te' ? adviceTe : null

  return (
    <article className="border-2 border-ink bg-white shadow-[4px_4px_0_0_#111]">
      <header className="flex items-center justify-between bg-acid px-4 py-1.5">
        <span className="text-[11px] font-bold uppercase tracking-[0.2em]">
          Top match · {label(s.product.category)}
        </span>
        <span className="text-[11px] font-bold uppercase tracking-widest">Rank #1</span>
      </header>

      <div className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-2xl leading-tight font-bold uppercase">{s.product.name}</h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-ink/70">
              {s.product.description}
            </p>
          </div>
          <div className="shrink-0">
            <ConfidenceBar value={s.confidence} />
          </div>
        </div>

        {s.reasons.length > 0 && (
          <>
            <p className="mt-4 mb-1.5 text-[11px] font-bold uppercase tracking-widest text-ink/50">
              Why this product
            </p>
            <ul className="space-y-1">
              {s.reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <span className="mt-0.5 inline-block min-w-5 shrink-0 border border-ink bg-acid text-center text-[11px] leading-5">
                    ✓
                  </span>
                  <span>{te?.reasons[i] ?? r.text}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        {s.tradeoffs.length > 0 && (
          <>
            <p className="mt-4 mb-1.5 text-[11px] font-bold uppercase tracking-widest text-ink/50">
              Watch out
            </p>
            <ul className="space-y-1">
              {s.tradeoffs.map((t, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-flame">
                  <span className="mt-0.5 inline-block min-w-5 shrink-0 border border-flame text-center text-[11px] leading-5 font-bold">
                    !
                  </span>
                  <span>{te?.tradeoffs[i] ?? t}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        <dl className="mt-4 grid grid-cols-1 gap-2 border-t-2 border-dashed border-ink/20 pt-3 sm:grid-cols-3">
          {[
            ['Dosage', s.product.dosage],
            ['Application', s.product.application],
            ['Precautions', s.product.precautions],
          ].map(([k, v]) =>
            v ? (
              <div key={k as string}>
                <dt className="text-[10px] font-bold uppercase tracking-widest text-ink/40">{k}</dt>
                <dd className="text-xs leading-relaxed">{v}</dd>
              </div>
            ) : null,
          )}
        </dl>

        {/* Feedback learning loop — idea-doc §16 */}
        <div className="mt-4 border-t-2 border-dashed border-ink/20 pt-3">
          {!applied ? (
            <button
              type="button"
              onClick={applyTop}
              className="border-2 border-ink bg-white px-4 py-1.5 text-xs font-bold uppercase tracking-widest shadow-[3px_3px_0_0_#111] transition-transform hover:translate-x-[2px] hover:translate-y-[2px] hover:bg-acid hover:shadow-none"
            >
              ✓ Mark as applied
            </button>
          ) : !feedbackGiven ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-widest">Did it work?</span>
              {(
                [
                  ['excellent', 'Excellent'],
                  ['moderate', 'Moderate'],
                  ['none', 'No improvement'],
                ] as const
              ).map(([v, lbl]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => giveFeedback(v)}
                  className="border-2 border-ink bg-white px-2.5 py-1 text-xs font-medium hover:bg-acid"
                >
                  {lbl}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs font-bold uppercase tracking-widest text-ink/60">
              ✓ Recorded — this outcome feeds future recommendations
            </p>
          )}
        </div>
      </div>
    </article>
  )
}

function Alternative({ s, rank }: { s: ScoredProduct; rank: number }) {
  return (
    <article className="border-2 border-ink bg-white p-3">
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] font-bold uppercase tracking-widest text-ink/40">
          Alt #{rank} · {label(s.product.category)}
        </span>
        <span className="text-sm font-bold">{s.confidence}%</span>
      </div>
      <h4 className="mt-1 text-base leading-tight font-bold">{s.product.name}</h4>
      <p className="mt-1 text-xs leading-relaxed text-ink/70">
        {s.reasons[0]?.text ?? s.product.description}
      </p>
    </article>
  )
}

export function RecommendationCard() {
  const results = useCropFit((s) => s.results)
  const extraction = useCropFit((s) => s.extraction)

  if (results.length === 0 && extraction) {
    return (
      <section className="border-2 border-flame bg-flame/5 p-6 shadow-[4px_4px_0_0_#111]">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-flame">
          03 · Recommendation — no confident match
        </p>
        <p className="mt-3 max-w-md text-sm leading-relaxed">
          Nothing in our biological catalog directly addresses{' '}
          <strong>{extraction.observed_targets.map(label).join(', ')}</strong>
          {extraction.crop ? ` on ${label(extraction.crop)}` : ''}. Rather than guess, we'd
          recommend a lab soil test or your local agri-extension officer.
        </p>
      </section>
    )
  }

  if (results.length === 0) {
    return (
      <section className="border-2 border-dashed border-ink/30 p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-ink/40">
          03 · Recommendation
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-widest text-ink/40">
          <span>Input</span>
          <span className="text-flame">→</span>
          <span>Extraction</span>
          <span className="text-flame">→</span>
          <span>Rule engine</span>
          <span className="text-flame">→</span>
          <span>Advice</span>
        </div>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-ink/60">
          Run an analysis to see ranked biological products with checkable reasons.
          The engine is deterministic — every ✓ traces to a fact, never a guess.
        </p>
      </section>
    )
  }

  const [top, ...rest] = results
  return (
    <div className="space-y-4">
      <TopPick s={top} />
      {rest.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {rest.slice(0, 2).map((s, i) => (
            <Alternative key={s.product.id} s={s} rank={i + 2} />
          ))}
        </div>
      )}
    </div>
  )
}
