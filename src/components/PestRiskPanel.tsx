import { useCropFit } from '../store'
import { SevTile } from './SevTile'

/**
 * Pest Prediction Intelligence (idea-doc §5), v1 rules: humidity complex,
 * heat-drought mites, GDD bollworm phenology. Every number shown is the actual
 * value the rule fired on.
 */
export function PestRiskPanel() {
  const risks = useCropFit((s) => s.risks)
  const weather = useCropFit((s) => s.weather)

  if (!weather) {
    return (
      <section className="border-2 border-dashed border-ink/30 p-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-ink/40">
          04 · Pest & disease risk — weather offline
        </p>
        <p className="mt-2 text-sm text-ink/60">Live Open-Meteo data unavailable right now.</p>
      </section>
    )
  }

  return (
    <section className="border-2 border-ink bg-white shadow-[4px_4px_0_0_#111]">
      <header className="flex items-center justify-between bg-ink px-4 py-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-paper">
          04 · Pest & disease risk
        </span>
        <span className="text-[10px] uppercase tracking-widest text-acid">live weather</span>
      </header>

      <div className="divide-y-2 divide-dashed divide-ink/15">
        {risks.map((r) => (
          <div key={r.key} className="flex flex-wrap items-start gap-x-6 gap-y-2 p-4">
            <div className="min-w-44 flex-1">
              <h4 className="text-sm font-bold">{r.label}</h4>
              <ul className="mt-1 space-y-0.5">
                {r.reasons.map((x, i) => (
                  <li key={i} className="text-[11px] leading-relaxed text-ink/60">
                    · {x}
                  </li>
                ))}
              </ul>
            </div>
            <SevTile level={r.level} />
          </div>
        ))}
      </div>

      <footer className="border-t-2 border-dashed border-ink/20 px-4 py-1.5">
        <p className="text-[10px] uppercase tracking-widest text-ink/35">
          Thresholds illustrative v1 — sourced constants to follow
        </p>
      </footer>
    </section>
  )
}
