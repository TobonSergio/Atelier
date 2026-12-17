"use client";

import { useState } from "react";
import { z } from "zod";
import { useCarrito } from "@/lib/carrito";
import { useSesion } from "@/lib/sesion";
import { crearPedido, type DatosCliente, type MetodoPago } from "@/lib/pedidos";
import { EJEMPLO, PAGO } from "@/lib/marca";

const esquema = z
  .object({
    nombre: z.string().trim().min(2, "Escribe tu nombre."),
    telefono: z.string().trim().min(6, "Escribe un teléfono de contacto."),
    email: z.string().trim().refine((v) => v === "" || /^\S+@\S+\.\S+$/.test(v), "El correo no es válido."),
    entrega: z.enum(["envio", "recojo"]),
    pago: z.enum(["transferencia", "contraentrega"]),
    direccion: z.string().trim(),
    notas: z.string().trim(),
  })
  .refine((d) => d.entrega === "recojo" || d.direccion.length >= 5, {
    path: ["direccion"],
    message: "Escribe la dirección de entrega.",
  });

const campo = "w-full border border-line bg-transparent px-4 py-3 text-base outline-none focus:border-foreground md:text-sm";
const etiqueta = "mb-2 block text-[11px] uppercase tracking-[0.22em] text-muted";

const dinero = (n: number) =>
  `$${n.toLocaleString("es", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

const inicial: DatosCliente = {
  nombre: "",
  telefono: "",
  email: "",
  entrega: "envio",
  direccion: "",
  notas: "",
  pago: "transferencia",
};

/**
 * Paso de datos del cliente dentro de la bolsa. Registra el pedido en Supabase
 * (el pago se coordina con la tienda) y muestra la confirmación con su número.
 */
export default function Checkout({ onVolver, onCerrar }: { onVolver: () => void; onCerrar: () => void }) {
  const { lineas, total, vaciar } = useCarrito();
  const { usuario } = useSesion();
  // Si hay sesión, nombre y correo salen de la cuenta; lo que el cliente escriba tiene prioridad.
  const [editados, setEditados] = useState<Partial<DatosCliente>>({});
  const datos: DatosCliente = {
    ...inicial,
    nombre: usuario?.nombre ?? "",
    email: usuario?.email ?? "",
    ...editados,
  };
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<{ numero: number; total: number; pago: MetodoPago } | null>(null);

  const cambiar = <K extends keyof DatosCliente>(k: K, v: DatosCliente[K]) => setEditados((d) => ({ ...d, [k]: v }));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = esquema.safeParse(datos);
    if (!r.success) {
      setError(r.error.issues[0]?.message ?? "Revisa los datos.");
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      const pedido = await crearPedido(r.data, lineas);
      vaciar();
      setListo({ ...pedido, pago: r.data.pago });
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "No pudimos registrar tu pedido. Inténtalo de nuevo en unos minutos.",
      );
    } finally {
      setEnviando(false);
    }
  };

  if (listo) {
    const pago = PAGO[listo.pago];
    return (
      <div className="flex h-full flex-col items-center justify-center gap-5 overflow-y-auto px-8 py-6 text-center">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Pedido recibido</p>
        <p className="font-serif text-6xl leading-none">#{listo.numero}</p>
        <p className="max-w-xs text-sm leading-relaxed text-muted">
          Total {dinero(listo.total)}. Guarda tu número de pedido: lo necesitas para el pago.
        </p>
        <div className="w-full max-w-xs border border-line px-4 py-4 text-left text-sm">
          <p className="font-medium">Cómo pagar: {pago.etiqueta.toLowerCase()}</p>
          {pago.datos.length > 0 && (
            <dl className="mt-3 space-y-1.5">
              {pago.datos.map((d) => (
                <div key={d.etiqueta} className="flex justify-between gap-4">
                  <dt className="text-muted">{d.etiqueta}</dt>
                  <dd className="text-right">{d.valor}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-3 text-xs leading-relaxed text-muted">{pago.comprobante}</p>
          {EJEMPLO && <p className="mt-2 text-xs text-accent">Datos de ejemplo: cámbialos en src/lib/marca.ts.</p>}
        </div>
        <button
          onClick={onCerrar}
          className="mt-2 bg-accent px-8 py-4 text-[11px] uppercase tracking-[0.28em] text-accent-fg transition-opacity hover:opacity-90"
        >
          Seguir explorando
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <button type="button" onClick={onVolver} className="text-[11px] uppercase tracking-[0.22em] text-muted hover:text-foreground">
          ← Volver a la bolsa
        </button>
        <h3 className="font-serif text-2xl">Tus datos</h3>

        <div>
          <label htmlFor="ck-nombre" className={etiqueta}>Nombre</label>
          <input id="ck-nombre" autoComplete="name" className={campo} value={datos.nombre} onChange={(e) => cambiar("nombre", e.target.value)} />
        </div>
        <div>
          <label htmlFor="ck-tel" className={etiqueta}>Teléfono</label>
          <input id="ck-tel" type="tel" autoComplete="tel" inputMode="tel" className={campo} value={datos.telefono} onChange={(e) => cambiar("telefono", e.target.value)} />
        </div>
        <div>
          <label htmlFor="ck-email" className={etiqueta}>Correo (opcional)</label>
          <input id="ck-email" type="email" autoComplete="email" className={campo} value={datos.email} onChange={(e) => cambiar("email", e.target.value)} />
        </div>

        <fieldset>
          <legend className={etiqueta}>Entrega</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["envio", "recojo"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={datos.entrega === v}
                onClick={() => cambiar("entrega", v)}
                className={`border px-3 py-3 text-xs transition-colors ${
                  datos.entrega === v ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground"
                }`}
              >
                {v === "envio" ? "Envío a domicilio" : "Recojo en tienda"}
              </button>
            ))}
          </div>
        </fieldset>

        {datos.entrega === "envio" && (
          <div>
            <label htmlFor="ck-dir" className={etiqueta}>Dirección</label>
            <input id="ck-dir" autoComplete="street-address" className={campo} value={datos.direccion} onChange={(e) => cambiar("direccion", e.target.value)} />
          </div>
        )}

        <fieldset>
          <legend className={etiqueta}>Pago</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["transferencia", "contraentrega"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={datos.pago === v}
                onClick={() => cambiar("pago", v)}
                className={`border px-3 py-3 text-xs transition-colors ${
                  datos.pago === v ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground"
                }`}
              >
                {PAGO[v].etiqueta}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">{PAGO[datos.pago].detalle}</p>
        </fieldset>

        <div>
          <label htmlFor="ck-notas" className={etiqueta}>Notas (opcional)</label>
          <textarea id="ck-notas" rows={2} className={campo} value={datos.notas} onChange={(e) => cambiar("notas", e.target.value)} />
        </div>
      </div>

      <footer className="border-t border-line/70 px-6 py-5">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-[11px] uppercase tracking-[0.22em] text-muted">Total</span>
          <span className="font-serif text-3xl font-medium">{dinero(total)}</span>
        </div>
        <button
          type="submit"
          disabled={enviando}
          className="w-full bg-accent py-4 text-[11px] uppercase tracking-[0.28em] text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {enviando ? "Enviando…" : "Confirmar pedido"}
        </button>
        <p className="mt-3 min-h-8 text-xs leading-relaxed text-muted" aria-live="polite">
          {error ? <span className="text-red-500">{error}</span> : "Al confirmar verás cómo completar el pago. El stock se reserva cuando recibimos tu pago."}
        </p>
      </footer>
    </form>
  );
}
