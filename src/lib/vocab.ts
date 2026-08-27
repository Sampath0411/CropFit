// Controlled vocabulary shared by the LLM extraction prompt, the manual chip
// picker and the product DB. Keeping every layer on these exact strings is what
// lets the deterministic engine match without fuzzy guessing.

export const CROPS = [
  'cotton', 'rice', 'maize', 'millets', 'sugarcane',
  'chickpea', 'groundnut', 'greengram', 'blackgram', 'pulses',
  'tomato', 'brinjal', 'chilli', 'okra', 'banana', 'vegetables', 'fruits',
] as const

export const STAGES = ['sowing', 'nursery', 'vegetative', 'flowering', 'fruiting'] as const

export const TARGETS = [
  // diseases
  'wilt', 'damping_off', 'root_rot', 'nursery_diseases',
  'leaf_spot', 'blight', 'bacterial_wilt', 'powdery_mildew', 'botrytis',
  // pests
  'bollworm', 'thrips', 'mites', 'aphids', 'whitefly',
  'white_grub', 'termite', 'spittlebug', 'caterpillar', 'leaf_eating_caterpillar', 'sucking_pests',
  'root_knot_nematode',
  // nutrition / stress
  'nitrogen_deficiency', 'phosphorus_deficiency', 'potassium_deficiency', 'zinc_deficiency',
  'poor_root_uptake', 'water_stress', 'heat_stress', 'drought_stress', 'poor_flowering',
  'low_organic_matter', 'compacted_soil',
] as const

export type CropValue = (typeof CROPS)[number]
export type StageValue = (typeof STAGES)[number]
export type TargetValue = (typeof TARGETS)[number]

const is = <T extends readonly string[]>(list: T, v: string): v is T[number] =>
  (list as readonly string[]).includes(v)

export const isCrop = (v: string) => is(CROPS, v)
export const isStage = (v: string) => is(STAGES, v)
export const isTarget = (v: string) => is(TARGETS, v)

/** snake_case vocab value → human label */
export function label(v: string): string {
  const words = v.replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
