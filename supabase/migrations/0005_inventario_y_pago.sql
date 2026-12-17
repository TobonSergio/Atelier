-- Inventario por talla y método de pago manual.
-- Ejecutar una sola vez en Supabase > SQL Editor (después de 0003_pedidos.sql).
--
-- Cómo funciona el stock:
--   prendas.stock guarda las unidades de cada talla, por ejemplo {"S": 4, "M": 0, "L": 10}.
--   Una talla que no aparece en stock NO se controla (se puede vender siempre).
--   El stock se descuenta cuando el pedido pasa a Pagado (o Enviado/Entregado) y se
--   devuelve si el pedido se cancela. Los pedidos pendientes no reservan stock.

-- 1) Columnas nuevas
alter table public.prendas add column if not exists stock jsonb not null default '{}'::jsonb;
alter table public.pedidos add column if not exists stock_descontado boolean not null default false;
alter table public.pedidos add column if not exists metodo_pago text not null default 'transferencia';

alter table public.pedidos drop constraint if exists pedidos_metodo_pago_check;
alter table public.pedidos add constraint pedidos_metodo_pago_check
  check (metodo_pago in ('transferencia', 'contraentrega'));

-- Los pedidos que ya estaban pagados antes de este cambio no tocan el stock.
update public.pedidos set stock_descontado = true
  where estado in ('pagado', 'enviado', 'entregado') and stock_descontado = false;

-- 2) Descontar o devolver stock cuando cambia el estado de un pedido
create or replace function public.ajustar_stock_pedido()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  it record;
  v_actual int;
begin
  if new.estado in ('pagado', 'enviado', 'entregado') and not new.stock_descontado then
    for it in select * from public.pedido_items where pedido_id = new.id and prenda_id is not null loop
      select (stock ->> it.talla)::int into v_actual from public.prendas where id = it.prenda_id for update;
      if v_actual is not null then
        if v_actual < it.cantidad then
          raise exception 'No hay stock suficiente de % en talla % (quedan %, el pedido pide %).',
            it.nombre, it.talla, v_actual, it.cantidad;
        end if;
        update public.prendas
          set stock = jsonb_set(stock, array[it.talla], to_jsonb(v_actual - it.cantidad))
          where id = it.prenda_id;
      end if;
    end loop;
    new.stock_descontado := true;

  elsif new.estado = 'cancelado' and new.stock_descontado then
    for it in select * from public.pedido_items where pedido_id = new.id and prenda_id is not null loop
      select (stock ->> it.talla)::int into v_actual from public.prendas where id = it.prenda_id for update;
      if v_actual is not null then
        update public.prendas
          set stock = jsonb_set(stock, array[it.talla], to_jsonb(v_actual + it.cantidad))
          where id = it.prenda_id;
      end if;
    end loop;
    new.stock_descontado := false;
  end if;

  return new;
end;
$$;

drop trigger if exists pedidos_stock on public.pedidos;
create trigger pedidos_stock
  before update of estado on public.pedidos
  for each row when (old.estado is distinct from new.estado)
  execute function public.ajustar_stock_pedido();

-- 3) crear_pedido ahora valida el stock y guarda el método de pago
drop function if exists public.crear_pedido(text, text, text, text, text, text, jsonb);

create or replace function public.crear_pedido(
  p_nombre text,
  p_telefono text,
  p_email text,
  p_entrega text,
  p_direccion text,
  p_notas text,
  p_items jsonb,
  p_pago text default 'transferencia'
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
  v_stock int;
begin
  if length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'Escribe tu nombre.'; end if;
  if length(trim(coalesce(p_telefono, ''))) < 6 then raise exception 'Escribe un teléfono de contacto.'; end if;
  if p_entrega not in ('envio', 'recojo') then raise exception 'Elige cómo quieres recibir tu pedido.'; end if;
  if p_pago not in ('transferencia', 'contraentrega') then raise exception 'Elige cómo quieres pagar.'; end if;
  if p_entrega = 'envio' and length(trim(coalesce(p_direccion, ''))) < 5 then
    raise exception 'Escribe la dirección de entrega.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Tu bolsa está vacía.';
  end if;

  insert into public.pedidos (cliente_nombre, cliente_telefono, cliente_email, entrega, direccion, notas_cliente, metodo_pago)
  values (
    trim(p_nombre), trim(p_telefono), nullif(trim(coalesce(p_email, '')), ''),
    p_entrega, nullif(trim(coalesce(p_direccion, '')), ''), nullif(trim(coalesce(p_notas, '')), ''), p_pago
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

    v_stock := (pr.stock ->> v_talla)::int;
    if v_stock is not null and v_stock < v_cant then
      if v_stock <= 0 then
        raise exception '% en talla % está agotada.', pr.nombre, v_talla;
      end if;
      raise exception 'Solo quedan % unidades de % en talla %.', v_stock, pr.nombre, v_talla;
    end if;

    insert into public.pedido_items (pedido_id, prenda_id, nombre, talla, precio, descuento, cantidad)
    values (v_id, pr.id, pr.nombre, v_talla, pr.precio, v_desc, v_cant);

    v_subtotal := v_subtotal + pr.precio * v_cant;
    v_total := v_total + round(pr.precio * (1 - v_desc), 2) * v_cant;
  end loop;

  update public.pedidos set subtotal = v_subtotal, total = v_total where id = v_id;

  return query select v_num, v_total;
end;
$$;

revoke all on function public.crear_pedido(text, text, text, text, text, text, jsonb, text) from public;
grant execute on function public.crear_pedido(text, text, text, text, text, text, jsonb, text) to anon, authenticated;
