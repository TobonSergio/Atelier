"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { Drawer } from "vaul";
import { z } from "zod";
import { getSupabase, imagenUrl } from "@/lib/supabase/client";
import { optimizar, quitarFondo, tieneTransparencia } from "@/lib/fotos";
import { colorDominante, paletaDesde } from "@/lib/color";
import { MAX_DESTACADAS, agotada, enOferta, tallaAgotada, unidades, type Prenda } from "@/lib/prendas";
import { IconoBuscar, IconoCerrar, IconoLapiz, IconoMas, IconoOk, IconoPapelera, IconoSubir } from "./Iconos";

const esquema = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre de la prenda."),
  precio: z.number({ error: "Escribe un precio." }).min(0, "El precio no es válido."),
  descripcion: z.string().trim(),
  caracteristicas: z.array(z.string()),
  tallas: z.array(z.string()).min(1, "Elige al menos una talla."),
  orden: z.number().int(),
  publicado: z.boolean(),
  destacada: z.boolean(),
  precio_antes: z.number().nullable(),
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const TALLAS_BASE = ["XS", "S", "M", "L", "XL", "XXL"];
// La foto original puede ser grande: se recorta y se reduce en el navegador antes de subirla.
const MAX_FOTO = 25 * 1024 * 1024;

type Foto = { file: File; url: string; original?: File } | null;
type Trabajo = { lado: "frente" | "espalda"; texto: string; fraccion?: number } | null;

type Form = {
  id?: string;
  slug?: string;
  nombre: string;
  precio: string;
  descripcion: string;
  caracteristicas: string;
  tallas: string[];
  orden: string;
  publicado: boolean;
  destacada: boolean;
  precio_antes: string;
  /** Unidades por talla como texto; vacío = sin control de stock para esa talla. */
  stock: Record<string, string>;
  imagen_frente: string | null;
  imagen_espalda: string | null;
};

const vacio: Form = {
  nombre: "",
  precio: "",
  descripcion: "",
  caracteristicas: "",
  tallas: ["S", "M", "L", "XL"],
  orden: "0",
  publicado: true,
  destacada: false,
  precio_antes: "",
  stock: {},
  imagen_frente: null,
  imagen_espalda: null,
};

const campo =
  "w-full rounded-md border border-line bg-background px-3.5 py-2.5 text-base outline-none transition-colors placeholder:text-muted/60 focus:border-foreground focus-visible:ring-2 focus-visible:ring-accent/40 md:text-sm";
const etiqueta = "mb-1.5 block text-sm font-medium";
const ayuda = "mt-1.5 text-xs text-muted";

const dinero = (n: number) =>
  `$${Number(n).toLocaleString("es", { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 })}`;

function nuevoSlug(nombre: string) {
  return `${slugify(nombre)}-${Date.now().toString(36).slice(-4)}`;
}

async function subirFoto(slug: string, lado: "frente" | "espalda", archivo: File) {
  const ext = (archivo.name.split(".").pop() || "png").toLowerCase();
  const ruta = `${slug}/${lado}-${Date.now()}.${ext}`;
  const { error } = await getSupabase().storage.from("prendas").upload(ruta, archivo, { contentType: archivo.type });
  if (error) throw new Error(`No se pudo subir la foto de ${lado}: ${error.message}`);
  return ruta;
}

type Filtro = "todas" | "publicadas" | "ocultas";

/** Pestaña "Prendas": catálogo en tarjetas y formulario en un panel lateral. */
export default function PanelPrendas({ lista, recargar }: { lista: Prenda[]; recargar: () => Promise<void> }) {
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState<Form>(vacio);
  const [frente, setFrente] = useState<Foto>(null);
  const [espalda, setEspalda] = useState<Foto>(null);
  const [trabajo, setTrabajo] = useState<Trabajo>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [aBorrar, setABorrar] = useState<Prenda | null>(null);
  const [otraTalla, setOtraTalla] = useState("");
  const avisoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mostrarAviso = (tipo: "ok" | "error", texto: string) => {
    setAviso({ tipo, texto });
    if (avisoTimer.current) clearTimeout(avisoTimer.current);
    avisoTimer.current = setTimeout(() => setAviso(null), 3500);
  };

  const soltar = (f: Foto) => f && URL.revokeObjectURL(f.url);

  /**
   * Prepara la foto antes de subirla: le quita el fondo (si no es ya transparente), recorta el espacio
   * vacío y la convierte a WebP. Con `recortar: false` solo la optimiza (para conservar la foto tal cual).
   */
  const elegirFoto = async (lado: "frente" | "espalda", file: File | undefined, recortar = true) => {
    if (!file || trabajo) return;
    if (!file.type.startsWith("image/")) return setError("Elige una imagen (PNG, WebP o JPG).");
    if (file.size > MAX_FOTO) return setError("La foto pesa más de 25 MB. Prueba con una más ligera.");
    setError(null);
    try {
      setTrabajo({ lado, texto: "Preparando la foto…" });
      const base = slugify(form.nombre) || "prenda";
      let origen: Blob = file;
      if (recortar && !(await tieneTransparencia(file))) {
        origen = await quitarFondo(file, (texto, fraccion) => setTrabajo({ lado, texto, fraccion }));
      }
      setTrabajo({ lado, texto: "Optimizando…" });
      const lista = await optimizar(origen, `${base}-${lado}`);
      const nueva = { file: lista, url: URL.createObjectURL(lista), original: file };
      if (lado === "frente") {
        soltar(frente);
        setFrente(nueva);
      } else {
        soltar(espalda);
        setEspalda(nueva);
      }
    } catch (e) {
      setError(`No se pudo preparar la foto: ${e instanceof Error ? e.message : "error desconocido"}. Prueba con otra imagen o sube una que ya tenga el fondo transparente.`);
    } finally {
      setTrabajo(null);
    }
  };

  const abrirNueva = () => {
    soltar(frente);
    soltar(espalda);
    setFrente(null);
    setEspalda(null);
    setError(null);
    setOtraTalla("");
    setForm({ ...vacio, orden: String(lista.length ? Math.max(...lista.map((p) => p.orden)) + 1 : 0) });
    setAbierto(true);
  };

  const abrirEditar = (p: Prenda) => {
    soltar(frente);
    soltar(espalda);
    setFrente(null);
    setEspalda(null);
    setError(null);
    setOtraTalla("");
    setForm({
      id: p.id,
      slug: p.slug,
      nombre: p.nombre,
      precio: String(p.precio),
      descripcion: p.descripcion,
      caracteristicas: p.caracteristicas.join("\n"),
      tallas: p.tallas,
      orden: String(p.orden),
      publicado: p.publicado,
      destacada: !!p.destacada,
      precio_antes: p.precio_antes != null ? String(p.precio_antes) : "",
      stock: Object.fromEntries(Object.entries(p.stock ?? {}).map(([t, n]) => [t, String(n)])),
      imagen_frente: p.imagen_frente,
      imagen_espalda: p.imagen_espalda,
    });
    setAbierto(true);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = esquema.safeParse({
      nombre: form.nombre,
      precio: form.precio === "" ? undefined : Number(form.precio),
      descripcion: form.descripcion,
      caracteristicas: form.caracteristicas.split("\n").map((s) => s.trim()).filter(Boolean),
      tallas: form.tallas,
      orden: Number(form.orden || 0),
      publicado: form.publicado,
      destacada: form.destacada,
      precio_antes: form.precio_antes === "" ? null : Number(form.precio_antes),
    });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    if (parsed.data.destacada && destacadasOtras >= MAX_DESTACADAS)
      return setError(`Solo puede haber ${MAX_DESTACADAS} prendas destacadas. Quita una antes de añadir otra.`);
    if (parsed.data.precio_antes !== null && parsed.data.precio_antes <= parsed.data.precio)
      return setError("El precio de antes debe ser mayor que el precio actual para que sea una oferta.");
    if (!form.id && !frente) return setError("Sube la foto de frente para poder crear la prenda.");

    // Solo se guardan las tallas elegidas que tienen una cantidad escrita.
    const stock: Record<string, number> = {};
    for (const t of parsed.data.tallas) {
      const texto = (form.stock[t] ?? "").trim();
      if (texto === "") continue;
      const n = Number(texto);
      if (!Number.isInteger(n) || n < 0) return setError(`Las unidades de la talla ${t} deben ser un número entero (0 o más).`);
      stock[t] = n;
    }

    setGuardando(true);
    try {
      const slug = form.slug || nuevoSlug(parsed.data.nombre);
      const imagen_frente = frente ? await subirFoto(slug, "frente", frente.file) : form.imagen_frente;
      const imagen_espalda = espalda ? await subirFoto(slug, "espalda", espalda.file) : form.imagen_espalda;
      const fila = { ...parsed.data, stock, slug, imagen_frente, imagen_espalda };
      const sb = getSupabase();
      const { error } = form.id ? await sb.from("prendas").update(fila).eq("id", form.id) : await sb.from("prendas").insert(fila);
      if (error)
        throw new Error(
          /destacada|precio_antes/i.test(error.message)
            ? "Falta activar las prendas destacadas. Ejecuta supabase/migrations/0004_destacadas.sql en Supabase > SQL Editor."
            : /stock/i.test(error.message)
              ? "Falta activar el inventario. Ejecuta supabase/migrations/0005_inventario_y_pago.sql en Supabase > SQL Editor."
              : error.message,
        );
      mostrarAviso("ok", form.id ? "Cambios guardados." : "Prenda creada.");
      setAbierto(false);
      await recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar. Inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  const alternarPublicada = async (p: Prenda) => {
    const { error } = await getSupabase().from("prendas").update({ publicado: !p.publicado }).eq("id", p.id);
    if (error) return mostrarAviso("error", error.message);
    mostrarAviso("ok", p.publicado ? `"${p.nombre}" ahora está oculta.` : `"${p.nombre}" ya está publicada.`);
    await recargar();
  };

  const borrar = async () => {
    if (!aBorrar) return;
    const p = aBorrar;
    const sb = getSupabase();
    const rutas = [p.imagen_frente, p.imagen_espalda].filter((r): r is string => !!r && !r.startsWith("/") && !r.startsWith("http"));
    if (rutas.length) await sb.storage.from("prendas").remove(rutas);
    const { error } = await sb.from("prendas").delete().eq("id", p.id);
    setABorrar(null);
    if (error) return mostrarAviso("error", error.message);
    mostrarAviso("ok", `"${p.nombre}" se borró.`);
    await recargar();
  };

  const alternarTalla = (t: string) =>
    setForm((f) => ({ ...f, tallas: f.tallas.includes(t) ? f.tallas.filter((x) => x !== t) : [...f.tallas, t] }));

  const anadirTalla = () => {
    const t = otraTalla.trim().toUpperCase();
    if (!t) return;
    setForm((f) => (f.tallas.includes(t) ? f : { ...f, tallas: [...f.tallas, t] }));
    setOtraTalla("");
  };

  const conteo = useMemo(
    () => ({
      todas: lista.length,
      publicadas: lista.filter((p) => p.publicado).length,
      ocultas: lista.filter((p) => !p.publicado).length,
    }),
    [lista],
  );

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return lista.filter(
      (p) =>
        (filtro === "todas" || (filtro === "publicadas" ? p.publicado : !p.publicado)) &&
        (!q || p.nombre.toLowerCase().includes(q)),
    );
  }, [lista, busqueda, filtro]);

  const destacadasOtras = lista.filter((p) => p.destacada && p.id !== form.id).length;
  const totalDestacadas = lista.filter((p) => p.destacada).length;

  const tallasDisponibles = useMemo(
    () => [...TALLAS_BASE, ...form.tallas.filter((t) => !TALLAS_BASE.includes(t))],
    [form.tallas],
  );

  return (
    <div>
      {/* Barra de herramientas */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative order-1 min-w-0 flex-1 basis-40">
          <IconoBuscar width={18} height={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre"
            aria-label="Buscar prenda"
            className={`${campo} pl-10`}
          />
        </div>
        <div className="order-3 w-full sm:order-2 sm:w-auto">
          <div className="flex rounded-md border border-line p-0.5 text-sm" role="group" aria-label="Filtrar por estado">
            {(["todas", "publicadas", "ocultas"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                aria-pressed={filtro === f}
                className={`flex-1 whitespace-nowrap rounded px-3 py-1.5 capitalize transition-colors sm:flex-none ${
                  filtro === f ? "bg-foreground text-background" : "text-muted hover:text-foreground"
                }`}
              >
                {f} <span className="opacity-60">{conteo[f]}</span>
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={abrirNueva}
          aria-label="Nueva prenda"
          className="order-2 flex shrink-0 items-center gap-2 rounded-md bg-accent px-3.5 py-2.5 text-sm font-medium text-accent-fg transition-transform active:scale-[0.97] sm:order-3 sm:px-4"
        >
          <IconoMas width={18} height={18} />
          <span className="hidden sm:inline">Nueva prenda</span>
        </button>
      </div>

      {lista.length > 0 && (
        <p className="mb-5 text-sm text-muted">
          <span className={totalDestacadas > MAX_DESTACADAS ? "text-red-700 dark:text-red-400" : "text-foreground"}>
            {totalDestacadas} de {MAX_DESTACADAS}
          </span>{" "}
          prendas destacadas en el showroom.
          {totalDestacadas === 0 && " Si no marcas ninguna, el showroom muestra las primeras 10."}
        </p>
      )}

      {/* Catálogo */}
      {lista.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line px-6 py-16 text-center">
          <p className="font-serif text-3xl">Tu catálogo está vacío</p>
          <p className="mx-auto mt-3 max-w-sm text-sm text-muted">
            Sube la primera prenda y aparecerá en el showroom. Mientras no haya ninguna, la tienda muestra prendas de ejemplo.
          </p>
          <button onClick={abrirNueva} className="mt-6 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-fg">
            Subir la primera prenda
          </button>
        </div>
      ) : visibles.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted">Ninguna prenda coincide con tu búsqueda.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {visibles.map((p) => (
            <TarjetaPrenda key={p.id} prenda={p} onEditar={() => abrirEditar(p)} onBorrar={() => setABorrar(p)} onAlternar={() => alternarPublicada(p)} />
          ))}
        </ul>
      )}

      {/* Panel lateral con el formulario */}
      <Drawer.Root open={abierto} onOpenChange={setAbierto} direction="right">
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-[70] bg-foreground/30 backdrop-blur-[2px]" />
          <Drawer.Content className="fixed inset-y-0 right-0 z-[71] flex w-[min(100vw,540px)] flex-col border-l border-line bg-background outline-none">
            <form onSubmit={guardar} className="flex h-full min-h-0 flex-col">
              <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
                <div>
                  <Drawer.Title className="font-serif text-3xl leading-none">{form.id ? "Editar prenda" : "Nueva prenda"}</Drawer.Title>
                  <Drawer.Description className="mt-2 text-sm text-muted">
                    {form.id ? "Los cambios se ven en la tienda al guardar." : "Empieza por las fotos; son lo que más vende."}
                  </Drawer.Description>
                </div>
                <Drawer.Close type="button" aria-label="Cerrar" className="-mr-2 rounded-md p-2 text-muted transition-colors hover:text-foreground">
                  <IconoCerrar />
                </Drawer.Close>
              </div>

              <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6">
                <section>
                  <div className="grid grid-cols-2 gap-4">
                    <CasillaFoto titulo="Frente" obligatoria={!form.id} actual={form.imagen_frente} nueva={frente} trabajo={trabajo?.lado === "frente" ? trabajo : null} onFile={(f) => void elegirFoto("frente", f)} onOriginal={() => void elegirFoto("frente", frente?.original, false)} />
                    <CasillaFoto titulo="Espalda" actual={form.imagen_espalda} nueva={espalda} trabajo={trabajo?.lado === "espalda" ? trabajo : null} onFile={(f) => void elegirFoto("espalda", f)} onOriginal={() => void elegirFoto("espalda", espalda?.original, false)} />
                  </div>
                  <p className={ayuda}>Sube la foto tal cual: el fondo se quita solo y la imagen se ajusta. Mejor si la prenda está recta, centrada y sobre un fondo liso. Máximo 25 MB cada una.</p>
                </section>

                <section className="space-y-4">
                  <div>
                    <label htmlFor="p-nombre" className={etiqueta}>Nombre</label>
                    <input id="p-nombre" className={campo} placeholder="Ej. Camisa Sage" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="p-precio" className={etiqueta}>Precio</label>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted">$</span>
                        <input
                          id="p-precio"
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          className={`${campo} pl-7`}
                          value={form.precio}
                          onChange={(e) => setForm({ ...form, precio: e.target.value })}
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="p-antes" className={etiqueta}>Precio de antes</label>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted">$</span>
                        <input
                          id="p-antes"
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          placeholder="Opcional"
                          className={`${campo} pl-7`}
                          value={form.precio_antes}
                          onChange={(e) => setForm({ ...form, precio_antes: e.target.value })}
                        />
                      </div>
                    </div>
                    <p className={`${ayuda} col-span-2 -mt-2`}>
                      {form.precio_antes !== "" && Number(form.precio_antes) > Number(form.precio || 0)
                        ? "Está en oferta: se cobra el precio actual y el de antes se muestra tachado."
                        : "Para una oferta, pon aquí el precio normal. El campo Precio es el que se cobra."}
                    </p>
                  </div>
                  <div>
                    <label htmlFor="p-desc" className={etiqueta}>Descripción</label>
                    <textarea id="p-desc" rows={3} className={campo} placeholder="Cómo es la tela, cómo calza, para qué ocasión." value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="p-car" className={etiqueta}>Características</label>
                    <textarea
                      id="p-car"
                      rows={3}
                      className={campo}
                      placeholder={"Algodón lavado\nBolsillo en el pecho"}
                      value={form.caracteristicas}
                      onChange={(e) => setForm({ ...form, caracteristicas: e.target.value })}
                    />
                    <p className={ayuda}>Escribe una por línea. Salen como lista en la ficha de la prenda.</p>
                  </div>
                </section>

                <section>
                  <p className={etiqueta}>Tallas disponibles</p>
                  <div className="flex flex-wrap gap-2">
                    {tallasDisponibles.map((t) => {
                      const on = form.tallas.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => alternarTalla(t)}
                          aria-pressed={on}
                          className={`h-10 min-w-12 rounded-md border px-3 text-sm transition-colors ${
                            on ? "border-foreground bg-foreground text-background" : "border-line text-muted hover:border-foreground hover:text-foreground"
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                    <input
                      value={otraTalla}
                      onChange={(e) => setOtraTalla(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          anadirTalla();
                        }
                      }}
                      onBlur={anadirTalla}
                      placeholder="Otra"
                      aria-label="Añadir otra talla"
                      className="h-10 w-20 rounded-md border border-dashed border-line bg-transparent px-3 text-sm outline-none placeholder:text-muted/60 focus:border-foreground"
                    />
                  </div>
                </section>

                {form.tallas.length > 0 && (
                  <section>
                    <p className={etiqueta}>Unidades por talla</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {tallasDisponibles
                        .filter((t) => form.tallas.includes(t))
                        .map((t) => {
                          const texto = form.stock[t] ?? "";
                          const agot = texto.trim() !== "" && Number(texto) === 0;
                          return (
                            <label key={t} className="block">
                              <span className={`mb-1 block text-xs ${agot ? "text-red-500" : "text-muted"}`}>
                                {t}
                                {agot ? " · agotada" : ""}
                              </span>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                step={1}
                                value={texto}
                                onChange={(e) => setForm({ ...form, stock: { ...form.stock, [t]: e.target.value } })}
                                placeholder="Sin límite"
                                className={campo}
                              />
                            </label>
                          );
                        })}
                    </div>
                    <p className={ayuda}>
                      Deja vacío para no controlar esa talla. Con 0 aparece como agotada. El stock baja solo cuando marcas un pedido como Pagado.
                    </p>
                  </section>
                )}

                <section className="space-y-4 rounded-lg border border-line p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium">Publicada</p>
                      <p className="text-xs text-muted">{form.publicado ? "Los clientes ya pueden verla en la tienda." : "Oculta: solo la ves tú."}</p>
                    </div>
                    <Interruptor activo={form.publicado} onChange={(v) => setForm({ ...form, publicado: v })} etiqueta="Publicada" />
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
                    <div>
                      <p className="text-sm font-medium">Destacada en el showroom</p>
                      <p className="text-xs text-muted">
                        {destacadasOtras >= MAX_DESTACADAS && !form.destacada
                          ? `Ya hay ${MAX_DESTACADAS} destacadas. Quita una para añadir esta.`
                          : "Sale en la portada, junto a las mejores del momento."}
                      </p>
                    </div>
                    <Interruptor
                      activo={form.destacada}
                      onChange={(v) => setForm({ ...form, destacada: v })}
                      etiqueta="Destacada en el showroom"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
                    <div>
                      <label htmlFor="p-orden" className="text-sm font-medium">Posición en el perchero</label>
                      <p className="text-xs text-muted">El número menor va primero.</p>
                    </div>
                    <input id="p-orden" type="number" className={`${campo.replace("w-full", "w-20 shrink-0")} text-center`} value={form.orden} onChange={(e) => setForm({ ...form, orden: e.target.value })} />
                  </div>
                </section>
              </div>

              <div className="border-t border-line bg-background px-6 py-4">
                {error && (
                  <p role="alert" className="mb-3 rounded-md border border-red-700/40 bg-red-700/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
                    {error}
                  </p>
                )}
                <div className="flex gap-3">
                  <Drawer.Close type="button" className="rounded-md border border-line px-5 py-3 text-sm transition-colors hover:border-foreground">
                    Cancelar
                  </Drawer.Close>
                  <button
                    disabled={guardando}
                    className="flex-1 rounded-md bg-accent px-5 py-3 text-sm font-medium text-accent-fg transition-transform active:scale-[0.98] disabled:opacity-50"
                  >
                    {guardando ? "Guardando…" : form.id ? "Guardar cambios" : "Crear prenda"}
                  </button>
                </div>
              </div>
            </form>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      {/* Confirmar borrado */}
      {aBorrar && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-foreground/40 p-5 backdrop-blur-[2px]" onClick={() => setABorrar(null)}>
          <div role="alertdialog" aria-labelledby="t-borrar" className="w-full max-w-sm rounded-xl border border-line bg-background p-6" onClick={(e) => e.stopPropagation()}>
            <h3 id="t-borrar" className="font-serif text-2xl">Borrar &ldquo;{aBorrar.nombre}&rdquo;</h3>
            <p className="mt-3 text-sm text-muted">Se elimina la prenda y sus fotos. Los pedidos que ya la incluyen conservan su nombre y precio. No se puede deshacer.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setABorrar(null)} className="rounded-md border border-line px-4 py-2.5 text-sm hover:border-foreground">Conservar</button>
              <button onClick={borrar} className="rounded-md bg-red-700 px-4 py-2.5 text-sm font-medium text-white">Borrar prenda</button>
            </div>
          </div>
        </div>
      )}

      {/* Aviso */}
      {aviso && (
        <div
          role="status"
          className={`fixed bottom-24 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-full px-5 py-3 text-sm shadow-lg md:bottom-8 ${
            aviso.tipo === "ok" ? "bg-foreground text-background" : "bg-red-700 text-white"
          }`}
        >
          {aviso.tipo === "ok" && <IconoOk width={16} height={16} />}
          {aviso.texto}
        </div>
      )}
    </div>
  );
}

/** Tarjeta de una prenda: la foto va sobre un fondo teñido con el color de la propia prenda. */
function TarjetaPrenda({
  prenda: p,
  onEditar,
  onBorrar,
  onAlternar,
}: {
  prenda: Prenda;
  onEditar: () => void;
  onBorrar: () => void;
  onAlternar: () => void;
}) {
  const [fondo, setFondo] = useState<string | null>(null);

  useEffect(() => {
    if (!p.imagen_frente) return;
    let vivo = true;
    colorDominante(imagenUrl(p.imagen_frente)).then((rgb) => {
      if (vivo && rgb) setFondo(`color-mix(in srgb, ${paletaDesde(rgb).background} 45%, var(--superficie))`);
    });
    return () => {
      vivo = false;
    };
  }, [p.imagen_frente]);

  return (
    <li className="group flex flex-col overflow-hidden rounded-xl border border-line bg-superficie">
      <button
        onClick={onEditar}
        aria-label={`Editar ${p.nombre}`}
        className="relative block aspect-[4/5] w-full overflow-hidden bg-foreground/5 transition-colors duration-500"
        style={fondo ? { backgroundColor: fondo } : undefined}
      >
        {p.imagen_frente ? (
          <img
            src={imagenUrl(p.imagen_frente)}
            alt=""
            className={`h-full w-full object-contain p-4 transition-all duration-300 group-hover:scale-[1.03] ${p.publicado ? "" : "opacity-40 grayscale"}`}
          />
        ) : (
          <span className="grid h-full place-items-center text-sm text-muted">Sin foto</span>
        )}
        <span className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {!p.publicado && <span className="rounded-full bg-background px-2.5 py-1 text-xs font-medium">Oculta</span>}
          {p.destacada && <span className="rounded-full bg-foreground px-2.5 py-1 text-xs font-medium text-background">Showroom</span>}
          {enOferta(p) && <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-fg">Oferta</span>}
          {agotada(p) && <span className="rounded-full bg-red-700 px-2.5 py-1 text-xs font-medium text-white">Agotada</span>}
        </span>
      </button>

      <div className="flex flex-1 flex-col gap-3 p-3.5">
        <div className="min-w-0">
          <p className="truncate font-medium">{p.nombre}</p>
          <p className="mt-0.5 text-sm text-muted">
            {enOferta(p) && <s className="mr-1.5 opacity-60">{dinero(Number(p.precio_antes))}</s>}
            {dinero(p.precio)} ·{" "}
            {p.tallas.map((t, i) => (
              <span key={t} className={tallaAgotada(p, t) ? "line-through opacity-50" : ""}>
                {i > 0 ? " " : ""}
                {t}
                {unidades(p, t) !== null && !tallaAgotada(p, t) ? <sup className="ml-px text-[10px]">{unidades(p, t)}</sup> : null}
              </span>
            ))}
          </p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-2">
          <Interruptor activo={p.publicado} onChange={onAlternar} etiqueta={`Publicada: ${p.nombre}`} pequeno />
          <div className="flex gap-1">
            <button onClick={onEditar} aria-label={`Editar ${p.nombre}`} className="rounded-md p-2 text-muted transition-colors hover:bg-foreground/10 hover:text-foreground">
              <IconoLapiz width={18} height={18} />
            </button>
            <button onClick={onBorrar} aria-label={`Borrar ${p.nombre}`} className="rounded-md p-2 text-muted transition-colors hover:bg-red-700/10 hover:text-red-700">
              <IconoPapelera width={18} height={18} />
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

/** Casilla para subir una foto, con vista previa. */
function CasillaFoto({
  titulo,
  obligatoria,
  actual,
  nueva,
  trabajo,
  onFile,
  onOriginal,
}: {
  titulo: string;
  obligatoria?: boolean;
  actual: string | null;
  nueva: Foto;
  trabajo: Trabajo;
  onFile: (f: File | undefined) => void;
  onOriginal: () => void;
}) {
  const [arrastrando, setArrastrando] = useState(false);
  const src = nueva?.url ?? (actual ? imagenUrl(actual) : null);
  const id = `foto-${titulo}`;

  return (
    <div>
      <p className={etiqueta}>
        {titulo} {obligatoria && <span className="text-accent">*</span>}
      </p>
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          onFile(e.dataTransfer.files?.[0]);
        }}
        className={`group relative flex aspect-[4/5] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border text-center transition-colors focus-within:ring-2 focus-within:ring-accent/40 ${
          src ? "border-line bg-foreground/5" : "border-dashed border-line hover:border-foreground"
        } ${arrastrando ? "border-accent bg-accent/10" : ""}`}
      >
        {src ? (
          <>
            <img src={src} alt={`Vista previa: ${titulo.toLowerCase()}`} className="h-full w-full object-contain p-3" />
            <span className="absolute inset-x-0 bottom-0 bg-background/90 py-2 text-xs font-medium opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              Cambiar foto
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-2 px-3 text-muted">
            <IconoSubir width={26} height={26} />
            <span className="text-sm">Elige o arrastra una foto</span>
          </span>
        )}
        {trabajo && (
          <span role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/85 px-4 text-sm backdrop-blur-sm">
            <span className="size-6 animate-spin rounded-full border-2 border-line border-t-accent" />
            <span>{trabajo.texto}</span>
            {typeof trabajo.fraccion === "number" && (
              <span className="h-1 w-full max-w-32 overflow-hidden rounded-full bg-line">
                <span className="block h-full bg-accent transition-[width]" style={{ width: `${Math.round(trabajo.fraccion * 100)}%` }} />
              </span>
            )}
          </span>
        )}
        <input
          id={id}
          type="file"
          accept="image/png,image/webp,image/jpeg"
          className="sr-only"
          disabled={!!trabajo}
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {nueva?.original && !trabajo && (
        <button type="button" onClick={onOriginal} className="mt-2 text-xs text-muted underline-offset-4 hover:text-foreground hover:underline">
          Usar la foto sin quitar el fondo
        </button>
      )}
    </div>
  );
}

export function Interruptor({
  activo,
  onChange,
  etiqueta,
  pequeno,
}: {
  activo: boolean;
  onChange: (v: boolean) => void;
  etiqueta: string;
  pequeno?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      onClick={() => onChange(!activo)}
      className={`relative shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        pequeno ? "h-5 w-9" : "h-6 w-11"
      } ${activo ? "bg-accent" : "bg-line"}`}
    >
      <span
        className={`absolute top-0.5 rounded-full bg-background shadow transition-all ${pequeno ? "size-4" : "size-5"} ${
          activo ? (pequeno ? "left-[1.1rem]" : "left-[1.35rem]") : "left-0.5"
        }`}
      />
    </button>
  );
}
