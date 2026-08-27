// Demo farm — the seeded Guntur cotton operation used when no auth exists.
// Fixed UUIDs match supabase/seed_farm.sql so writes line up once DB lands.

import type { Farm } from './types'

export const DEMO_FARM: Farm = {
  id: 'a0000000-0000-4000-8000-000000000001',
  name: 'Ramana Farms',
  district: 'Guntur, Andhra Pradesh',
  lat: 16.3067,
  lon: 80.4365,
  areaAcres: 4.5,
  crops: [
    { name: 'cotton', variety: 'Bt hybrid', stage: 'flowering', sowingDate: '2026-06-05' },
  ],
}
