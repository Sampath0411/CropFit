-- Demo farm — fixed UUIDs match src/lib/farm.ts so app writes line up.
insert into farms (id, name, district, lat, lon, area_acres)
values ('a0000000-0000-4000-8000-000000000001', 'Ramana Farms', 'Guntur', 16.3067, 80.4365, 4.5)
on conflict (id) do nothing;

insert into crops (id, farm_id, name, variety, sowing_date, stage)
values ('b0000000-0000-4000-8000-000000000001',
        'a0000000-0000-4000-8000-000000000001',
        'cotton', 'Bt hybrid', '2026-06-05', 'flowering')
on conflict (id) do nothing;
