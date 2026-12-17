"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cargarPrendas, mismoContenido, type Prenda } from "@/lib/prendas";
import { cargarLooks, DESCUENTO_LOOK, LOOKS_EJEMPLO, type Look } from "@/lib/looks";
import { imagenUrl } from "@/lib/supabase/client";
import LookDetalle, { type PiezaResuelta } from "./LookDetalle";

gsap.registerPlugin(Draggable, InertiaPlugin, ScrollTrigger);

const TAU = Math.PI * 2;
const mod = (n: number, m: number) => ((n % m) + m) % m;
const dos = (n: number) => String(n).padStart(2, "0");

type LookConPiezas = { look: Look; piezas: PiezaResuelta[] };

/**
 * Sección "Runway": modelos con looks completos en un carrusel de pasarela.
 * El modelo del centro se ve nítido y los de los lados se difuminan; al tocar uno
 * se abre el panel con sus prendas.
 */
export default function Runway() {
  const [prendas, setPrendas] = useState<Prenda[]>([]);
  const [looks, setLooks] = useState<Look[]>([]);
  const [activo, setActivo] = useState<{ item: LookConPiezas; origen: DOMRect } | null>(null);
  const [indice, setIndice] = useState(0);

  const seccionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const sueloRef = useRef<SVGSVGElement>(null);
  const moverRef = useRef<(dir: number) => void>(() => {});
  const indiceRef = useRef(0);
  const itemsRef = useRef<LookConPiezas[]>([]);

  useEffect(() => {
    let vivo = true;
    Promise.all([cargarPrendas(), cargarLooks()]).then(([{ prendas, ejemplo }, reales]) => {
      if (!vivo) return;
      setPrendas((anterior) => (mismoContenido(anterior, prendas) ? anterior : prendas));
      // Con prendas de ejemplo solo tienen sentido los looks de ejemplo.
      const nuevos = ejemplo ? LOOKS_EJEMPLO : reales;
      setLooks((anterior) => (mismoContenido(anterior, nuevos) ? anterior : nuevos));
    });
    return () => {
      vivo = false;
    };
  }, []);

  // Cada look con sus prendas ya resueltas; los looks sin ninguna prenda válida no se muestran.
  const items = useMemo<LookConPiezas[]>(() => {
    return looks
      .map((look) => ({
        look,
        piezas: look.piezas.flatMap((p) => {
          const prenda = prendas.find((x) => x.id === p.prenda_id);
          return prenda ? [{ prenda, x: p.x, y: p.y }] : [];
        }),
      }))
      .filter((l) => l.piezas.length > 0 && l.look.imagen);
  }, [looks, prendas]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const abrir = useCallback((id: string, el: Element | null) => {
    const item = itemsRef.current.find((l) => l.look.id === id);
    const foto = el?.querySelector<HTMLElement>("[data-foto]");
    if (item && foto) setActivo({ item, origen: foto.getBoundingClientRect() });
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    const seccion = seccionRef.current;
    const suelo = sueloRef.current;
    if (!viewport || !seccion || items.length === 0) return;

    const nodos = gsap.utils.toArray<HTMLElement>("[data-look]", viewport);
    const N = nodos.length;
    const ETIQUETA = 40; // alto de la etiqueta bajo los pies del modelo (h-10)
    const INCLINACION = 0.24; // cuánto suben los modelos del fondo del círculo
    const REALCE = 0.32; // cuánto más grande se ve el modelo que queda en foco

    // El círculo: i-ésimo look a un ángulo (i - r) · 360° / N. "r" es la posición del giro, en looks.
    // El proxy solo guarda el desplazamiento del arrastre; r = -x / dpl.
    const proxy = document.createElement("div");
    const entrada = { v: 0 };
    let H = 0;
    let W = 0;
    let R = 0; // radio de profundidad
    let RX = 0; // radio horizontal: más ancho que el de profundidad para separar los modelos
    let D = 0;
    let dpl = 1;
    let pies = 0;

    const factor = (c: number) => D / (D + R * (1 - c)); // perspectiva: lo lejano se ve más pequeño
    const posicion = () => -(gsap.getProperty(proxy, "x") as number) / dpl;
    const frente = () => mod(Math.round(posicion()), N);

    const medir = () => {
      const arco = nodos[0].querySelector<HTMLElement>("[data-arco]")!;
      H = arco.offsetHeight;
      W = viewport.clientWidth;
      RX = W < 768 ? W * 0.72 : Math.min(W * 0.5, H * 1.5);
      R = RX * 0.8;
      D = R * 2.2;
      dpl = Math.max(140, H * 0.45);
      pies = viewport.clientHeight - 8 - ETIQUETA;
      gsap.set(nodos, { xPercent: -50, transformOrigin: `50% ${H}px` });
      // Suelo: el círculo completo por el que pasan los pies de los modelos.
      if (suelo) {
        const pts: string[] = [];
        for (let k = 0; k <= 72; k++) {
          const th = (k / 72) * TAU;
          const c = Math.cos(th);
          const f = factor(c);
          pts.push(`${(W / 2 + RX * Math.sin(th) * f).toFixed(1)},${(pies + 6 - R * (1 - c) * INCLINACION * f).toFixed(1)}`);
        }
        suelo.setAttribute("width", String(W));
        suelo.setAttribute("height", String(viewport.clientHeight));
        const d = `M${pts.join(" L")} Z`;
        suelo.querySelector("[data-relleno]")?.setAttribute("d", d);
        suelo.querySelector("[data-linea]")?.setAttribute("d", d);
      }
    };

    const render = () => {
      const r = posicion();
      const e = entrada.v;
      let cercano = 0;
      let mejor = -2;
      nodos.forEach((n, i) => {
        const th = ((i - r) * TAU) / N;
        const c = Math.cos(th);
        const f = factor(c);
        const prof = (1 - c) / 2; // 0 = delante, 1 = al fondo del círculo
        // Enfoque: cuanto más cerca del centro, más grande, más nítido y más vivo.
        const dist = Math.abs(mod(i - r + N / 2, N) - N / 2);
        const lineal = Math.max(0, 1 - dist);
        const foco = lineal * lineal * (3 - 2 * lineal);
        gsap.set(n, {
          x: RX * Math.sin(th) * f,
          y: -R * (1 - c) * INCLINACION * f + (1 - e) * 90,
          scale: f * (1 + REALCE * foco),
          zIndex: Math.round(c * 100) + 100,
          opacity: e * (1 - prof * 0.5) * (0.82 + 0.18 * foco),
        });
        gsap.set(n.querySelector("[data-modelo]"), {
          filter: `blur(${(prof ** 0.6 * 8.5 * (1 - foco * 0.6)).toFixed(2)}px) saturate(${(0.8 + 0.2 * foco).toFixed(2)}) brightness(${(0.94 + 0.06 * foco).toFixed(2)})`,
        });
        gsap.set(n.querySelector("[data-nombre]"), { opacity: Math.min(1, Math.max(0, (c - 0.9) / 0.08)) });
        if (c > mejor) {
          mejor = c;
          cercano = i;
        }
      });
      if (cercano !== indiceRef.current) {
        indiceRef.current = cercano;
        setIndice(cercano);
      }
    };

    const girarA = (destino: number) => {
      gsap.killTweensOf(proxy);
      gsap.to(proxy, {
        x: -destino * dpl,
        duration: 0.95,
        ease: "power3.inOut",
        onUpdate: () => {
          drag.update();
          render();
        },
      });
    };
    const mover = (dir: number) => girarA(Math.round(posicion()) + dir);
    const irA = (i: number) => {
      const actual = Math.round(posicion());
      let delta = mod(i - actual, N);
      if (delta > N / 2) delta -= N;
      girarA(actual + delta);
    };
    moverRef.current = mover;

    const [drag] = Draggable.create(proxy, {
      type: "x",
      trigger: viewport,
      inertia: true,
      minimumMovement: 6,
      snap: { x: (v: number) => -Math.round(-v / dpl) * dpl },
      onDrag: render,
      onThrowUpdate: render,
      onClick(e: PointerEvent) {
        const nodo = (e.target as HTMLElement).closest<HTMLElement>("[data-look]");
        if (!nodo) return;
        const i = nodos.indexOf(nodo);
        if (i === frente()) abrir(nodo.dataset.look!, nodo);
        else irA(i);
      },
    });

    // Gesto horizontal del trackpad o Mayús + rueda: un paso por gesto. La rueda vertical baja la página.
    let ultimoPaso = 0;
    const onWheel = (e: WheelEvent) => {
      const horizontal = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (!horizontal) return;
      e.preventDefault();
      const delta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const ahora = performance.now();
      if (Math.abs(delta) < 8 || ahora - ultimoPaso < 650) return;
      ultimoPaso = ahora;
      mover(Math.sign(delta));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") mover(1);
      else if (e.key === "ArrowLeft") mover(-1);
    };
    viewport.addEventListener("keydown", onKey);

    const onResize = () => {
      medir();
      render();
    };
    window.addEventListener("resize", onResize);

    const ctx = gsap.context(() => {
      gsap.from("[data-entra]", {
        y: 50,
        opacity: 0,
        duration: 1,
        stagger: 0.1,
        ease: "power3.out",
        scrollTrigger: { trigger: seccion, start: "top 70%", once: true },
      });
      gsap.to(entrada, {
        v: 1,
        duration: 1.5,
        ease: "power3.out",
        onUpdate: render,
        scrollTrigger: { trigger: seccion, start: "top 55%", once: true },
      });
    }, seccion);

    medir();
    render();

    return () => {
      viewport.removeEventListener("wheel", onWheel);
      viewport.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      gsap.killTweensOf(proxy);
      drag.kill();
      ctx.revert();
      indiceRef.current = 0;
      setIndice(0);
    };
  }, [items, abrir]);

  if (items.length === 0) return null;

  return (
    <section
      id="runway"
      ref={seccionRef}
      aria-label="Looks"
      className="relative flex min-h-[100svh] flex-col overflow-hidden bg-background pb-5 pt-20 text-foreground [--h-modelo:clamp(240px,min(calc((100svh-330px)/1.32),50svh),600px)] md:pt-20"
    >
      {/* Del crema del showroom al blanco de estudio, y suelo con sombra suave */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[30svh] bg-gradient-to-b from-background to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[26svh] bg-gradient-to-t from-(--sombra) to-transparent" />

      <header className="relative z-10 mx-auto w-full max-w-[1400px] px-5 md:px-12">
        <h2 data-entra className="font-serif text-5xl font-medium leading-[0.95] md:text-7xl">
          Pruébate el look.
        </h2>
        <p data-entra className="mt-3 max-w-md text-sm leading-relaxed text-foreground/60">
          Cada look reúne prendas de Atelier. Toca uno para ver qué lleva y llévatelo completo con {Math.round(DESCUENTO_LOOK * 100)}% menos.
        </p>
      </header>

      {/* Pasarela */}
      <div
        ref={viewportRef}
        tabIndex={0}
        aria-label="Carrusel de looks. Usa las flechas del teclado para cambiar de look."
        className="sin-seleccion relative z-10 mt-2 min-h-[calc(var(--h-modelo)*1.32+3rem)] flex-1 touch-pan-y overflow-hidden outline-none focus-visible:ring-1 focus-visible:ring-foreground/40"
      >
        {/* Suelo circular sobre el que están los modelos */}
        <svg ref={sueloRef} aria-hidden className="pointer-events-none absolute left-0 top-0">
          <defs>
            <radialGradient id="suelo-relleno" cx="50%" cy="60%" r="60%">
              <stop offset="0" stopColor="currentColor" stopOpacity="0.02" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0.08" />
            </radialGradient>
          </defs>
          <path data-relleno fill="url(#suelo-relleno)" />
          <path data-linea fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
        </svg>
          {items.map(({ look, piezas }) => (
            <div
              key={look.id}
              data-look={look.id}
              role="button"
              tabIndex={0}
              aria-label={`${look.nombre}, ${piezas.length} ${piezas.length === 1 ? "prenda" : "prendas"}. Ver look`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  abrir(look.id, e.currentTarget);
                }
              }}
              className="absolute bottom-2 left-1/2 w-[calc(var(--h-modelo)*0.3846)] cursor-pointer outline-none"
            >
              <div data-arco className="relative h-[var(--h-modelo)] w-full">
                {/* Sombra en el suelo */}
                <div className="absolute -bottom-1 left-1/2 h-5 w-[150%] -translate-x-1/2 [background:radial-gradient(ellipse_at_center,rgba(0,0,0,0.3),transparent_68%)]" />
                <div data-modelo className="absolute inset-0 [transform-origin:50%_100%]">
                  <img
                    data-foto
                    src={imagenUrl(look.imagen)}
                    alt={`Look ${look.nombre}`}
                    width={200}
                    height={520}
                    decoding="async"
                    draggable={false}
                    className="h-full w-full object-contain object-bottom"
                  />
                </div>
              </div>
              <p data-nombre className="flex h-10 w-max -translate-x-1/2 items-start justify-center whitespace-nowrap pt-3 text-center font-serif text-base tracking-[0.08em] [margin-left:50%]">
                {look.nombre}
                <span className="ml-2 text-foreground/45">
                  {piezas.length} {piezas.length === 1 ? "pieza" : "piezas"}
                </span>
              </p>
            </div>
          ))}
      </div>

      {/* Contador, progreso y flechas */}
      <div data-entra className="relative z-10 mx-auto mt-3 flex w-full max-w-[1400px] items-center gap-5 px-5 md:px-12">
        <span className="text-[11px] tabular-nums tracking-[0.22em]">
          {dos(indice + 1)} / {dos(items.length)}
        </span>
        <div className="h-px flex-1 bg-foreground/15">
          <div
            className="h-px origin-left bg-foreground transition-transform duration-500"
            style={{ transform: `scaleX(${(indice + 1) / items.length})` }}
          />
        </div>
        <div className="flex gap-2">
          {[-1, 1].map((d) => (
            <button
              key={d}
              onClick={() => moverRef.current(d)}
              aria-label={d < 0 ? "Look anterior" : "Look siguiente"}
              className="flex h-11 w-11 items-center justify-center border border-foreground/25 transition-colors hover:bg-foreground hover:text-background"
            >
              <svg viewBox="0 0 24 24" className={`h-4 w-4 ${d < 0 ? "" : "rotate-180"}`} fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
                <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ))}
        </div>
      </div>

      {activo && <LookDetalle look={activo.item.look} piezas={activo.item.piezas} origen={activo.origen} onClose={() => setActivo(null)} />}
    </section>
  );
}
