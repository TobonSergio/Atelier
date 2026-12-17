"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { ESTADOS, ETIQUETA_ESTADO, precioItem, type Estado, type Pedido } from "@/lib/pedidos";

const dinero = (n: number) =>
  `$${Number(n).toLocaleString("es", { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 })}`;

const fecha = (iso: string) =>
  new Date(iso).toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

/** Cada estado tiene su color: lo pendiente llama la atención, lo cerrado se apaga. */
const PILDORA: Record<Estado, string> = {
  pendiente: "border-accent bg-accent/15 text-foreground",
  pagado: "border-foreground bg-foreground text-background",
  enviado: "border-foreground/50 text-foreground",
  entregado: "border-line text-muted",
  cancelado: "border-line text-muted line-through",
};
const PUNTO: Record<Estado, string> = {
  pendiente: "bg-accent",
  pagado: "bg-background",
  enviado: "bg-foreground",
  entregado: "bg-muted",
  cancelado: "bg-muted",
};

const campo =
  "w-full rounded-md border border-line bg-background px-3.5 py-2.5 text-base outline-none transition-colors placeholder:text-muted/60 focus:border-foreground focus-visible:ring-2 focus-visible:ring-accent/40 md:text-sm";

function Pildora({ estado }: { estado: Estado }) {
  return (
    <span className={`inline-flex w-max items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${PILDORA[estado]}`}>
      <span className={`size-1.5 rounded-full ${PUNTO[estado]}`} />
      {ETIQUETA_ESTADO[estado]}
    </span>
  );
}

const subtitulo = "mb-1.5 text-sm font-medium";

/** Pestaña "Pedidos": lista, filtros por estado y detalle con cambio de estado y notas. */
export default function PanelPedidos() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Estado | "todos">("todos");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data, error } = await getSupabase()
      .from("pedidos")
      .select("*, pedido_items(*)")
      .order("created_at", { ascending: false });
    if (error) {
      setError(
        /relation .* does not exist|schema cache/i.test(error.message)
          ? "Faltan las tablas de pedidos. Ejecuta supabase/migrations/0003_pedidos.sql en Supabase > SQL Editor."
          : error.message,
      );
    } else {
      setError(null);
      setPedidos((data ?? []) as Pedido[]);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    // Carga inicial de los pedidos desde Supabase.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  const cuentas = useMemo(() => {
    const c: Record<string, number> = { todos: pedidos.length };
    for (const e of ESTADOS) c[e] = pedidos.filter((p) => p.estado === e).length;
    return c;
  }, [pedidos]);

  const visibles = filtro === "todos" ? pedidos : pedidos.filter((p) => p.estado === filtro);

  const actualizar = async (p: Pedido, cambios: Partial<Pick<Pedido, "estado" | "notas_admin">>) => {
    setGuardando(p.id);
    const { error } = await getSupabase().from("pedidos").update(cambios).eq("id", p.id);
    setGuardando(null);
    if (error) {
      setError(error.message);
      return;
    }
    setError(null);
    setPedidos((lista) => lista.map((x) => (x.id === p.id ? { ...x, ...cambios } : x)));
  };

  if (cargando) return <p className="text-sm text-muted">Cargando pedidos…</p>;

  return (
    <section aria-label="Pedidos">
      {error && (
        <p role="alert" className="mb-6 rounded-md border border-red-700/40 bg-red-700/10 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="-mx-5 mb-6 overflow-x-auto px-5 md:mx-0 md:px-0">
        <div className="flex w-max gap-1 rounded-md border border-line p-0.5 text-sm" role="group" aria-label="Filtrar por estado">
          {(["todos", ...ESTADOS] as const).map((e) => (
            <button
              key={e}
              onClick={() => setFiltro(e)}
              aria-pressed={filtro === e}
              className={`whitespace-nowrap rounded px-3 py-1.5 transition-colors ${
                filtro === e ? "bg-foreground text-background" : "text-muted hover:text-foreground"
              }`}
            >
              {e === "todos" ? "Todos" : ETIQUETA_ESTADO[e]} <span className="opacity-60">{cuentas[e] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {visibles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line px-6 py-16 text-center">
          <p className="font-serif text-3xl">{pedidos.length === 0 ? "Aún no hay pedidos" : "Nada en este estado"}</p>
          <p className="mx-auto mt-3 max-w-sm text-sm text-muted">
            {pedidos.length === 0
              ? "Cuando un cliente confirme su bolsa, el pedido aparecerá aquí para que lo atiendas."
              : "Prueba con otro filtro para ver el resto de pedidos."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {visibles.map((p) => {
            const abiertoAhora = abierto === p.id;
            return (
              <li key={p.id} className={`overflow-hidden rounded-xl border bg-superficie transition-colors ${abiertoAhora ? "border-foreground/40" : "border-line"}`}>
                <button
                  onClick={() => setAbierto(abiertoAhora ? null : p.id)}
                  aria-expanded={abiertoAhora}
                  className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-4 text-left transition-colors hover:bg-foreground/[0.03] md:grid-cols-[4.5rem_1fr_9rem_6rem_8rem] md:px-5"
                >
                  <span className="font-serif text-2xl leading-none">#{p.numero}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.cliente_nombre}</span>
                    <span className="block text-xs text-muted md:hidden">{fecha(p.created_at)}</span>
                  </span>
                  <span className="hidden text-sm text-muted md:block">{fecha(p.created_at)}</span>
                  <span className="text-right font-medium tabular-nums md:text-left">{dinero(p.total)}</span>
                  <span className="col-span-3 md:col-span-1 md:justify-self-end">
                    <Pildora estado={p.estado} />
                  </span>
                </button>

                {abiertoAhora && (
                  <div className="grid gap-8 border-t border-line px-4 py-6 md:grid-cols-2 md:px-5">
                    <div className="space-y-5 text-sm">
                      <div>
                        <p className={subtitulo}>Cliente</p>
                        <p>{p.cliente_nombre}</p>
                        <p>
                          <a href={`tel:${p.cliente_telefono}`} className="underline-offset-4 hover:underline">{p.cliente_telefono}</a>
                        </p>
                        {p.cliente_email && (
                          <p>
                            <a href={`mailto:${p.cliente_email}`} className="underline-offset-4 hover:underline">{p.cliente_email}</a>
                          </p>
                        )}
                      </div>
                      <div>
                        <p className={subtitulo}>Entrega</p>
                        <p>{p.entrega === "envio" ? `Envío a domicilio · ${p.direccion ?? ""}` : "Recojo en tienda"}</p>
                      </div>
                      <div>
                        <p className={subtitulo}>Pago</p>
                        <p>{p.metodo_pago === "contraentrega" ? "Contra entrega (paga al recibir)" : "Transferencia"}</p>
                        <p className="text-xs text-muted">
                          {p.stock_descontado
                            ? "El stock de este pedido ya se descontó."
                            : "El stock se descuenta al marcarlo como Pagado."}
                        </p>
                      </div>
                      {p.notas_cliente && (
                        <div>
                          <p className={subtitulo}>Nota del cliente</p>
                          <p className="rounded-md bg-foreground/5 px-3 py-2">{p.notas_cliente}</p>
                        </div>
                      )}
                      <div>
                        <p className={subtitulo}>Cambiar estado</p>
                        <div className="flex flex-wrap gap-2">
                          {ESTADOS.map((e) => (
                            <button
                              key={e}
                              disabled={guardando === p.id}
                              onClick={() => p.estado !== e && actualizar(p, { estado: e })}
                              aria-pressed={p.estado === e}
                              className={`rounded-md border px-3 py-2 text-sm transition-colors disabled:opacity-50 ${
                                p.estado === e ? "border-foreground bg-foreground text-background" : "border-line text-muted hover:border-foreground hover:text-foreground"
                              }`}
                            >
                              {ETIQUETA_ESTADO[e]}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-5">
                      <div>
                        <p className={subtitulo}>Prendas</p>
                        <ul className="divide-y divide-line rounded-md border border-line text-sm">
                          {p.pedido_items.map((i) => (
                            <li key={i.id} className="flex items-baseline justify-between gap-3 px-3 py-2.5">
                              <span>
                                {i.cantidad} × {i.nombre} <span className="text-muted">· talla {i.talla}</span>
                                {Number(i.descuento) > 0 && <span className="text-muted"> · look −{Math.round(Number(i.descuento) * 100)}%</span>}
                              </span>
                              <span className="tabular-nums">{dinero(precioItem(i) * i.cantidad)}</span>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-3 flex items-baseline justify-between">
                          <span className="text-sm text-muted">
                            Total{Number(p.subtotal) > Number(p.total) ? ` (ahorro ${dinero(Number(p.subtotal) - Number(p.total))})` : ""}
                          </span>
                          <span className="font-serif text-3xl leading-none">{dinero(p.total)}</span>
                        </div>
                      </div>

                      <div>
                        <label htmlFor={`notas-${p.id}`} className={`${subtitulo} block`}>
                          Notas internas
                        </label>
                        <textarea
                          id={`notas-${p.id}`}
                          rows={3}
                          className={campo}
                          placeholder="Solo las ves tú. Ej. “Pagó por transferencia”."
                          value={notas[p.id] ?? p.notas_admin ?? ""}
                          onChange={(e) => setNotas((n) => ({ ...n, [p.id]: e.target.value }))}
                        />
                        <button
                          disabled={guardando === p.id || (notas[p.id] ?? p.notas_admin ?? "") === (p.notas_admin ?? "")}
                          onClick={() => actualizar(p, { notas_admin: (notas[p.id] ?? "").trim() || null })}
                          className="mt-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-fg transition-opacity disabled:opacity-40"
                        >
                          Guardar notas
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
