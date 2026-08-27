// Open-Meteo — free, no API key required. https://open-meteo.com/en/docs
// One fetch feeds everything downstream: pest rules, spray windows, the report.

import type { AlertItem, RiskRow, WeatherSignals, WeatherWindow, WinterSummary } from './types'

/** Bollworm base temp — illustrative agronomy constant (sourced values to follow). */
export const BOLLWORM_TBASE_C = 11
/** Illustrative seasonal threshold for bollworm egg-hatch window. */
export const BOLLWORM_GDD_THRESHOLD = 600
/** Mild-winter carryover rules — illustrative: warm nights mean diapause never checks the population. */
export const WINTER_MILD_HIGH_C = 16
export const WINTER_MILD_MEDIUM_C = 12

const PAST_DAYS = 7
const FORECAST_DAYS = 7

export async function fetchWeatherWindow(lat: number, lon: number): Promise<WeatherWindow> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
    hourly: 'relative_humidity_2m,wind_speed_10m',
    past_days: String(PAST_DAYS),
    forecast_days: String(FORECAST_DAYS),
    timezone: 'auto',
  })
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`)
  if (!res.ok) throw new Error(`Open-Meteo error ${res.status}`)
  const data = await res.json()

  const date: string[] = data.daily.time
  const tmax: number[] = data.daily.temperature_2m_max
  const tmin: number[] = data.daily.temperature_2m_min
  const precip: number[] = data.daily.precipitation_sum

  // Fold hourly RH / wind into per-day stats aligned with `date`.
  const buckets: Record<string, { rh: number[]; wind: number[] }> = {}
  for (let i = 0; i < date.length; i++) buckets[date[i]] = { rh: [], wind: [] }
  const hTime: string[] = data.hourly.time
  const hRh: number[] = data.hourly.relative_humidity_2m
  const hWind: number[] = data.hourly.wind_speed_10m
  for (let i = 0; i < hTime.length; i++) {
    const b = buckets[hTime[i].slice(0, 10)]
    if (!b) continue
    if (hRh[i] != null) b.rh.push(hRh[i])
    if (hWind[i] != null) b.wind.push(hWind[i])
  }
  const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN)

  return {
    date,
    tmax,
    tmin,
    precip,
    rhAvg: date.map((d) => Math.round(mean(buckets[d].rh))),
    windMax: date.map((d) => (buckets[d].wind.length ? Math.max(...buckets[d].wind) : NaN)),
  }
}

/**
 * Last winter's (Nov–Feb) mean daily Tmin from the Open-Meteo archive — the
 * "mild winter" signal. Warm nights mean bollworm/diapause carryover into the
 * next cotton season. Fails soft: callers treat null as "no data".
 */
export async function fetchWinterWindow(lat: number, lon: number): Promise<WinterSummary> {
  const now = new Date()
  const y0 = now.getMonth() >= 10 ? now.getFullYear() : now.getFullYear() - 1
  const start = `${y0}-11-01`
  const end = `${y0 + 1}-02-28`

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    start_date: start,
    end_date: end,
    daily: 'temperature_2m_min',
    timezone: 'auto',
  })
  const res = await fetch(`https://archive-api.open-meteo.com/v1/archive?${params}`)
  if (!res.ok) throw new Error(`Open-Meteo archive error ${res.status}`)
  const data = await res.json()

  const mins: number[] = (data.daily?.temperature_2m_min ?? []).filter(Number.isFinite)
  if (!mins.length) throw new Error('Archive returned no data for last winter')

  return {
    minAvgC: Math.round((mins.reduce((a, b) => a + b, 0) / mins.length) * 10) / 10,
    label: `Nov ${y0} – Feb ${y0 + 1}`,
  }
}

/**
 * Cumulative Growing Degree Days above baseTemp across the fetched window.
 * GDD_day = max(0, (Tmax + Tmin)/2 − Tbase). Returns running totals.
 */
export function cumulativeGDD(w: Pick<WeatherWindow, 'tmax' | 'tmin'>, baseTempC: number): number[] {
  let acc = 0
  return w.tmax.map((tmax, i) => {
    acc += Math.max(0, (tmax + w.tmin[i]) / 2 - baseTempC)
    return Math.round(acc * 10) / 10
  })
}

/**
 * Signals the engine and risk rules consume.
 *
 * GDD honesty note: we only fetch ±7 days, so SEASONAL accumulation is
 * estimated as avg-daily-GDD(this-week) × days-since-sowing. Good enough for a
 * demo narrative; a real deployment accumulates daily from sowing onward.
 * All thresholds below are illustrative until sourced.
 */
export function computeWeatherSignals(w: WeatherWindow, sowingDate?: string): WeatherSignals {
  const past = { tmax: w.tmax.slice(0, PAST_DAYS), tmin: w.tmin.slice(0, PAST_DAYS), precip: w.precip.slice(0, PAST_DAYS) }

  const humidity_avg =
    w.rhAvg.slice(0, PAST_DAYS).filter(Number.isFinite).reduce((a, b) => a + b, 0) /
    Math.max(1, w.rhAvg.slice(0, PAST_DAYS).filter(Number.isFinite).length)

  const tmax_max = Math.max(...w.tmax.slice(PAST_DAYS, PAST_DAYS + 3))

  let dry_streak_days = 0
  for (let i = past.precip.length - 1; i >= 0 && past.precip[i] < 2; i--) dry_streak_days++

  let gdd_bollworm: number | null = null
  if (sowingDate) {
    const gddSeries = cumulativeGDD(past, BOLLWORM_TBASE_C)
    const avgDailyGdd = gddSeries[gddSeries.length - 1] / PAST_DAYS
    const daysSinceSowing = Math.floor((Date.now() - new Date(sowingDate).getTime()) / 86_400_000)
    if (daysSinceSowing > 0) gdd_bollworm = Math.round(avgDailyGdd * daysSinceSowing)
  }

  return {
    humidity_avg: Number.isFinite(humidity_avg) ? humidity_avg : undefined,
    tmax_max: Number.isFinite(tmax_max) ? tmax_max : undefined,
    dry_streak_days,
    gdd_bollworm,
  }
}

/** Four-rule pest risk panel — every reason cites the exact number behind it. */
export function assessPestRisk(signals: WeatherSignals, winter?: WinterSummary | null): RiskRow[] {
  const rows: RiskRow[] = []

  // 1. Fungal / humid-weather complex
  {
    const rh = signals.humidity_avg ?? 0
    const level = rh >= 82 ? 'high' : rh >= 70 ? 'medium' : 'low'
    rows.push({
      key: 'fungal',
      label: 'Fungal · humid complex',
      level,
      reasons: [
        `Past-week average humidity ~${Math.round(rh)}% (rules: ≥82 high, ≥70 medium)`,
        'Wet canopies favor Trichoderma-unfriendly blights, rusts and damping-off pressure',
      ],
    })
  }

  // 2. Spider mites / thrips under heat + drought
  {
    const hot = signals.tmax_max ?? 0
    const dry = signals.dry_streak_days ?? 0
    const level = hot >= 35 && dry >= 5 ? 'high' : hot >= 32 && dry >= 3 ? 'medium' : 'low'
    rows.push({
      key: 'mites',
      label: 'Spider mites · thrips',
      level,
      reasons: [
        `Hottest forecast day ~${Math.round(hot)}°C with a ${dry}-day dry streak (<2 mm rain)`,
        'Water-stressed crops are significantly more attractive to sap-suckers',
      ],
    })
  }

  // 3. Bollworm phenology via accumulated heat
  {
    const gdd = signals.gdd_bollworm
    if (gdd == null) {
      rows.push({
        key: 'bollworm',
        label: 'American bollworm (GDD)',
        level: 'low',
        reasons: ['Sowing date unknown — set it to enable heat-accumulation prediction'],
      })
    } else {
      const frac = gdd / BOLLWORM_GDD_THRESHOLD
      const level = frac >= 1 ? 'high' : frac >= 0.75 ? 'medium' : 'low'
      rows.push({
        key: 'bollworm',
        label: 'American bollworm (GDD)',
        level,
        reasons: [
          `~${gdd} GDD accumulated since sowing vs ~${BOLLWORM_GDD_THRESHOLD} hatch-window threshold (${Math.round(frac * 100)}%)`,
          level === 'high'
            ? 'Egg-laying window likely open — time parasitoid releases now'
            : 'Eggs hatch after this much accumulated heat — watch approaching weeks',
        ],
      })
    }
  }

  // 4. Mild winter — overwintering carryover into this season
  if (winter) {
    const t = winter.minAvgC
    const level = t >= WINTER_MILD_HIGH_C ? 'high' : t >= WINTER_MILD_MEDIUM_C ? 'medium' : 'low'
    rows.push({
      key: 'winter_carryover',
      label: 'Bollworm carryover · mild winter',
      level,
      reasons: [
        `${winter.label} averaged ~${t.toFixed(1)} °C night lows (rules: ≥${WINTER_MILD_HIGH_C} high, ≥${WINTER_MILD_MEDIUM_C} medium)`,
        level === 'low'
          ? 'Cold nights knocked down overwintering moths — lower starting pressure'
          : 'Warm winters let pink bollworm diapause survivors ride through — expect earlier, larger moth flushes',
      ],
    })
  }

  return rows
}

/** Spray-window guardrails from the forward forecast. */
export function sprayWindowAlerts(w: WeatherWindow): AlertItem[] {
  const alerts: AlertItem[] = []
  const tomorrow = w.date[PAST_DAYS]
  const dayAfter = w.date[PAST_DAYS + 1]

  const rainNext36 = (w.precip[PAST_DAYS] ?? 0) + (w.precip[PAST_DAYS + 1] ?? 0)
  if (rainNext36 > 2) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'spray_window',
      severity: 'high',
      message: `Delay spraying — ${rainNext36.toFixed(1)} mm rain expected ${tomorrow}–${dayAfter}`,
      reasons: ['Rain washes off bio-pesticides before they establish', 'Re-check the forecast before re-planning'],
    })
  }

  const windPeak = Math.max(w.windMax[PAST_DAYS] ?? 0, w.windMax[PAST_DAYS + 1] ?? 0)
  if (Number.isFinite(windPeak) && windPeak > 25) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'weather',
      severity: 'medium',
      message: `Strong winds up to ~${Math.round(windPeak)} km/h — avoid foliar application`,
      reasons: ['Drift wastes product and hits non-target plants'],
    })
  }

  return alerts
}
