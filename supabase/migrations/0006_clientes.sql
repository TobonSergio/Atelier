-- Cuentas de clientes (opcionales): cada cliente puede ver sus propios pedidos.
-- Ejecutar una sola vez en Supabase > SQL Editor (después de 0003_pedidos.sql).
--
-- Comprar NO exige cuenta: si el cliente no inició sesión, el pedido queda sin dueño como siempre.
-- Si inició sesión, el pedido queda ligado a su cuenta. Los administradores (tabla admins) siguen
-- viendo y editando todos los pedidos; un cliente solo ve los suyos y nunca puede editarlos.

alter table public.pedidos
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists pedidos_user_idx on public.pedidos (user_id, created_at desc);

-- El dueño del pedido lo decide el servidor (la sesión de quien llama), nunca el navegador.
create or replace function public.pedido_asignar_cliente()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.user_id := auth.uid();
  return new;
end;
$$;

drop trigger if exists pedidos_cliente on public.pedidos;
create trigger pedidos_cliente
  before insert on public.pedidos
  for each row execute function public.pedido_asignar_cliente();

-- Un cliente lee sus pedidos y las prendas de esos pedidos (solo lectura).
drop policy if exists "cliente lee sus pedidos" on public.pedidos;
create policy "cliente lee sus pedidos" on public.pedidos
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "cliente lee items de sus pedidos" on public.pedido_items;
create policy "cliente lee items de sus pedidos" on public.pedido_items
  for select to authenticated using (
    exists (select 1 from public.pedidos p where p.id = pedido_id and p.user_id = auth.uid())
  );
