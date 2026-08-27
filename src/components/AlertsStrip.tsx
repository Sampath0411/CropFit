import { useCropFit } from '../store'
import { SevTile } from './SevTile'

/** Proactive guardrails from the forward forecast — idea-doc §7 & §14. */
export function AlertsStrip() {
  const alerts = useCropFit((s) => s.alerts)
  if (alerts.length === 0) return null

  return (
    <section aria-label="Weather alerts" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {alerts.map((a) => (
        <article key={a.id} className="border-2 border-ink bg-white p-3 shadow-[4px_4px_0_0_#111]">
          <div className="flex items-start gap-3">
            <SevTile level={a.severity} />
            <div>
              <p className="text-sm leading-snug font-bold">{a.message}</p>
              <ul className="mt-1 space-y-0.5">
                {a.reasons.map((r, i) => (
                  <li key={i} className="text-[11px] leading-relaxed text-ink/60">
                    · {r}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </article>
      ))}
    </section>
  )
}
