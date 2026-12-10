-- Flowers a grower adds themselves. Private to that farm.
-- The built-in catalogue in public.flowers is unchanged.

create table public.farm_flowers (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  slug text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (farm_id, slug)
);

create index farm_flowers_farm_idx on public.farm_flowers (farm_id);

alter table public.farm_flowers enable row level security;

create policy "own farm flowers" on public.farm_flowers
  for all to authenticated
  using (public.owns_farm(farm_id))
  with check (public.owns_farm(farm_id));

grant select, insert, update, delete on public.farm_flowers to authenticated;
grant all on public.farm_flowers to service_role;
