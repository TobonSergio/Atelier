"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Drawer } from "vaul";
import { getSupabase } from "@/lib/supabase/client";
import { useSesion } from "@/lib/sesion";
import { ETIQUETA_ESTADO, type Pedido } from "@/lib/pedidos";

const dinero = (n: number) =>
  `$${Number(n).toLocaleString("es", { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 })}`;

const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });

const iconoCuenta = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20a7 7 0 0 1 14 0" strokeLinecap="round" />
  </svg>
);

/**
 * Botón de la cabecera. Sin sesión lleva a la página de acceso (/entrar);
 * con sesión abre el cajón con "Mis pedidos" (cliente) o el acceso al panel (admin).
 */
export function BotonCuenta({ className = "" }: { className?: string }) {
  const [abierto, setAbierto] = useState(false);
  const sesion = useSesion();
  const clases = `-m-2 flex items-center gap-2 p-2 text-[11px] uppercase tracking-[0.22em] transition-opacity hover:opacity-60 ${className}`;

  if (!sesion.usuario) {
    return (
      <Link href="/entrar" aria-label="Entrar o crear cuenta" className={clases}>
        {iconoCuenta}
        <span className="hidden sm:inline">{sesion.cargando ? "Cuenta" : "Entrar"}</span>
      </Link>
    );
  }

  const nombre = sesion.usuario.nombre.split(" ")[0] || "Mi cuenta";

  return (
    <Drawer.Root open={abierto} onOpenChange={setAbierto} direction="right">
      <button onClick={() => setAbierto(true)} aria-label="Abrir mi cuenta" className={clases}>
        {iconoCuenta}
        <span className="hidden max-w-24 truncate sm:inline">{nombre}</span>
      </button>

      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[70] bg-foreground/30 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed inset-y-0 right-0 z-[71] flex w-[min(92vw,420px)] flex-col border-l border-line bg-background outline-none">
          <header className="flex items-start justify-between border-b border-line/70 px-6 py-6">
            <div>
              <Drawer.Title className="font-serif text-3xl font-medium leading-none">Mi cuenta</Drawer.Title>
              <Drawer.Description className="mt-2 text-xs text-muted">{sesion.usuario.email}</Drawer.Description>
            </div>
            <Drawer.Close
              aria-label="Cerrar"
              className="text-[11px] uppercase tracking-[0.22em] transition-opacity hover:opacity-60"
            >
              Cerrar ✕
            </Drawer.Close>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <Dentro esAdmin={sesion.esAdmin} usuarioId={sesion.usuario.id} cerrar={() => setAbierto(false)} />
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** Contenido con sesión iniciada: acceso al panel (admin) o pedidos (cliente). */
function Dentro({ esAdmin, usuarioId, cerrar }: { esAdmin: boolean; usuarioId: string; cerrar: () => void }) {
  const router = useRouter();

  const salir = async () => {
    await getSupabase().auth.signOut();
    cerrar();
    router.refresh();
  };

  return (
    <div className="space-y-8 px-6 py-6">
      {esAdmin && (
        <section className="border border-line p-4">
          <p className="font-medium">Administrador</p>
          <p className="mt-1 text-sm text-muted">Gestiona prendas, looks y pedidos de la tienda.</p>
          <Link
            href="/admin"
            onClick={cerrar}
            className="mt-4 block bg-accent py-3.5 text-center text-[11px] uppercase tracking-[0.28em] text-accent-fg transition-opacity hover:opacity-90"
          >
            Ir al panel
          </Link>
        </section>
      )}

      {!esAdmin && <MisPedidos usuarioId={usuarioId} />}

      <button
        onClick={salir}
        className="text-[11px] uppercase tracking-[0.22em] text-muted underline-offset-4 hover:text-foreground hover:underline"
      >
        Cerrar sesión
      </button>
    </div>
  );
}

type Carga = { estado: "cargando" } | { estado: "error" } | { estado: "ok"; pedidos: Pedido[] };

function MisPedidos({ usuarioId }: { usuarioId: string }) {
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" });

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data, error } = await getSupabase()
        .from("pedidos")
        .select("*, pedido_items(*)")
        .eq("user_id", usuarioId)
        .order("created_at", { ascending: false });
      if (!vivo) return;
      setCarga(error ? { estado: "error" } : { estado: "ok", pedidos: (data ?? []) as Pedido[] });
    })();
    return () => {
      vivo = false;
    };
  }, [usuarioId]);

  return (
    <section>
      <h3 className="font-serif text-2xl">Mis pedidos</h3>
      {carga.estado === "cargando" && <p className="mt-3 text-sm text-muted">Cargando…</p>}
      {carga.estado === "error" && (
        <p className="mt-3 text-sm text-muted">No pudimos cargar tus pedidos ahora. Inténtalo más tarde.</p>
      )}
      {carga.estado === "ok" && carga.pedidos.length === 0 && (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Aún no tienes pedidos. Los que hagas con esta cuenta aparecerán aquí.
        </p>
      )}
      {carga.estado === "ok" && carga.pedidos.length > 0 && (
        <ul className="mt-4 space-y-3">
          {carga.pedidos.map((p) => (
            <li key={p.id} className="border border-line p-4 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-serif text-xl">#{p.numero}</span>
                <span className="rounded-full border border-line px-2.5 py-0.5 text-xs">{ETIQUETA_ESTADO[p.estado]}</span>
              </div>
              <p className="mt-1 text-xs text-muted">{fecha(p.created_at)}</p>
              <ul className="mt-3 space-y-1 text-muted">
                {p.pedido_items.map((i) => (
                  <li key={i.id}>
                    {i.cantidad} × {i.nombre} · talla {i.talla}
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex justify-between font-medium">
                <span>Total</span>
                <span>{dinero(p.total)}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
