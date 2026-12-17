"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { agotada, avisoStock, tallaAgotada, type Prenda } from "@/lib/prendas";
import { DESCUENTO_LOOK, type Look } from "@/lib/looks";
import { imagenUrl } from "@/lib/supabase/client";
import { useCarrito } from "@/lib/carrito";

export type PiezaResuelta = { prenda: Prenda; x: number; y: number };

type Props = { look: Look; piezas: PiezaResuelta[]; origen: DOMRect; onClose: () => void };

const dinero = (n: number) =>
  `$${n.toLocaleString("es", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

export default function LookDetalle({ look, piezas, origen, onClose }: Props) {
  const raiz = useRef<HTMLDivElement>(null);
  const fondo = useRef<HTMLDivElement>(null);
  const escena = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const [tallas, setTallas] = useState<Record<string, string>>({});
  const [resaltado, setResaltado] = useState<number | null>(null);
  const { anadir, anadirLook } = useCarrito();

  const descuento = piezas.length >= 2 ? DESCUENTO_LOOK : 0;
  const bruto = piezas.reduce((s, p) => s + p.prenda.precio, 0);
  const neto = bruto * (1 - descuento);
  const elegidas = piezas.filter((p) => tallas[p.prenda.id]).length;
  const completo = elegidas === piezas.length;

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const el = escena.current!;
      const f = el.getBoundingClientRect();
      const dx = origen.left + origen.width / 2 - (f.left + f.width / 2);
      const dy = origen.top + origen.height / 2 - (f.top + f.height / 2);
      const s = origen.width / f.width;
      const escritorio = window.matchMedia("(min-width: 768px)").matches;

      const t = gsap.timeline({ defaults: { ease: "power4.inOut" } });
      t.fromTo(fondo.current, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "power2.out" }, 0)
        .fromTo(el, { x: dx, y: dy, scale: s }, { x: 0, y: 0, scale: 1, duration: 1.05 }, 0)
        .fromTo(
          panel.current,
          { x: escritorio ? 70 : 0, opacity: 0 },
          // Se limpia la transformación: si quedara, la barra fija de abajo se anclaría al panel y no a la pantalla.
          { x: 0, opacity: 1, duration: 0.8, ease: "power3.out", clearProps: "transform" },
          0.55,
        )
        .fromTo("[data-reveal]", { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.07, ease: "power3.out" }, 0.8)
        .fromTo("[data-punto]", { scale: 0 }, { scale: 1, duration: 0.7, stagger: 0.12, ease: "back.out(2.2)" }, 1.0);
      tl.current = t;
    }, raiz);
    return () => ctx.revert();
  }, [origen]);

  const cerrar = () => {
    const t = tl.current;
    if (!t) return onClose();
    t.eventCallback("onReverseComplete", onClose);
    t.timeScale(1.6).reverse();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", onKey);
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previo;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const elegir = (id: string, talla: string) => setTallas((t) => ({ ...t, [id]: talla }));

  const llevarseTodo = () => {
    if (!completo) return;
    anadirLook(
      piezas.map((p) => ({ prenda: p.prenda, talla: tallas[p.prenda.id] })),
      descuento,
    );
  };

  return (
    <div ref={raiz} role="dialog" aria-modal="true" aria-label={`Look ${look.nombre}`} className="fixed inset-0 z-40 text-foreground">
      <div ref={fondo} className="absolute inset-0 bg-background" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[24svh] bg-gradient-to-t from-(--sombra) to-transparent md:right-[36vw]" />

      {/* Cabecera */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[15] h-16 bg-background/85 backdrop-blur-sm md:hidden" />
      <span className="absolute left-5 top-0 z-20 flex h-16 items-center font-serif text-2xl tracking-[0.1em] md:left-12 md:h-20 md:text-3xl">
        ATELIER
      </span>
      <button
        onClick={cerrar}
        className="absolute right-5 top-0 z-20 flex h-16 items-center text-[11px] uppercase tracking-[0.2em] hover:opacity-60 md:right-8 md:h-20"
      >
        <span aria-hidden>←</span>&nbsp;Volver
      </button>

      <div className="absolute inset-0 z-10 overflow-y-auto overscroll-contain md:grid md:grid-cols-[1fr_minmax(400px,36vw)] md:overflow-hidden">
        {/* Modelo con puntos numerados */}
        <div className="flex items-end justify-center px-5 pt-20 md:h-full md:px-0 md:pb-8 md:pt-24">
          <div ref={escena} className="relative aspect-[200/520] h-[46svh] md:h-[min(78svh,820px)]">
            <div className="absolute -bottom-1 left-1/2 h-5 w-[150%] -translate-x-1/2 [background:radial-gradient(ellipse_at_center,rgba(0,0,0,0.3),transparent_68%)]" />
            <img
              src={imagenUrl(look.imagen)}
              alt={`Look ${look.nombre}`}
              draggable={false}
              className="absolute inset-0 h-full w-full object-contain object-bottom"
            />
            {piezas.map((p, i) => (
              <button
                key={p.prenda.id}
                data-punto
                onClick={() => setResaltado(resaltado === i ? null : i)}
                onMouseEnter={() => setResaltado(i)}
                onMouseLeave={() => setResaltado(null)}
                aria-label={`${i + 1}. ${p.prenda.nombre}`}
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                className="absolute z-10 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
              >
                {resaltado === i && <span className="absolute inset-0 animate-ping rounded-full bg-foreground/30 motion-reduce:animate-none" />}
                <span
                  className={`relative flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-medium shadow-[0_2px_8px_rgba(0,0,0,0.25)] transition-colors ${
                    resaltado === i ? "border-accent bg-accent text-accent-fg" : "border-background bg-foreground text-background"
                  }`}
                >
                  {i + 1}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Panel "En este look" */}
        <aside ref={panel} className="flex flex-col md:h-full md:border-l md:border-foreground/10 md:bg-superficie">
          <div className="flex-1 px-5 pb-48 pt-8 md:overflow-y-auto md:px-8 md:pb-6 md:pt-28">
            <div data-reveal className="flex items-baseline justify-between gap-4">
              <h2 className="font-serif text-3xl font-medium leading-none md:text-4xl">En este look</h2>
              <span className="text-[11px] uppercase tracking-[0.22em] text-foreground/50">
                {piezas.length} {piezas.length === 1 ? "pieza" : "piezas"}
              </span>
            </div>
            <p data-reveal className="mt-2 text-[11px] uppercase tracking-[0.22em] text-foreground/50">
              {look.nombre}
            </p>

            <ul className="mt-6 border-t border-foreground/10">
              {piezas.map((p, i) => {
                const talla = tallas[p.prenda.id];
                return (
                  <li
                    key={p.prenda.id}
                    data-reveal
                    onMouseEnter={() => setResaltado(i)}
                    onMouseLeave={() => setResaltado(null)}
                    className={`flex gap-4 border-b border-foreground/10 px-1 py-5 transition-colors ${resaltado === i ? "bg-foreground/[0.04]" : ""}`}
                  >
                    <div className="relative h-20 w-16 shrink-0 bg-foreground/[0.06]">
                      <img src={imagenUrl(p.prenda.imagen_frente)} alt={p.prenda.nombre} className="h-full w-full object-contain" />
                      <span className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-[10px] text-background">
                        {i + 1}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-serif text-xl font-medium leading-tight">{p.prenda.nombre}</h3>
                        <span className="text-sm">{dinero(p.prenda.precio)}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`Talla de ${p.prenda.nombre}`}>
                        {p.prenda.tallas.map((t) => (
                          <button
                            key={t}
                            onClick={() => elegir(p.prenda.id, t)}
                            disabled={tallaAgotada(p.prenda, t)}
                            title={tallaAgotada(p.prenda, t) ? "Agotada" : undefined}
                            aria-pressed={talla === t}
                            className={`h-10 min-w-10 border px-2 text-[11px] transition-colors disabled:cursor-not-allowed disabled:line-through disabled:opacity-35 md:h-9 md:min-w-9 ${
                              talla === t ? "border-foreground bg-foreground text-background" : "border-foreground/20 hover:border-foreground"
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                      {talla && avisoStock(p.prenda, talla) && (
                        <p className="mt-2 text-xs text-accent">{avisoStock(p.prenda, talla)}</p>
                      )}
                      {agotada(p.prenda) && <p className="mt-2 text-xs text-foreground/50">Agotada por ahora.</p>}
                    </div>
                    <button
                      onClick={() => talla && anadir(p.prenda, talla)}
                      disabled={!talla}
                      aria-label={`Añadir solo ${p.prenda.nombre} a la bolsa`}
                      title={talla ? "Añadir solo esta prenda" : "Elige una talla"}
                      className="h-10 w-10 shrink-0 self-start border border-foreground/25 text-lg leading-none transition-colors hover:bg-foreground hover:text-background disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-inherit md:h-9 md:w-9"
                    >
                      +
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Total y botón: barra fija abajo en celular, al pie del panel en escritorio */}
          <div
            data-reveal
            className="fixed inset-x-0 bottom-0 z-20 border-t border-foreground/10 bg-superficie/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md md:static md:bg-superficie md:px-8 md:pb-7 md:pt-5 md:backdrop-blur-none"
          >
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[11px] uppercase tracking-[0.22em] text-foreground/50">Completa el look</span>
              <span className="flex items-baseline gap-2">
                {descuento > 0 && <s className="text-sm text-foreground/40">{dinero(bruto)}</s>}
                <span className="font-serif text-2xl font-medium">{dinero(neto)}</span>
              </span>
            </div>
            {descuento > 0 && (
              <p className="mt-0.5 text-xs text-foreground/50">
                Con las {piezas.length} piezas ahorras {Math.round(descuento * 100)}% ({dinero(bruto - neto)}).
              </p>
            )}
            <button
              onClick={llevarseTodo}
              disabled={!completo}
              className="mt-3 flex h-12 w-full items-center justify-center bg-accent text-[11px] uppercase tracking-[0.26em] text-accent-fg transition-opacity disabled:opacity-40"
            >
              {completo ? "Añadir look completo" : `Elige tallas (${elegidas}/${piezas.length})`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
