-- Pedidos de la tienda (Fase 1 del panel): tablas, seguridad y función para crear pedidos.
-- Ejecutar una sola vez en Supabase > SQL Editor (después de 0001_catalogo.sql).

-- 1) Pedidos
create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,           -- número legible: #1, #2, …
  cliente_nombre text not null,
  cliente_telefono text not null,
  cliente_email text,
  entrega text not null check (entrega in ('envio', 'recojo')),
  direccion text,
  notas_cliente text,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'pagado', 'enviado', 'entregado', 'cancelado')),
  subtotal numeric(10,2) not null default 0,            -- suma a precio de lista
  total numeric(10,2) not null default 0,               -- lo que paga el cliente (con descuentos)
  notas_admin text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists pedidos_numero_idx on public.pedidos (numero);
create index if not exists pedidos_estado_idx on public.pedidos (estado, created_at desc);

drop trigger if exists pedidos_updated_at on public.pedidos;
create trigger pedidos_updated_at
  before update on public.pedidos
  for each row execute function public.set_updated_at();

-- 2) Prendas de cada pedido (se guarda una copia del nombre y del precio del momento)
create table if not exists public.pedido_items (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  prenda_id uuid references public.prendas(id) on delete set null,
  nombre text not null,
  talla text not null,
  precio numeric(10,2) not null,                        -- precio de lista de la prenda
  descuento numeric(4,3) not null default 0,            -- 0 a 0.100 (descuento de look completo)
  cantidad int not null check (cantidad > 0)
);

create index if not exists pedido_items_pedido_idx on public.pedido_items (pedido_id);

-- 3) Seguridad: los clientes NO leen ni escriben estas tablas directamente.
--    Solo crean pedidos con la función crear_pedido; el administrador lee y actualiza.
alter table public.pedidos enable row level security;
alter table public.pedido_items enable row level security;

drop policy if exists "admin lee pedidos" on public.pedidos;
create policy "admin lee pedidos" on public.pedidos
  for select to authenticated using (public.is_admin());

drop policy if exists "admin edita pedidos" on public.pedidos;
create policy "admin edita pedidos" on public.pedidos
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin lee items de pedidos" on public.pedido_items;
create policy "admin lee items de pedidos" on public.pedido_items
  for select to authenticated using (public.is_admin());

-- 4) Crear un pedido desde la tienda. Los precios se leen de la tabla prendas
--    (nunca del navegador), así nadie puede comprar a un precio inventado.
--    El descuento máximo (0.10) debe coincidir con DESCUENTO_LOOK en src/lib/looks.ts.
create or replace function public.crear_pedido(
  p_nombre text,
  p_telefono text,
  p_email text,
  p_entrega text,
  p_direccion text,
  p_notas text,
  p_items jsonb
)
returns table (o_numero bigint, o_total numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_num bigint;
  v_subtotal numeric := 0;
  v_total numeric := 0;
  it jsonb;
  pr public.prendas%rowtype;
  v_cant int;
  v_desc numeric;
  v_talla text;
begin
  if length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'Escribe tu nombre.'; end if;
  if length(trim(coalesce(p_telefono, ''))) < 6 then raise exception 'Escribe un teléfono de contacto.'; end if;
  if p_entrega not in ('envio', 'recojo') then raise exception 'Elige cómo quieres recibir tu pedido.'; end if;
  if p_entrega = 'envio' and length(trim(coalesce(p_direccion, ''))) < 5 then
    raise exception 'Escribe la dirección de entrega.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Tu bolsa está vacía.';
  end if;

  insert into public.pedidos (cliente_nombre, cliente_telefono, cliente_email, entrega, direccion, notas_cliente)
  values (
    trim(p_nombre), trim(p_telefono), nullif(trim(coalesce(p_email, '')), ''),
    p_entrega, nullif(trim(coalesce(p_direccion, '')), ''), nullif(trim(coalesce(p_notas, '')), '')
  )
  returning public.pedidos.id, public.pedidos.numero into v_id, v_num;

  for it in select * from jsonb_array_elements(p_items) loop
    v_cant := (it->>'cantidad')::int;
    v_desc := coalesce((it->>'descuento')::numeric, 0);
    v_talla := it->>'talla';

    if v_cant < 1 or v_cant > 20 then raise exception 'Cantidad no válida.'; end if;
    if v_desc < 0 or v_desc > 0.10 then raise exception 'Descuento no válido.'; end if;

    select * into pr from public.prendas where id = (it->>'prenda_id')::uuid and publicado;
    if not found then raise exception 'Una de las prendas ya no está disponible.'; end if;
    if not (v_talla = any (pr.tallas)) then raise exception 'La talla % de % no está disponible.', v_talla, pr.nombre; end if;

    insert into public.pedido_items (pedido_id, prenda_id, nombre, talla, precio, descuento, cantidad)
    values (v_id, pr.id, pr.nombre, v_talla, pr.precio, v_desc, v_cant);

    v_subtotal := v_subtotal + pr.precio * v_cant;
    v_total := v_total + round(pr.precio * (1 - v_desc), 2) * v_cant;
  end loop;

  update public.pedidos set subtotal = v_subtotal, total = v_total where id = v_id;

  return query select v_num, v_total;
end;
$$;

revoke all on function public.crear_pedido(text, text, text, text, text, text, jsonb) from public;
grant execute on function public.crear_pedido(text, text, text, text, text, text, jsonb) to anon, authenticated;
