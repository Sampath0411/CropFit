-- CropFit MVP schema
-- Auth/RLS intentionally deferred for the demo — single seeded farmer, anon key only.

create table if not exists products (
  id           text primary key,
  name         text not null,
  company      text not null default 'generic',   -- swap with official catalog when provided
  category     text not null,                     -- biofungicide | bioinsecticide | biofertilizer | biostimulant | soil_conditioner | nematicide | biocontrol
  description  text,
  crops        text[] not null default '{}',
  stages       text[] not null default '{}',
  targets      text[] not null default '{}',
  conditions   jsonb  not null default '{}'::jsonb,
  dosage       text,
  application  text,
  precautions  text
);

create table if not exists farms (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  district    text,
  lat         double precision not null,
  lon         double precision not null,
  area_acres  numeric,
  created_at  timestamptz not null default now()
);

create table if not exists crops (
  id          uuid primary key default gen_random_uuid(),
  farm_id     uuid not null references farms(id) on delete cascade,
  name        text not null,
  variety     text,
  sowing_date date,
  stage       text,                                -- sowing | vegetative | flowering | fruiting ...
  status      text not null default 'active',      -- active | harvested
  created_at  timestamptz not null default now()
);

create table if not exists observations (
  id         uuid primary key default gen_random_uuid(),
  crop_id    uuid not null references crops(id) on delete cascade,
  kind       text not null,                       -- text | photo | soil_report
  raw_ref    text,                                -- storage path (photos / PDFs)
  raw_text   text,
  extracted  jsonb not null default '{}'::jsonb,  -- LLM extraction output (strict JSON)
  created_at timestamptz not null default now()
);

create table if not exists recommendations (
  id             uuid primary key default gen_random_uuid(),
  crop_id        uuid not null references crops(id) on delete cascade,
  observation_id uuid references observations(id) on delete set null,
  product_id     text references products(id),
  confidence     numeric,
  reasons        jsonb not null default '[]'::jsonb,
  alternatives   jsonb not null default '[]'::jsonb,
  status         text not null default 'proposed', -- proposed | applied | dismissed
  created_at     timestamptz not null default now()
);

create table if not exists feedback (
  id                 uuid primary key default gen_random_uuid(),
  recommendation_id  uuid not null references recommendations(id) on delete cascade,
  result             text not null,               -- excellent | moderate | none
  notes              text,
  yield_estimate     text,
  created_at         timestamptz not null default now()
);

create table if not exists alerts (
  id         uuid primary key default gen_random_uuid(),
  farm_id    uuid not null references farms(id) on delete cascade,
  type       text not null,                       -- spray_window | pest_risk | weather
  severity   text not null,                       -- low | medium | high
  message    text not null,
  reasons    jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
