// The Agronomy Intelligence Engine — deliberately NOT an LLM.
//
// Deterministic scoring against the product DB: every reason string traces
// back to a concrete fact (crop match, symptom match, condition threshold).
// The LLM writes prose FROM this output; it never ranks products itself.

import { label } from './vocab'
import type {
  ExtractedObservation,
  ProductRecord,
  ScoredProduct,
  ScoredReason,
  WeatherSignals,
} from './types'

// v1 heuristic weights — tune after first round of demo feedback.
// soilMet outranks label-stage fit on purpose: a lab-measured value is harder
// evidence than a heuristic stage window.
const W = {
  cropExact: 30,
  cropBroad: 18,
  targetHit: 22,
  stageHit: 10,
  conditionMet: 8,
  soilMet: 12,
  gddWindow: 12,
  windowMissPenalty: 6,
}

export function rankProducts(
  obs: ExtractedObservation,
  products: ProductRecord[],
  weather?: WeatherSignals,
): ScoredProduct[] {
  const scored: ScoredProduct[] = []

  for (const p of products) {
    const reasons: ScoredReason[] = []
    const tradeoffs: string[] = []
    let score = 0
    let conf = 38

    // --- Crop gate -----------------------------------------------------------
    const broadCrop = p.crops.includes('all_crops')
    if (obs.crop) {
      if (p.crops.includes(obs.crop)) {
        score += W.cropExact
        conf += 14
        reasons.push({ text: `Labeled for ${label(obs.crop)} — matches this farm`, kind: 'crop' })
      } else if (broadCrop) {
        score += W.cropBroad
        conf += 6
        reasons.push({ text: 'General-purpose — labeled for all crops', kind: 'crop' })
      } else {
        continue // hard exclude: wrong crop, no discussion needed
      }
    }

    // --- Symptom / need overlap ---------------------------------------------
    const hits = p.targets.filter((t) => obs.observed_targets.includes(t))

    // Target-miss exclusion: when specific problems were flagged, a product
    // that addresses none of them must NOT surface on crop/stage fit alone —
    // that's the "wrong product" failure this system exists to prevent.
    // (Empty observations = browsing, everything stays eligible.)
    if (obs.observed_targets.length > 0 && hits.length === 0) continue

    score += hits.length * W.targetHit
    conf += Math.min(hits.length, 3) * 16
    for (const t of hits) {
      reasons.push({ text: `Targets ${label(t)} — flagged by your observation`, kind: 'target' })
    }

    // --- Growth-stage timing --------------------------------------------------
    if (obs.stage && p.stages.includes(obs.stage)) {
      score += W.stageHit
      conf += 6
      reasons.push({ text: `Right timing — suited to ${label(obs.stage)} stage`, kind: 'stage' })
    }

    // --- Conditions (efficacy windows & soil fit) ----------------------------
    for (const [k, v] of Object.entries(p.conditions ?? {})) {
      switch (k) {
        case 'humidity_above': {
          const need = Number(v)
          if (weather?.humidity_avg == null) {
            tradeoffs.push(`Works best above ${need}% humidity — confirm on the weather panel`)
          } else if (weather.humidity_avg >= need) {
            score += W.conditionMet
            conf += 4
            reasons.push({
              text: `Humidity ${Math.round(weather.humidity_avg)}% is inside its infection window (> ${need}%)`,
              kind: 'condition',
            })
          } else {
            score -= W.windowMissPenalty
            tradeoffs.push(`Dry spell — needs RH above ${need}% (now ~${Math.round(weather.humidity_avg)}%)`)
          }
          break
        }
        case 'temp_below': {
          const cap = Number(v)
          if (weather?.tmax_max == null) {
            tradeoffs.push(`Apply when day temp stays under ${cap}°C`)
          } else if (weather.tmax_max < cap) {
            score += W.conditionMet
            conf += 4
            reasons.push({ text: `Cool enough for spore survival (max ~${Math.round(weather.tmax_max)}°C < ${cap}°C)`, kind: 'condition' })
          } else {
            score -= W.windowMissPenalty
            tradeoffs.push(`Too hot for good establishment (max ~${Math.round(weather.tmax_max)}°C ≥ ${cap}°C)`)
          }
          break
        }
        case 'organic_matter_below': {
          const limit = Number(v)
          const om = obs.soil_facts.organic_matter_pct
          if (om == null) {
            tradeoffs.push(`Intended for soils under ${limit}% organic matter — upload a soil report to confirm`)
          } else if (om < limit) {
            score += W.soilMet
            conf += 5
            reasons.push({ text: `Soil organic matter ${om}% is below the ${limit}% threshold it corrects`, kind: 'soil' })
          } else {
            tradeoffs.push(`Soil OM already ${om}% — limited benefit expected`)
          }
          break
        }
        case 'soil_ph_above': {
          const floor = Number(v)
          const ph = obs.soil_facts.ph
          if (ph == null) {
            tradeoffs.push(`Most useful in alkaline soils (pH > ${floor}) — confirm with a soil test`)
          } else if (ph > floor) {
            score += W.soilMet
            conf += 5
            reasons.push({ text: `Soil pH ${ph} — zinc lock-up zone this fixer addresses (> ${floor})`, kind: 'soil' })
          } else {
            tradeoffs.push(`Soil pH ${ph} is fine — zinc availability unlikely to be the problem`)
          }
          break
        }
        case 'gdd_bollworm': {
          if (weather?.gdd_bollworm != null) {
            score += W.gddWindow
            conf += 8
            reasons.push({
              text: 'Bollworm egg-laying window predicted by accumulated heat (GDD threshold crossed)',
              kind: 'condition',
            })
          } else {
            tradeoffs.push('Release timing depends on the GDD pest forecast — check the risk panel')
          }
          break
        }
        default:
          // informational keys (crop, rain, water, pest_stage) — no scoring yet
          break
      }
    }

    conf -= tradeoffs.length * 3
    scored.push({
      product: p,
      score: Math.round(score),
      confidence: Math.max(35, Math.min(94, Math.round(conf))),
      reasons: reasons.sort((a, b) => rankOf(b.kind) - rankOf(a.kind)),
      tradeoffs,
    })
  }

  return scored.sort((a, b) => b.score - a.score || b.confidence - a.confidence)
}

/** Reason display order: what it fixes → where it fits → why now → why it works here. */
function rankOf(kind: ScoredReason['kind']): number {
  switch (kind) {
    case 'target':
      return 4
    case 'crop':
      return 3
    case 'stage':
      return 2
    case 'condition':
      return 1
    case 'soil':
      return 1
  }
}
