"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { URL_TIENDA, rutaAdmin } from "@/lib/rutas";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import type { Prenda } from "@/lib/prendas";
import BotonTema from "@/components/BotonTema";
import PanelLooks from "./PanelLooks";
import PanelPedidos from "./PanelPedidos";
import PanelPrendas from "./PanelPrendas";
import { IconoLooks, IconoPedidos, IconoPrendas, IconoSalir, IconoSitio } from "./Iconos";

type Pestana = "pedidos" | "prendas" | "looks";

const SECCIONES: { id: Pestana; nombre: string; descripcion: string; icono: (p: { className?: string }) => ReactNode }[] = [
  { id: "pedidos", nombre: "Pedidos", descripcion: "Revisa lo que han pedido tus clientes y avanza cada pedido.", icono: IconoPedidos },
  { id: "prendas", nombre: "Prendas", descripcion: "Sube, edita y publica las prendas de tu tienda.", icono: IconoPrendas },
  { id: "looks", nombre: "Looks", descripcion: "Arma los looks del Runway con tus prendas.", icono: IconoLooks },
];

export default function Panel() {
  const router = useRouter();
  const [estado, setEstado] = useState<"cargando" | "no-admin" | "ok">("cargando");
  const [email, setEmail] = useState("");
  const [lista, setLista] = useState<Prenda[]>([]);
  const [pestana, setPestana] = useState<Pestana>("pedidos");
  const [pendientes, setPendientes] = useState(0);

  const recargar = useCallback(async () => {
    const { data } = await getSupabase().from("prendas").select("*").order("orden", { ascending: true });
    setLista((data as Prenda[]) ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      const { data } = await sb.auth.getUser();
      if (!data.user) return router.replace(rutaAdmin("login"));
      setEmail(data.user.email ?? "");
      const { data: fila } = await sb.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (!fila) return setEstado("no-admin");
      setEstado("ok");
      recargar();
      const { count } = await sb.from("pedidos").select("id", { count: "exact", head: true }).eq("estado", "pendiente");
      setPendientes(count ?? 0);
    })();
  }, [router, recargar]);

  const salir = async () => {
    await getSupabase().auth.signOut();
    router.replace(rutaAdmin("login"));
  };

  if (estado === "cargando") return <main className="p-12 text-sm text-muted">Cargando…</main>;
  if (estado === "no-admin")
    return (
      <main className="mx-auto max-w-md space-y-4 p-12">
        <h1 className="font-serif text-3xl">Sin permisos</h1>
        <p className="text-sm text-muted">
          La cuenta {email} no está registrada como administradora. Añádela en la tabla <code>admins</code> de Supabase.
        </p>
        <button onClick={salir} className="rounded-md border border-line px-4 py-2 text-sm hover:border-foreground">
          Cerrar sesión
        </button>
      </main>
    );

  const actual = SECCIONES.find((s) => s.id === pestana)!;

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      {/* Barra lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-superficie p-5 md:flex">
        <Link href={URL_TIENDA} className="font-serif text-3xl leading-none tracking-[0.08em]">
          ATELIER
        </Link>
        <p className="mt-1.5 text-sm text-muted">Administración</p>

        <nav className="mt-9 flex flex-col gap-1" aria-label="Secciones del panel">
          {SECCIONES.map((s) => {
            const Icono = s.icono;
            const activa = pestana === s.id;
            return (
              <button
                key={s.id}
                onClick={() => setPestana(s.id)}
                aria-current={activa ? "page" : undefined}
                className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm transition-colors ${
                  activa ? "bg-foreground text-background" : "text-muted hover:bg-foreground/8 hover:text-foreground"
                }`}
              >
                <Icono />
                <span className="flex-1">{s.nombre}</span>
                {s.id === "pedidos" && pendientes > 0 && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-fg">{pendientes}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-1 border-t border-line pt-4 text-sm">
          <Link href={URL_TIENDA} className="flex items-center gap-3 rounded-md px-3 py-2 text-muted transition-colors hover:text-foreground">
            <IconoSitio width={18} height={18} /> Ver la tienda
          </Link>
          <button onClick={salir} className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-muted transition-colors hover:text-foreground">
            <IconoSalir width={18} height={18} /> Cerrar sesión
          </button>
          <div className="flex items-center justify-between gap-2 px-3 pt-3">
            <p className="min-w-0 truncate text-xs text-muted" title={email}>
              {email}
            </p>
            <BotonTema />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Cabecera (celular) */}
        <header className="flex items-center justify-between border-b border-line px-5 py-3 md:hidden">
          <Link href={URL_TIENDA} className="font-serif text-2xl tracking-[0.08em]">
            ATELIER
          </Link>
          <div className="flex items-center gap-1">
            <BotonTema />
            <Link href={URL_TIENDA} aria-label="Ver la tienda" className="rounded-md p-2 text-muted">
              <IconoSitio width={20} height={20} />
            </Link>
            <button onClick={salir} aria-label="Cerrar sesión" className="rounded-md p-2 text-muted">
              <IconoSalir width={20} height={20} />
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-5 pb-28 pt-7 md:px-10 md:pb-12 md:pt-10">
          <div className="mb-7">
            <h1 className="font-serif text-4xl leading-none md:text-5xl">{actual.nombre}</h1>
            <p className="mt-3 max-w-xl text-sm text-muted">{actual.descripcion}</p>
          </div>

          {pestana === "pedidos" ? <PanelPedidos /> : pestana === "looks" ? <PanelLooks prendas={lista} /> : <PanelPrendas lista={lista} recargar={recargar} />}
        </main>
      </div>

      {/* Barra inferior (celular) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-line bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Secciones del panel"
      >
        {SECCIONES.map((s) => {
          const Icono = s.icono;
          const activa = pestana === s.id;
          return (
            <button
              key={s.id}
              onClick={() => setPestana(s.id)}
              aria-current={activa ? "page" : undefined}
              className={`relative flex flex-col items-center gap-1 py-2.5 text-xs transition-colors ${activa ? "text-foreground" : "text-muted"}`}
            >
              <span className="relative">
                <Icono />
                {s.id === "pedidos" && pendientes > 0 && <span className="absolute -right-1.5 -top-1 size-2.5 rounded-full bg-accent" />}
              </span>
              {s.nombre}
              {activa && <span className="absolute inset-x-6 top-0 h-0.5 bg-accent" />}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
