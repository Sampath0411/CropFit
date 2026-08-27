import { useCropFit } from '../store'
import type { TimelineEvent } from '../lib/types'

const KIND_MARK: Record<TimelineEvent['kind'], { sq: string }> = {
  observation: { sq: 'bg-acid' },
  recommendation: { sq: 'bg-flame' },
  application: { sq: 'bg-ink' },
  feedback: { sq: 'bg-paper' },
  alert: { sq: 'bg-flame' },
}

const time = (t: number) =>
  new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/** Farmer Timeline (idea-doc §15) — every action this session, newest first. */
export function TimelinePanel() {
  const timeline = useCropFit((s) => s.timeline)

  return (
    <section className="border-2 border-ink bg-white shadow-[4px_4px_0_0_#111]">
      <header className="flex items-center justify-between bg-ink px-4 py-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-paper">
          05 · Crop timeline
        </span>
        <span className="text-[10px] uppercase tracking-widest text-acid">
          Cotton 2026 · Guntur
        </span>
      </header>

      {timeline.length === 0 ? (
        <p className="p-4 text-sm text-ink/50">
          Nothing yet — analyze a field to start this season's record.
        </p>
      ) : (
        <ol className="divide-y-2 divide-dashed divide-ink/10">
          {[...timeline].reverse().map((e) => (
            <li key={e.id} className="flex items-start gap-3 px-4 py-2.5">
              <span
                aria-hidden
                className={`mt-1 inline-block h-3 w-3 shrink-0 border border-ink ${KIND_MARK[e.kind].sq}`}
              />
              <div className="flex-1">
                <p className="text-sm leading-snug font-bold">{e.title}</p>
                {e.detail && <p className="text-xs text-ink/60">{e.detail}</p>}
              </div>
              <time className="shrink-0 text-[11px] font-medium tracking-wider text-ink/40">
                {time(e.time)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
