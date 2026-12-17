"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { agotada, avisoStock, enOferta, tallaAgotada, type Prenda } from "@/lib/prendas";
import { imagenUrl } from "@/lib/supabase/client";
import { useCarrito } from "@/lib/carrito";
import { colorDominante, paletaDesde, type Paleta } from "@/lib/color";

type Props = { prenda: Prenda; origen: DOMRect; onClose: () => void };

export default function Detalle({ prenda, origen, onClose }: Props) {
  const raiz = useRef<HTMLDivElement>(null);
  const fondo = useRef<HTMLDivElement>(null);
  const escena = useRef<HTMLDivElement>(null);
  const cara = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const [talla, setTalla] = useState<string | null>(null);
  const [atras, setAtras] = useState(false);
  const [paleta, setPaleta] = useState<Paleta | null>(null);
  const { anadir } = useCarrito();

  // Los colores de la ficha salen de la propia prenda (color dominante de su foto)
  useEffect(() => {
    let vigente = true;
    colorDominante(imagenUrl(prenda.imagen_frente)).then((rgb) => {
      if (vigente && rgb) setPaleta(paletaDesde(rgb));
    });
    return () => {
      vigente = false;
    };
  }, [prenda.imagen_frente]);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const el = escena.current!;
      const f = el.getBoundingClientRect();
      const dx = origen.left + origen.width / 2 - (f.left + f.width / 2);
      const dy = origen.top + origen.height / 2 - (f.top + f.height / 2);
      const s = origen.width / f.width;

      const t = gsap.timeline({ defaults: { ease: "power4.inOut" } });
      t.fromTo(fondo.current, { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9 }, 0)
        .fromTo(el, { x: dx, y: dy, scale: s }, { x: 0, y: 0, scale: 1, duration: 1.05 }, 0.05)
        .fromTo(ghost.current, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1, ease: "power3.out" }, 0.35)
        .fromTo(
          "[data-reveal]",
          { y: 40, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.8, stagger: 0.08, ease: "power3.out" },
          0.7,
        );
      tl.current = t;
    }, raiz);
    return () => ctx.revert();
  }, [origen]);

  const cerrar = () => {
    const t = tl.current;
    if (!t) return onClose();
    t.eventCallback("onReverseComplete", onClose);
    t.timeScale(1.5).reverse();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const girar = (haciaAtras: boolean) => {
    setAtras(haciaAtras);
    gsap.to(cara.current, { rotationY: haciaAtras ? 180 : 0, duration: 1, ease: "power3.inOut", overwrite: "auto" });
  };

  const reservar = () => {
    if (!talla) return;
    anadir(prenda, talla);
  };

  return (
    <div
      ref={raiz}
      className="fixed inset-0 z-40 text-foreground transition-colors duration-700"
      style={
        paleta
          ? ({
              "--background": paleta.background,
              "--foreground": paleta.foreground,
              "--muted": paleta.muted,
              "--line": paleta.line,
              "--accent": paleta.accent,
            } as React.CSSProperties)
          : undefined
      }
    >
      <div ref={fondo} className="grano absolute inset-0 bg-background transition-colors duration-700" />

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <div
          ref={ghost}
          className="font-serif text-[28vw] font-semibold uppercase leading-none tracking-tight text-foreground/[0.06] select-none"
        >
          {prenda.nombre}
        </div>
      </div>

      {/* Franja superior en celular: el contenido se desliza por debajo sin pisar el logo */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[15] h-16 bg-background/85 backdrop-blur-sm md:hidden" />
      <button
        data-reveal
        onClick={cerrar}
        className="absolute right-5 top-0 z-20 flex h-16 items-center text-[11px] uppercase tracking-[0.2em] hover:opacity-60 md:right-12 md:top-0 md:h-20 md:tracking-[0.22em]"
      >
        <span aria-hidden>←</span>&nbsp;Volver<span className="hidden md:inline">&nbsp;al showroom</span>
      </button>
      <span className="absolute left-5 top-0 z-20 flex h-16 items-center font-serif text-2xl tracking-[0.1em] md:left-12 md:h-20 md:text-3xl">
        ATELIER
      </span>

      {/* Contenedor con scroll: en celular la información no cabe en una sola pantalla */}
      <div className="absolute inset-0 z-10 overflow-y-auto overscroll-contain">
      <div className="mx-auto grid min-h-full max-w-[1400px] grid-cols-1 items-center gap-5 px-5 pb-[14rem] pt-20 md:grid-cols-2 md:gap-16 md:px-12 md:pb-8 md:pt-24">
        {/* Prenda */}
        <div className="flex flex-col items-center justify-center">
          <div
            ref={escena}
            className="aspect-[560/660] w-[min(60vw,34dvh,280px)] [perspective:1400px] md:w-[min(34vw,520px)]"
          >
            <div ref={cara} className="relative h-full w-full [transform-style:preserve-3d]">
              <img
                src={imagenUrl(prenda.imagen_frente)}
                alt={`${prenda.nombre}, frente`}
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain [backface-visibility:hidden]"
              />
              <img
                src={imagenUrl(prenda.imagen_espalda || prenda.imagen_frente)}
                alt={`${prenda.nombre}, espalda`}
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain [backface-visibility:hidden] [transform:rotateY(180deg)]"
              />
            </div>
          </div>
          <div data-reveal className="mt-2 flex gap-2 text-[11px] uppercase tracking-[0.22em] md:mt-3">
            <button
              onClick={() => girar(false)}
              className={`px-4 py-3 ${atras ? "text-muted" : "underline decoration-foreground underline-offset-8"}`}
            >
              Frente
            </button>
            <button
              onClick={() => girar(true)}
              className={`px-4 py-3 ${atras ? "underline decoration-foreground underline-offset-8" : "text-muted"}`}
            >
              Espalda
            </button>
          </div>
        </div>

        {/* Información */}
        <div className="max-w-md md:justify-self-start">
          <p data-reveal className="mb-3 text-[11px] uppercase tracking-[0.3em] text-muted">
            Colección Atelier
          </p>
          <h2 data-reveal className="font-serif text-5xl font-medium leading-[0.95] md:text-7xl">
            {prenda.nombre}
          </h2>
          <p data-reveal className="mt-4 flex items-baseline gap-3 text-xl">
            {enOferta(prenda) && <s className="text-base opacity-60">${prenda.precio_antes}</s>}
            <span>${prenda.precio}</span>
            {enOferta(prenda) && <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-fg">Oferta</span>}
          </p>
          <p data-reveal className="mt-6 text-sm leading-relaxed text-muted">
            {prenda.descripcion}
          </p>
          {prenda.caracteristicas.length > 0 && (
            <ul data-reveal className="mt-6 space-y-2 border-t border-line/70 pt-5 text-sm">
              {prenda.caracteristicas.map((c) => (
                <li key={c} className="flex gap-3">
                  <span className="text-accent">—</span>
                  {c}
                </li>
              ))}
            </ul>
          )}
          {/* Tallas y botón: barra fija abajo en celular (siempre a la vista), en línea en escritorio */}
          <div
            data-reveal
            className="fixed inset-x-0 bottom-0 z-20 border-t border-line/60 bg-background/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md md:static md:mt-7 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none"
          >
            <p className="mb-2 flex items-baseline justify-between text-[11px] uppercase tracking-[0.22em] text-muted md:mb-3">
              <span>Talla</span>
              <span className="md:hidden">${prenda.precio}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {prenda.tallas.map((t) => (
                <button
                  key={t}
                  onClick={() => setTalla(t)}
                  disabled={tallaAgotada(prenda, t)}
                  aria-pressed={talla === t}
                  title={tallaAgotada(prenda, t) ? "Agotada" : undefined}
                  className={`h-11 min-w-11 flex-1 border px-2 text-xs transition-colors disabled:cursor-not-allowed disabled:line-through disabled:opacity-35 md:flex-none ${
                    talla === t ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {talla && avisoStock(prenda, talla) && (
              <p className="mt-2 text-xs text-accent" aria-live="polite">{avisoStock(prenda, talla)}</p>
            )}
            {agotada(prenda) && <p className="mt-2 text-xs text-muted">Agotada por ahora.</p>}
            <button
              onClick={reservar}
              disabled={!talla}
              style={paleta ? { color: paleta.onAccent } : undefined}
              className="mt-3 h-12 w-full bg-accent text-[11px] uppercase tracking-[0.28em] text-accent-fg transition-[opacity,background-color] duration-700 disabled:opacity-40 md:mt-8 md:h-auto md:py-4"
            >
              {talla ? "Añadir a la bolsa" : "Elige una talla"}
            </button>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
