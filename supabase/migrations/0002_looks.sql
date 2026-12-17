-- Looks del Runway: una foto de modelo con las prendas del catálogo que lleva puestas.
-- Ejecutar una sola vez en Supabase > SQL Editor (después de 0001_catalogo.sql).

create table if not exists public.looks (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  imagen text,                          -- ruta en el bucket "prendas" (carpeta looks/)
  -- Prendas del look y dónde va su punto numerado sobre la foto (x e y en % de la imagen):
  -- [{"prenda_id": "…", "x": 50, "y": 30}, …]
  piezas jsonb not null default '[]'::jsonb,
  orden int not null default 0,
  publicado boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists looks_orden_idx on public.looks (orden);

alter table public.looks enable row level security;

drop policy if exists "publico lee looks publicados" on public.looks;
create policy "publico lee looks publicados" on public.looks
  for select to anon, authenticated using (publicado or public.is_admin());

drop policy if exists "admin inserta looks" on public.looks;
create policy "admin inserta looks" on public.looks
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admin edita looks" on public.looks;
create policy "admin edita looks" on public.looks
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin borra looks" on public.looks;
create policy "admin borra looks" on public.looks
  for delete to authenticated using (public.is_admin());
