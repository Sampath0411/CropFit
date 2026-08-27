import type { Severity } from '../lib/types'

/**
 * Severity ramp validated with the dataviz six-checks tool:
 * lime → flame → ink carries low→high through LIGHTNESS (ΔE 22 deutan — passes),
 * and every tile always ships its word + icon so color is never the only channel.
 */
const SEV: Record<Severity, { cls: string; icon: string; word: string }> = {
  low: { cls: 'bg-acid text-ink', icon: '●', word: 'LOW' },
  medium: { cls: 'bg-flame text-ink', icon: '▲', word: 'MEDIUM' },
  high: { cls: 'bg-ink text-paper', icon: '■', word: 'HIGH' },
}

export function SevTile({ level }: { level: Severity }) {
  const s = SEV[level]
  return (
    <span
      role="status"
      aria-label={`${s.word} risk`}
      className={`inline-flex min-w-24 items-center justify-center gap-1.5 border-2 border-ink px-2 py-1 text-xs font-bold uppercase tracking-widest ${s.cls}`}
    >
      <span aria-hidden>{s.icon}</span>
      {s.word}
    </span>
  )
}
