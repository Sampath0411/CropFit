import { useCropFit } from '../store'
import { DEMO_FARM } from '../lib/farm'
import { label } from '../lib/vocab'
import { SevTile } from './SevTile'
import type { WeatherWindow } from '../lib/types'

const num = (v: number | undefined) => (Number.isFinite(v as number) ? Math.round(v as number) : '—')

function WeatherTable({ w, rows, title }: { w: WeatherWindow; rows: [number, number][]; title: string }) {
  return (
    <div>
      <h4 className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-ink/50">{title}</h4>
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b-2 border-ink text-left">
            {['Date', 'Max °C', 'Min °C', 'Rain mm', 'RH %', 'Wind'].map((h) => (
              <th key={h} className="py-1 pr-2 font-bold tracking-wider uppercase">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([i]) => (
            <tr key={w.date[i]} className="border-b border-dashed border-ink/15">
              <td className="py-1 pr-2 whitespace-nowrap">{w.date[i]}</td>
              <td className="py-1 pr-2">{num(w.tmax[i])}</td>
              <td className="py-1 pr-2">{num(w.tmin[i])}</td>
              <td className="py-1 pr-2">{num(w.precip[i])}</td>
              <td className="py-1 pr-2">{num(w.rhAvg[i])}</td>
              <td className="py-1 pr-2">{num(w.windMax[i])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="border-2 border-ink bg-white shadow-[4px_4px_0_0_#111]">
      <header className="bg-ink px-4 py-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-paper">
          {n} · {title}
        </span>
      </header>
      <div className="p-4">{children}</div>
    </section>
  )
}

export function FarmReport() {
  const weather = useCropFit((s) => s.weather)
  const risks = useCropFit((s) => s.risks)
  const results = useCropFit((s) => s.results)
  const extraction = useCropFit((s) => s.extraction)

  const crop = DEMO_FARM.crops[0]
  const top = results[0]
  const followUp = new Date(Date.now() + 5 * 86_400_000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })

  const checklist = [
    'Verify dosage on the product label before mixing',
    'Spray in cool hours (early morning / evening)',
    top?.product.precautions ?? 'Follow the application guide exactly',
    `Re-inspect the field on ${followUp} and log what changed`,
  ]

  return (
    <div className="space-y-5">
      {/* Farm summary */}
      <Section n="00" title="Farm summary">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-3xl leading-none font-bold uppercase">{DEMO_FARM.name}</h3>
            <p className="mt-1 text-sm text-ink/60">
              {DEMO_FARM.district} · {DEMO_FARM.areaAcres} acres
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="border-2 border-ink bg-acid px-3 py-1.5 text-xs font-bold uppercase tracking-widest shadow-[3px_3px_0_0_#111]"
          >
            ⎙ Print / PDF
          </button>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
          {[
            ['Crop', `${label(crop.name)}${crop.variety ? ` (${crop.variety})` : ''}`],
            ['Stage', crop.stage],
            ['Sowing', crop.sowingDate],
            ['Health', top ? `${top.confidence}% recovery confidence` : 'awaiting analysis'],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[10px] font-bold uppercase tracking-widest text-ink/40">{k}</dt>
              <dd className="text-sm font-medium capitalize">{v}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {/* Environmental analysis */}
      {weather && (
        <Section n="01" title="Environmental analysis — live Open-Meteo">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <WeatherTable w={weather} title="Past 7 days" rows={weather.date.slice(0, 7).map((_, i) => [i, i] as [number, number])} />
            <WeatherTable w={weather} title="Next 7 days" rows={weather.date.slice(7).map((_, k) => [k + 7, k] as [number, number])} />
          </div>
        </Section>
      )}

      {/* Risk analysis */}
      <Section n="02" title="Risk analysis">
        {risks.length === 0 ? (
          <p className="text-sm text-ink/60">Weather data unavailable — risk panel offline.</p>
        ) : (
          <ul className="space-y-3">
            {risks.map((r) => (
              <li key={r.key} className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-lg">
                  <p className="text-sm font-bold">{r.label}</p>
                  <p className="text-[11px] leading-relaxed text-ink/60">{r.reasons.join(' · ')}</p>
                </div>
                <SevTile level={r.level} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Recommendation recap */}
      <Section n="03" title="Product recommendation">
        {!top || !extraction ? (
          <p className="text-sm text-ink/60">No analysis yet — run one from the workspace.</p>
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h4 className="text-xl leading-tight font-bold uppercase">{top.product.name}</h4>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-ink/70">
                “{extraction.summary}”
              </p>
              <p className="mt-2 text-xs">
                <strong>Dosage:</strong> {top.product.dosage}
              </p>
            </div>
            <SevTile level={top.confidence >= 70 ? 'low' : 'medium'} />
          </div>
        )}
      </Section>

      {/* Farmer checklist */}
      <Section n="04" title={`Farmer checklist — follow-up ${followUp}`}>
        <ul className="space-y-2">
          {checklist.map((c, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm">
              <span aria-hidden className="mt-0.5 inline-block h-4 w-4 shrink-0 border-2 border-ink" />
              {c}
            </li>
          ))}
        </ul>
      </Section>

      <p className="text-[10px] uppercase tracking-widest text-ink/35">
        Agronomy thresholds illustrative v1 — deterministic engine output, LLM prose only
      </p>
    </div>
  )
}
