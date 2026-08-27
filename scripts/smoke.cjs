const assert = require('assert')
const { rankProducts } = require('./engine.smoke.cjs')
const { PRODUCTS_FALLBACK: P } = require('./fallback.smoke.cjs')
const { assessPestRisk } = require('./weather.smoke.cjs')

const obs = (crop, stage, targets, soil = {}) => ({
  crop,
  stage,
  observed_targets: targets,
  soil_facts: soil,
  summary: 'smoke test',
})

const show = (name, res) => {
  console.log('\n=== ' + name)
  if (!res.length) return console.log('   (no results — hard-excluded, correct if wrong crop)')
  for (const [i, r] of res.slice(0, 3).entries()) {
    console.log(`  #${i + 1} ${r.product.name} — ${r.confidence}% (score ${r.score})`)
    for (const x of r.reasons) console.log(`     ok  ${x.text}`)
    for (const t of r.tradeoffs) console.log(`     !   ${t}`)
  }
}

show('1. cotton / flowering / N deficiency', rankProducts(obs('cotton', 'flowering', ['nitrogen_deficiency']), P))
show('2. cotton / flowering / bollworm', rankProducts(obs('cotton', 'flowering', ['bollworm']), P))
show('3. tomato / nursery / damping off', rankProducts(obs('tomato', 'nursery', ['damping_off']), P))
show('4. unknown crop / powdery mildew', rankProducts(obs(null, 'fruiting', ['powdery_mildew']), P))
show(
  '5. rice / sowing / zinc, pH 8.2 + humid cool weather',
  rankProducts(obs('rice', 'sowing', ['zinc_deficiency'], { ph: 8.2 }), P, {
    humidity_avg: 82,
    tmax_max: 29,
  }),
)
show('6. banana / N deficiency (wrong crop everywhere?)', rankProducts(obs('banana', 'vegetative', ['nitrogen_deficiency']), P))

// Soil Health Card values must light up soil-conditioned products (#1 gap).
const soilCardRes = rankProducts(obs('cotton', 'flowering', [], { ph: 8.2, organic_matter_pct: 0.3 }), P)
show('7. cotton / no symptoms / soil card pH 8.2 · OM 0.3%', soilCardRes)

// --- pest rules (gap #2: mild-winter carryover) ------------------------------
const signals = { humidity_avg: 75, tmax_max: 34, dry_streak_days: 4, gdd_bollworm: 500 }
console.log('\n=== pest rules — synthetic signals')
for (const winter of [
  null,
  { minAvgC: 18.9, label: 'Nov 2025 – Feb 2026' },
  { minAvgC: 13.0, label: 'Nov 2025 – Feb 2026' },
  { minAvgC: 8.5, label: 'Nov 2025 – Feb 2026' },
]) {
  const rows = assessPestRisk(signals, winter)
  const w = rows.find((r) => r.key === 'winter_carryover')
  console.log(
    `  winter=${winter ? String(winter.minAvgC).padStart(4) + '°C' : ' none'.padEnd(5)} → carryover:${w ? w.level : '(row hidden)'}`,
  )
}

// Hard asserts so a threshold regression fails the run instead of printing politely.
assert.equal(assessPestRisk(signals, { minAvgC: 18.9, label: 'L' }).find((r) => r.key === 'winter_carryover').level, 'high')
assert.equal(assessPestRisk(signals, { minAvgC: 13.0, label: 'L' }).find((r) => r.key === 'winter_carryover').level, 'medium')
assert.equal(assessPestRisk(signals, { minAvgC: 8.5, label: 'L' }).find((r) => r.key === 'winter_carryover').level, 'low')
assert.ok(!assessPestRisk(signals, null).some((r) => r.key === 'winter_carryover'), 'no winter data → row hidden')
const fungalHigh = assessPestRisk({ ...signals, humidity_avg: 84 }, null).find((r) => r.key === 'fungal')
assert.equal(fungalHigh.level, 'high', 'fungal rule untouched by winter addition')
console.log('\nall pest-rule assertions passed\n')
