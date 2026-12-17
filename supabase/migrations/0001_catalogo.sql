-- Catálogo de ropa: tablas, seguridad (RLS) y permisos de almacenamiento.
-- Ejecutar una sola vez en Supabase > SQL Editor.

-- 1) Administradores (solo estos usuarios pueden escribir)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2) Prendas
create table if not exists public.prendas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nombre text not null,
  descripcion text not null default '',
  caracteristicas text[] not null default '{}',
  precio numeric(10,2) not null check (precio >= 0),
  tallas text[] not null default '{S,M,L,XL}',
  imagen_frente text,          -- ruta en el bucket "prendas"
  imagen_espalda text,         -- ruta en el bucket "prendas"
  orden int not null default 0, -- posición en el riel
  publicado boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists prendas_orden_idx on public.prendas (orden);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists prendas_updated_at on public.prendas;
create trigger prendas_updated_at
  before update on public.prendas
  for each row execute function public.set_updated_at();

-- 3) Seguridad
alter table public.admins enable row level security;
alter table public.prendas enable row level security;

drop policy if exists "admins se ven a sí mismos" on public.admins;
create policy "admins se ven a sí mismos" on public.admins
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "publico lee prendas publicadas" on public.prendas;
create policy "publico lee prendas publicadas" on public.prendas
  for select to anon, authenticated using (publicado or public.is_admin());

drop policy if exists "admin inserta prendas" on public.prendas;
create policy "admin inserta prendas" on public.prendas
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admin edita prendas" on public.prendas;
create policy "admin edita prendas" on public.prendas
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin borra prendas" on public.prendas;
create policy "admin borra prendas" on public.prendas
  for delete to authenticated using (public.is_admin());

-- 4) Almacenamiento: bucket "prendas" (lectura pública, escritura solo admin)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prendas', 'prendas', true, 10485760, array['image/png','image/webp','image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "admin sube fotos" on storage.objects;
create policy "admin sube fotos" on storage.objects
  for insert to authenticated with check (bucket_id = 'prendas' and public.is_admin());

drop policy if exists "admin actualiza fotos" on storage.objects;
create policy "admin actualiza fotos" on storage.objects
  for update to authenticated using (bucket_id = 'prendas' and public.is_admin());

drop policy if exists "admin borra fotos" on storage.objects;
create policy "admin borra fotos" on storage.objects
  for delete to authenticated using (bucket_id = 'prendas' and public.is_admin());

-- 5) Después de crear tu usuario en Authentication > Users, hazlo administrador:
-- insert into public.admins (user_id) select id from auth.users where email = 'TU_CORREO';
