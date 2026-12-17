-- Prendas destacadas del showroom y ofertas.
-- Ejecutar una sola vez en Supabase > SQL Editor.
--
-- destacada:    la prenda sale en el showroom (máx. 10; el resto vive en "Todas las prendas").
-- precio_antes: si tiene valor, la prenda está en oferta: "precio" es el precio que se cobra
--               y "precio_antes" el precio normal, que se muestra tachado.

alter table public.prendas add column if not exists destacada boolean not null default false;
alter table public.prendas add column if not exists precio_antes numeric(10,2);

alter table public.prendas drop constraint if exists prendas_precio_antes_check;
alter table public.prendas add constraint prendas_precio_antes_check
  check (precio_antes is null or precio_antes > precio);
