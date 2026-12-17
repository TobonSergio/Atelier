"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Drawer } from "vaul";
import { getSupabase } from "@/lib/supabase/client";
import { useSesion } from "@/lib/sesion";
import { ETIQUETA_ESTADO, type Pedido } from "@/lib/pedidos";
import { rutaAdmin } from "@/lib/rutas";

const campo =
  "w-full border border-line bg-transparent px-4 py-3 text-base outline-none focus:border-foreground md:text-sm";
const etiqueta = "mb-2 block text-[11px] uppercase tracking-[0.22em] text-muted";

const dinero = (n: number) =>
  `$${Number(n).toLocaleString("es", { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 })}`;

const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });

/** Traduce los errores de Supabase Auth a mensajes claros. */
function mensajeAuth(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return "Correo o contraseña incorrectos.";
  if (/already registered|already been registered/i.test(msg)) return "Ya existe una cuenta con ese correo. Prueba a entrar.";
  if (/password/i.test(msg) && /(least|short|weak)/i.test(msg)) return "La contraseña debe tener al menos 6 caracteres.";
  if (/not confirmed/i.test(msg)) return "Confirma tu correo antes de entrar. Te enviamos un enlace al registrarte.";
  if (/rate limit|too many/i.test(msg)) return "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
  if (/signups? (not allowed|are disabled)|signup is disabled/i.test(msg)) return "Crear cuentas está desactivado por ahora.";
  return "No pudimos completar la acción. Inténtalo de nuevo.";
}

/** Botón de la cabecera: "Entrar" o el nombre del cliente. Abre el cajón de cuenta. */
export function BotonCuenta({ className = "" }: { className?: string }) {
  const [abierto, setAbierto] = useState(false);
  const sesion = useSesion();
  const nombre = sesion.usuario?.nombre.split(" ")[0] || (sesion.usuario ? "Mi cuenta" : "Entrar");

  return (
    <Drawer.Root open={abierto} onOpenChange={setAbierto} direction="right">
      <button
        onClick={() => setAbierto(true)}
        aria-label={sesion.usuario ? "Abrir mi cuenta" : "Entrar o crear cuenta"}
        className={`-m-2 flex items-center gap-2 p-2 text-[11px] uppercase tracking-[0.22em] transition-opacity hover:opacity-60 ${className}`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20a7 7 0 0 1 14 0" strokeLinecap="round" />
        </svg>
        <span className="hidden max-w-24 truncate sm:inline">{sesion.cargando ? "Cuenta" : nombre}</span>
      </button>

      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[70] bg-foreground/30 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed inset-y-0 right-0 z-[71] flex w-[min(92vw,420px)] flex-col border-l border-line bg-background outline-none">
          <header className="flex items-start justify-between border-b border-line/70 px-6 py-6">
            <div>
              <Drawer.Title className="font-serif text-3xl font-medium leading-none">
                {sesion.usuario ? "Mi cuenta" : "Tu cuenta"}
              </Drawer.Title>
              <Drawer.Description className="mt-2 text-xs text-muted">
                {sesion.usuario
                  ? sesion.usuario.email
                  : "Opcional: comprar no necesita cuenta. Con ella guardas tus datos y ves tus pedidos."}
              </Drawer.Description>
            </div>
            <Drawer.Close
              aria-label="Cerrar"
              className="text-[11px] uppercase tracking-[0.22em] transition-opacity hover:opacity-60"
            >
              Cerrar ✕
            </Drawer.Close>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {sesion.cargando ? (
              <p className="px-6 py-8 text-sm text-muted">Cargando…</p>
            ) : sesion.usuario ? (
              <Dentro esAdmin={sesion.esAdmin} usuarioId={sesion.usuario.id} cerrar={() => setAbierto(false)} />
            ) : (
              <Formulario cerrar={() => setAbierto(false)} />
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** Entrar / Crear cuenta. Si quien entra es administrador, lo lleva directo al panel. */
function Formulario({ cerrar }: { cerrar: () => void }) {
  const router = useRouter();
  const [modo, setModo] = useState<"entrar" | "crear">("entrar");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cambiarModo = (m: "entrar" | "crear") => {
    setModo(m);
    setError(null);
    setAviso(null);
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAviso(null);
    if (modo === "crear" && nombre.trim().length < 2) return setError("Escribe tu nombre.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("El correo no es válido.");
    if (password.length < 6) return setError("La contraseña debe tener al menos 6 caracteres.");

    setEnviando(true);
    const sb = getSupabase();
    try {
      if (modo === "crear") {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { nombre: nombre.trim() } },
        });
        if (error) return setError(mensajeAuth(error.message));
        // Con "confirmar correo" activo en Supabase no hay sesión hasta que el cliente confirma.
        if (!data.session) {
          setAviso("Casi listo: te enviamos un correo para confirmar tu cuenta. Después vuelve aquí y entra.");
          setModo("entrar");
        }
        return;
      }

      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return setError(mensajeAuth(error.message));
      const { data: fila } = await sb.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (fila) {
        cerrar();
        router.push(rutaAdmin("panel"));
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-5 px-6 py-6">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de acceso">
        {(["entrar", "crear"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={modo === m}
            onClick={() => cambiarModo(m)}
            className={`border px-3 py-3 text-xs transition-colors ${
              modo === m ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground"
            }`}
          >
            {m === "entrar" ? "Entrar" : "Crear cuenta"}
          </button>
        ))}
      </div>

      {modo === "crear" && (
        <div>
          <label htmlFor="cu-nombre" className={etiqueta}>Nombre</label>
          <input id="cu-nombre" autoComplete="name" className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
      )}
      <div>
        <label htmlFor="cu-email" className={etiqueta}>Correo</label>
        <input id="cu-email" type="email" autoComplete="email" className={campo} value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label htmlFor="cu-pass" className={etiqueta}>Contraseña</label>
        <input
          id="cu-pass"
          type="password"
          autoComplete={modo === "entrar" ? "current-password" : "new-password"}
          className={campo}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {modo === "crear" && <p className="mt-2 text-xs text-muted">Mínimo 6 caracteres.</p>}
      </div>

      <div aria-live="polite" className="min-h-5 text-sm">
        {error && <p className="text-red-500">{error}</p>}
        {aviso && <p className="text-accent">{aviso}</p>}
      </div>

      <button
        type="submit"
        disabled={enviando}
        className="w-full bg-accent py-4 text-[11px] uppercase tracking-[0.28em] text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {enviando ? "Un momento…" : modo === "entrar" ? "Entrar" : "Crear mi cuenta"}
      </button>
      <p className="text-xs leading-relaxed text-muted">
        {modo === "entrar"
          ? "Si administras la tienda, entra aquí con tu cuenta y verás el acceso al panel."
          : "Tus datos solo se usan para tus pedidos."}
      </p>
    </form>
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
