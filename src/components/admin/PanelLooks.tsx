"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { Drawer } from "vaul";
import { z } from "zod";
import { getSupabase, imagenUrl } from "@/lib/supabase/client";
import { optimizar, quitarFondo, tieneTransparencia } from "@/lib/fotos";
import type { Prenda } from "@/lib/prendas";
import type { Look, PiezaLook } from "@/lib/looks";
import { Interruptor } from "./PanelPrendas";
import { IconoCerrar, IconoLapiz, IconoMas, IconoOk, IconoPapelera, IconoSubir } from "./Iconos";

const esquema = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre del look."),
  orden: z.number().int(),
  publicado: z.boolean(),
  piezas: z.array(z.object({ prenda_id: z.string(), x: z.number(), y: z.number() })).min(1, "Añade al menos una prenda al look."),
});

type Form = { id?: string; nombre: string; orden: string; publicado: boolean; imagen: string | null; piezas: PiezaLook[] };
const vacio: Form = { nombre: "", orden: "0", publicado: true, imagen: null, piezas: [] };

const campo =
  "w-full rounded-md border border-line bg-background px-3.5 py-2.5 text-base outline-none transition-colors placeholder:text-muted/60 focus:border-foreground focus-visible:ring-2 focus-visible:ring-accent/40 md:text-sm";
const etiqueta = "mb-1.5 block text-sm font-medium";
// La foto original puede ser grande: se recorta y se reduce en el navegador antes de subirla.
const MAX_FOTO = 25 * 1024 * 1024;

const esRutaLocal = (r: string) => r.startsWith("/") || r.startsWith("http");

async function subirFoto(archivo: File) {
  const ext = (archivo.name.split(".").pop() || "png").toLowerCase();
  const ruta = `looks/look-${Date.now()}.${ext}`;
  const { error } = await getSupabase().storage.from("prendas").upload(ruta, archivo, { contentType: archivo.type });
  if (error) throw new Error(`No se pudo subir la foto: ${error.message}`);
  return ruta;
}

/** Pestaña "Looks": looks del Runway en tarjetas y formulario en un panel lateral. */
export default function PanelLooks({ prendas }: { prendas: Prenda[] }) {
  const [lista, setLista] = useState<Look[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState<Form>(vacio);
  const [foto, setFoto] = useState<{ file: File; url: string; original: File } | null>(null);
  const [trabajo, setTrabajo] = useState<{ texto: string; fraccion?: number } | null>(null);
  const [colocando, setColocando] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [sinTabla, setSinTabla] = useState(false);
  const [aBorrar, setABorrar] = useState<Look | null>(null);
  const avisoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recargar = useCallback(async () => {
    const { data, error } = await getSupabase().from("looks").select("*").order("orden", { ascending: true });
    if (error) {
      setSinTabla(true);
      return;
    }
    setSinTabla(false);
    setLista((data as Look[]) ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      await recargar();
    })();
  }, [recargar]);

  const mostrarAviso = (tipo: "ok" | "error", texto: string) => {
    setAviso({ tipo, texto });
    if (avisoTimer.current) clearTimeout(avisoTimer.current);
    avisoTimer.current = setTimeout(() => setAviso(null), 3500);
  };

  const soltarFoto = () => foto && URL.revokeObjectURL(foto.url);

  const nombrePrenda = (id: string) => prendas.find((p) => p.id === id)?.nombre ?? "Prenda eliminada";
  const fuente = foto?.url ?? (form.imagen ? imagenUrl(form.imagen) : null);
  const disponibles = prendas.filter((p) => !form.piezas.some((x) => x.prenda_id === p.id));

  /** Quita el fondo (si no es ya transparente), recorta el espacio vacío y convierte a WebP. */
  const elegirFoto = async (file: File | undefined, recortar = true) => {
    if (!file || trabajo) return;
    if (!file.type.startsWith("image/")) return setError("Elige una imagen (PNG, WebP o JPG).");
    if (file.size > MAX_FOTO) return setError("La foto pesa más de 25 MB. Prueba con una más ligera.");
    setError(null);
    try {
      setTrabajo({ texto: "Preparando la foto…" });
      let origen: Blob = file;
      if (recortar && !(await tieneTransparencia(file))) {
        origen = await quitarFondo(file, (texto, fraccion) => setTrabajo({ texto, fraccion }));
      }
      setTrabajo({ texto: "Optimizando…" });
      const lista = await optimizar(origen, "look");
      soltarFoto();
      setFoto({ file: lista, url: URL.createObjectURL(lista), original: file });
    } catch (e) {
      setError(`No se pudo preparar la foto: ${e instanceof Error ? e.message : "error desconocido"}. Prueba con otra imagen o sube una que ya tenga el fondo transparente.`);
    } finally {
      setTrabajo(null);
    }
  };

  const abrirNuevo = () => {
    soltarFoto();
    setFoto(null);
    setColocando(null);
    setError(null);
    setForm({ ...vacio, orden: String(lista.length ? Math.max(...lista.map((l) => l.orden)) + 1 : 0) });
    setAbierto(true);
  };

  const abrirEditar = (l: Look) => {
    soltarFoto();
    setFoto(null);
    setColocando(null);
    setError(null);
    setForm({ id: l.id, nombre: l.nombre, orden: String(l.orden), publicado: l.publicado, imagen: l.imagen, piezas: l.piezas });
    setAbierto(true);
  };

  const colocar = (e: React.MouseEvent<HTMLDivElement>) => {
    if (colocando === null) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10;
    const y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
    setForm((f) => ({ ...f, piezas: f.piezas.map((p, i) => (i === colocando ? { ...p, x, y } : p)) }));
    setColocando(null);
  };

  const anadirPieza = (id: string) => {
    if (!id) return;
    const n = form.piezas.length;
    setForm((f) => ({ ...f, piezas: [...f.piezas, { prenda_id: id, x: 50, y: 30 + n * 8 }] }));
    setColocando(n);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = esquema.safeParse({ nombre: form.nombre, orden: Number(form.orden || 0), publicado: form.publicado, piezas: form.piezas });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    if (!foto && !form.imagen) return setError("Sube la foto del modelo.");

    setGuardando(true);
    try {
      const imagen = foto ? await subirFoto(foto.file) : form.imagen;
      const sb = getSupabase();
      const fila = { ...parsed.data, imagen };
      const { error } = form.id ? await sb.from("looks").update(fila).eq("id", form.id) : await sb.from("looks").insert(fila);
      if (error) throw new Error(error.message);
      // Si se cambió la foto de un look existente, se borra la anterior del bucket.
      if (foto && form.imagen && !esRutaLocal(form.imagen)) await sb.storage.from("prendas").remove([form.imagen]);
      mostrarAviso("ok", form.id ? "Cambios guardados." : "Look creado.");
      setAbierto(false);
      await recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar. Inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  const alternarPublicado = async (l: Look) => {
    const { error } = await getSupabase().from("looks").update({ publicado: !l.publicado }).eq("id", l.id);
    if (error) return mostrarAviso("error", error.message);
    mostrarAviso("ok", l.publicado ? `"${l.nombre}" ahora está oculto.` : `"${l.nombre}" ya está publicado.`);
    await recargar();
  };

  const borrar = async () => {
    if (!aBorrar) return;
    const l = aBorrar;
    const sb = getSupabase();
    if (l.imagen && !esRutaLocal(l.imagen)) await sb.storage.from("prendas").remove([l.imagen]);
    const { error } = await sb.from("looks").delete().eq("id", l.id);
    setABorrar(null);
    if (error) return mostrarAviso("error", error.message);
    mostrarAviso("ok", `"${l.nombre}" se borró.`);
    await recargar();
  };

  if (sinTabla)
    return (
      <div className="max-w-xl space-y-3 rounded-xl border border-line bg-superficie p-6 text-sm">
        <h2 className="font-serif text-2xl">Falta crear la tabla de looks</h2>
        <p className="text-muted">
          Abre Supabase › SQL Editor, pega el contenido del archivo <code>supabase/migrations/0002_looks.sql</code> y ejecútalo una
          vez. Después recarga esta página.
        </p>
      </div>
    );

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {lista.length} {lista.length === 1 ? "look" : "looks"}
        </p>
        <button
          onClick={abrirNuevo}
          className="flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-fg transition-transform active:scale-[0.97]"
        >
          <IconoMas width={18} height={18} /> Nuevo look
        </button>
      </div>

      {lista.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line px-6 py-16 text-center">
          <p className="font-serif text-3xl">Aún no hay looks</p>
          <p className="mx-auto mt-3 max-w-sm text-sm text-muted">
            Sube la foto de un modelo y marca qué prendas lleva. Mientras no haya looks propios, el Runway muestra looks de ejemplo.
          </p>
          <button onClick={abrirNuevo} className="mt-6 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-fg">
            Crear el primer look
          </button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
          {lista.map((l) => (
            <li key={l.id} className="group flex flex-col overflow-hidden rounded-xl border border-line bg-superficie">
              <button
                onClick={() => abrirEditar(l)}
                aria-label={`Editar ${l.nombre}`}
                className="relative block aspect-[3/4] w-full overflow-hidden bg-foreground/5"
              >
                {l.imagen && (
                  <img
                    src={imagenUrl(l.imagen)}
                    alt=""
                    className={`h-full w-full object-contain object-bottom p-3 transition-all duration-300 group-hover:scale-[1.03] ${l.publicado ? "" : "opacity-40 grayscale"}`}
                  />
                )}
                {!l.publicado && <span className="absolute left-2.5 top-2.5 rounded-full bg-background px-2.5 py-1 text-xs font-medium">Oculto</span>}
              </button>
              <div className="flex flex-1 flex-col gap-3 p-3.5">
                <div className="min-w-0">
                  <p className="truncate font-medium">{l.nombre}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {l.piezas.length} {l.piezas.length === 1 ? "prenda" : "prendas"}
                  </p>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2">
                  <Interruptor activo={l.publicado} onChange={() => alternarPublicado(l)} etiqueta={`Publicado: ${l.nombre}`} pequeno />
                  <div className="flex gap-1">
                    <button onClick={() => abrirEditar(l)} aria-label={`Editar ${l.nombre}`} className="rounded-md p-2 text-muted transition-colors hover:bg-foreground/10 hover:text-foreground">
                      <IconoLapiz width={18} height={18} />
                    </button>
                    <button onClick={() => setABorrar(l)} aria-label={`Borrar ${l.nombre}`} className="rounded-md p-2 text-muted transition-colors hover:bg-red-700/10 hover:text-red-700">
                      <IconoPapelera width={18} height={18} />
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Drawer.Root open={abierto} onOpenChange={setAbierto} direction="right">
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-[70] bg-foreground/30 backdrop-blur-[2px]" />
          <Drawer.Content className="fixed inset-y-0 right-0 z-[71] flex w-[min(100vw,600px)] flex-col border-l border-line bg-background outline-none">
            <form onSubmit={guardar} className="flex h-full min-h-0 flex-col">
              <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
                <div>
                  <Drawer.Title className="font-serif text-3xl leading-none">{form.id ? "Editar look" : "Nuevo look"}</Drawer.Title>
                  <Drawer.Description className="mt-2 text-sm text-muted">
                    Sube al modelo y marca dónde está cada prenda.
                  </Drawer.Description>
                </div>
                <Drawer.Close type="button" aria-label="Cerrar" className="-mr-2 rounded-md p-2 text-muted transition-colors hover:text-foreground">
                  <IconoCerrar />
                </Drawer.Close>
              </div>

              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
                <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
                  <div>
                    <label htmlFor="l-nombre" className={etiqueta}>Nombre del look</label>
                    <input id="l-nombre" className={campo} placeholder="Ej. Domingo" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="l-orden" className={etiqueta}>Posición</label>
                    <input id="l-orden" type="number" className={`${campo} text-center`} value={form.orden} onChange={(e) => setForm({ ...form, orden: e.target.value })} />
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-[210px_1fr]">
                  <div>
                    <p className={etiqueta}>Foto del modelo</p>
                    <div
                      onClick={colocar}
                      className={`relative aspect-[200/520] w-full max-w-[210px] overflow-hidden rounded-lg border bg-foreground/5 ${
                        colocando !== null ? "cursor-crosshair border-accent ring-2 ring-accent/40" : "border-line"
                      }`}
                    >
                      {fuente ? (
                        <img src={fuente} alt="Foto del modelo" draggable={false} className="absolute inset-0 h-full w-full object-contain object-bottom" />
                      ) : (
                        <label htmlFor="l-foto" className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-2 px-3 text-center text-muted hover:text-foreground">
                          <IconoSubir width={26} height={26} />
                          <span className="text-sm">Elige la foto del modelo</span>
                        </label>
                      )}
                      {trabajo && (
                        <span role="status" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background/85 px-3 text-center text-sm backdrop-blur-sm">
                          <span className="size-6 animate-spin rounded-full border-2 border-line border-t-accent" />
                          <span>{trabajo.texto}</span>
                          {typeof trabajo.fraccion === "number" && (
                            <span className="h-1 w-full max-w-28 overflow-hidden rounded-full bg-line">
                              <span className="block h-full bg-accent transition-[width]" style={{ width: `${Math.round(trabajo.fraccion * 100)}%` }} />
                            </span>
                          )}
                        </span>
                      )}
                      {form.piezas.map((p, i) => (
                        <span
                          key={p.prenda_id}
                          style={{ left: `${p.x}%`, top: `${p.y}%` }}
                          className={`absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-[11px] shadow ${
                            colocando === i ? "border-accent bg-accent text-accent-fg" : "border-background bg-foreground text-background"
                          }`}
                        >
                          {i + 1}
                        </span>
                      ))}
                    </div>
                    <input
                      id="l-foto"
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      className="sr-only"
                      disabled={!!trabajo}
                      onChange={(e) => {
                        void elegirFoto(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    {fuente && !trabajo && (
                      <label htmlFor="l-foto" className="mt-2 inline-block cursor-pointer text-sm underline underline-offset-4 hover:opacity-70">
                        Cambiar foto
                      </label>
                    )}
                    {foto && !trabajo && (
                      <button type="button" onClick={() => void elegirFoto(foto.original, false)} className="mt-1 block text-xs text-muted underline-offset-4 hover:text-foreground hover:underline">
                        Usar la foto sin quitar el fondo
                      </button>
                    )}
                    <p className="mt-2 text-xs text-muted">Cuerpo entero, de pie y en vertical. Sube la foto tal cual: el fondo se quita solo.</p>
                  </div>

                  <div>
                    <label htmlFor="l-prenda" className={etiqueta}>Prendas que lleva</label>
                    <select
                      id="l-prenda"
                      value=""
                      onChange={(e) => anadirPieza(e.target.value)}
                      disabled={disponibles.length === 0}
                      className={campo}
                    >
                      <option value="">{disponibles.length ? "Añadir una prenda…" : "No quedan prendas por añadir"}</option>
                      {disponibles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>

                    {form.piezas.length === 0 ? (
                      <p className="mt-3 text-sm text-muted">Añade una prenda y toca la foto para marcar dónde va su punto.</p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {form.piezas.map((p, i) => (
                          <li key={p.prenda_id} className={`flex items-center gap-3 rounded-md border px-3 py-2.5 text-sm ${colocando === i ? "border-accent bg-accent/10" : "border-line"}`}>
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] text-background">{i + 1}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{nombrePrenda(p.prenda_id)}</span>
                              <button
                                type="button"
                                onClick={() => setColocando(colocando === i ? null : i)}
                                className="text-xs text-muted underline underline-offset-4 hover:text-foreground"
                              >
                                {colocando === i ? "Toca la foto para colocarlo" : "Mover el punto"}
                              </button>
                            </span>
                            <button
                              type="button"
                              aria-label={`Quitar ${nombrePrenda(p.prenda_id)}`}
                              onClick={() => {
                                setColocando(null);
                                setForm({ ...form, piezas: form.piezas.filter((_, j) => j !== i) });
                              }}
                              className="rounded-md p-1.5 text-muted transition-colors hover:bg-red-700/10 hover:text-red-700"
                            >
                              <IconoCerrar width={16} height={16} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-lg border border-line p-4">
                  <div>
                    <p className="text-sm font-medium">Publicado</p>
                    <p className="text-xs text-muted">{form.publicado ? "Ya se ve en el Runway." : "Oculto: solo lo ves tú."}</p>
                  </div>
                  <Interruptor activo={form.publicado} onChange={(v) => setForm({ ...form, publicado: v })} etiqueta="Publicado" />
                </div>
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
                  <button disabled={guardando} className="flex-1 rounded-md bg-accent px-5 py-3 text-sm font-medium text-accent-fg transition-transform active:scale-[0.98] disabled:opacity-50">
                    {guardando ? "Guardando…" : form.id ? "Guardar cambios" : "Crear look"}
                  </button>
                </div>
              </div>
            </form>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      {aBorrar && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-foreground/40 p-5 backdrop-blur-[2px]" onClick={() => setABorrar(null)}>
          <div role="alertdialog" aria-labelledby="t-borrar-look" className="w-full max-w-sm rounded-xl border border-line bg-background p-6" onClick={(e) => e.stopPropagation()}>
            <h3 id="t-borrar-look" className="font-serif text-2xl">Borrar &ldquo;{aBorrar.nombre}&rdquo;</h3>
            <p className="mt-3 text-sm text-muted">Se elimina el look y la foto del modelo. Las prendas del catálogo no se tocan. No se puede deshacer.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setABorrar(null)} className="rounded-md border border-line px-4 py-2.5 text-sm hover:border-foreground">Conservar</button>
              <button onClick={borrar} className="rounded-md bg-red-700 px-4 py-2.5 text-sm font-medium text-white">Borrar look</button>
            </div>
          </div>
        </div>
      )}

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
