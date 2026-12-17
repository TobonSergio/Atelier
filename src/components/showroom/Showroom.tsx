"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { cargarPrendas, enOferta, mismoContenido, prendasDestacadas, type Prenda } from "@/lib/prendas";
import { cargarLooks, LOOKS_EJEMPLO } from "@/lib/looks";
import { imagenUrl } from "@/lib/supabase/client";
import { BotonBolsa } from "@/components/carrito/Cajon";
import { BotonCuenta } from "@/components/cuenta/Cuenta";
import BotonTema from "@/components/BotonTema";
import Detalle from "./Detalle";
import Percha, { GradientesPercha } from "./Percha";

gsap.registerPlugin(Draggable, InertiaPlugin);

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Una cara del objeto que gira: la percha (con su gancho) y la foto de la prenda.
 * La foto empieza 0,1131 × ancho por debajo del borde superior; la percha queda detrás
 * y solo asoman sus brazos junto al cuello.
 */
function CaraPrenda({ src, alt, espalda = false, foto = false }: { src: string; alt: string; espalda?: boolean; foto?: boolean }) {
  return (
    <div className={`absolute inset-0 [backface-visibility:hidden] ${espalda ? "[transform:rotateY(180deg)]" : ""}`}>
      <Percha />
      <img
        src={src}
        alt={alt}
        draggable={false}
        {...(foto ? { "data-foto": "" } : {})}
        className="absolute left-0 right-0 top-[calc(var(--w-item)*0.1131)] z-10 h-[calc(var(--w-item)*1.1789)] w-full object-contain object-top"
      />
    </div>
  );
}

export default function Showroom() {
  const [prendas, setPrendas] = useState<Prenda[]>([]);
  const [ejemplo, setEjemplo] = useState(false);
  const [hayLooks, setHayLooks] = useState(false);
  const [activo, setActivo] = useState<{ prenda: Prenda; origen: DOMRect } | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const progresoRef = useRef<HTMLDivElement>(null);
  const prendasRef = useRef<Prenda[]>([]);
  const cabeceraRef = useRef<HTMLElement>(null);
  // La entrada (barra y perchas deslizando) se reproduce una sola vez por visita a la tienda.
  const entradaHecha = useRef(false);

  // Cabecera fija: se esconde al bajar y reaparece al subir (con fondo si no estás arriba del todo).
  useEffect(() => {
    let ultimo = window.scrollY;
    const alScroll = () => {
      const cab = cabeceraRef.current;
      if (!cab) return;
      const y = window.scrollY;
      const arriba = y < 24;
      cab.dataset.arriba = String(arriba);
      if (arriba || y < ultimo - 4) cab.dataset.oculta = "false";
      else if (y > ultimo + 4 && y > 90) cab.dataset.oculta = "true";
      ultimo = y;
    };
    alScroll();
    window.addEventListener("scroll", alScroll, { passive: true });
    return () => window.removeEventListener("scroll", alScroll);
  }, []);

  useEffect(() => {
    let vivo = true;
    Promise.all([cargarPrendas(), cargarLooks()]).then(([{ prendas, ejemplo }, looks]) => {
      if (!vivo) return;
      // Igual que el Runway: con prendas de ejemplo salen los looks de ejemplo.
      setHayLooks((ejemplo ? LOOKS_EJEMPLO : looks).length > 0);
      const destacadas = prendasDestacadas(prendas);
      prendasRef.current = destacadas;
      // Si al volver a la tienda llegan las mismas prendas, se conserva el estado: así el riel no se reinicia.
      setPrendas((anterior) => (mismoContenido(anterior, destacadas) ? anterior : destacadas));
      setEjemplo(ejemplo);
    });
    return () => {
      vivo = false;
    };
  }, []);

  const setGhost = useCallback((texto: string) => {
    const g = ghostRef.current;
    if (!g || g.dataset.texto === texto) return;
    g.dataset.texto = texto;
    gsap.killTweensOf(g);
    gsap.to(g, {
      opacity: 0,
      y: -24,
      duration: 0.18,
      onComplete: () => {
        g.textContent = texto;
        gsap.fromTo(g, { y: 36 }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" });
      },
    });
  }, []);

  // Riel: arrastre con inercia, rueda del ratón, balanceo de las perchas.
  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track || prendas.length === 0) return;

    const items = gsap.utils.toArray<HTMLElement>("[data-sway]", track);
    const setters = items.map((el) => gsap.quickSetter(el, "rotation", "deg"));

    const limites = () => ({ minX: Math.min(0, viewport.clientWidth - track.scrollWidth), maxX: 0 });

    const primeraVez = !entradaHecha.current;
    entradaHecha.current = true;
    // La barra se anima fuera del contexto: al limpiar solo se detiene, nunca se "devuelve" a su
    // estado inicial oculto (eso causaba un parpadeo al volver a la tienda).
    const barra = primeraVez
      ? gsap.fromTo(railRef.current, { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: "power3.out" })
      : gsap.set(railRef.current, { scaleX: 1 });
    const ctx = gsap.context(() => {
      // Ya se vio la entrada: las perchas quedan en su sitio, sin repetir la animación.
      if (!primeraVez) return;
      // Las perchas deslizan por el tubo desde la derecha, como en una tienda.
      gsap.from(items, {
        x: 260,
        opacity: 0,
        duration: 1.2,
        stagger: 0.12,
        ease: "power3.out",
        delay: 0.3,
      });
    });

    const [drag] = Draggable.create(track, {
      type: "x",
      trigger: viewport,
      inertia: true,
      bounds: limites(),
      edgeResistance: 0.8,
      cursor: "grab",
      activeCursor: "grabbing",
      minimumMovement: 6,
      onClick(e: PointerEvent) {
        const el = (e.target as HTMLElement).closest<HTMLElement>("[data-id]");
        if (!el) return;
        const prenda = prendasRef.current.find((p) => p.id === el.dataset.id);
        const foto = el.querySelector<HTMLElement>("[data-foto]");
        if (prenda && foto) setActivo({ prenda, origen: foto.getBoundingClientRect() });
      },
    });

    // La rueda vertical baja la página hacia el Runway. El riel solo responde al gesto
    // horizontal del trackpad o a Mayús + rueda.
    const onWheel = (e: WheelEvent) => {
      const horizontal = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (!horizontal) return;
      e.preventDefault();
      const { minX } = limites();
      const delta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const destino = clamp((gsap.getProperty(track, "x") as number) - delta * 1.4, minX, 0);
      gsap.to(track, { x: destino, duration: 0.8, ease: "power3.out", overwrite: true, onUpdate: () => drag.update() });
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });

    const onResize = () => {
      drag.applyBounds(limites());
    };
    window.addEventListener("resize", onResize);

    // Balanceo: resorte amortiguado según la velocidad del riel.
    let ultimo = gsap.getProperty(track, "x") as number;
    let angulo = 0;
    let vel = 0;
    const tick = () => {
      const x = gsap.getProperty(track, "x") as number;
      const v = x - ultimo;
      ultimo = x;
      const objetivo = clamp(v * 0.55, -16, 16);
      vel += (objetivo - angulo) * 0.075;
      vel *= 0.88;
      angulo += vel;
      setters.forEach((set, i) => set(angulo * (0.85 + (i % 3) * 0.12)));
      const { minX } = limites();
      if (progresoRef.current) {
        gsap.set(progresoRef.current, { scaleX: minX === 0 ? 1 : clamp(x / minX, 0, 1) * 0.92 + 0.08 });
      }
    };
    gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      viewport.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      drag.kill();
      barra.kill();
      ctx.revert();
    };
  }, [prendas]);

  const girar = (el: HTMLElement, atras: boolean) => {
    const cara = el.querySelector("[data-flip]");
    if (!cara) return;
    gsap.to(cara, {
      rotationY: atras ? 180 : 0,
      scale: atras ? 1.04 : 1,
      transformOrigin: "50% 0%",
      duration: 0.95,
      ease: "power3.inOut",
      overwrite: "auto",
    });
  };

  return (
    <main className="grano relative h-[100svh] w-full overflow-hidden bg-background [--w-item:min(72vw,340px,calc((79svh-10.5rem)/1.33))] md:[--w-item:min(clamp(300px,31vw,520px),calc((79svh-10.5rem)/1.33))]">
      <GradientesPercha />

      {/* Palabra fantasma de fondo */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          ref={ghostRef}
          data-texto="ATELIER"
          className="font-serif text-[30vw] font-semibold uppercase leading-none tracking-tight text-foreground/[0.055] select-none"
        >
          ATELIER
        </div>
      </div>

      {/* Cabecera */}
      <header
        ref={cabeceraRef}
        data-arriba="true"
        data-oculta="false"
        className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-6 py-4 transition-[transform,background-color,backdrop-filter] duration-300 data-[arriba=false]:bg-background/90 data-[arriba=false]:backdrop-blur-md data-[oculta=true]:-translate-y-full motion-reduce:transition-none md:px-12 md:py-5"
      >
        <span className="font-serif text-3xl tracking-[0.1em]">ATELIER</span>
        <nav className="hidden gap-10 text-[11px] uppercase tracking-[0.22em] text-muted md:flex">
          <a href="#catalogo" className="text-foreground transition-opacity hover:opacity-60">Colección</a>
          <a href="#nosotros" className="transition-opacity hover:opacity-60">Nosotros</a>
          <a href="#contacto" className="transition-opacity hover:opacity-60">Contacto</a>
        </nav>
        <div className="flex items-center gap-3 md:gap-5">
          <BotonTema />
          <BotonCuenta />
          <BotonBolsa />
        </div>
      </header>

      {/* Barra de madera de tienda: grosor proporcional a la prenda para que encaje con el gancho */}
      <div
        ref={railRef}
        className="tubo-madera absolute left-0 right-0 top-[21%] z-10 h-[calc(var(--w-item)*0.045)] origin-left [transform:scaleX(0)] shadow-[0_2px_0_rgba(0,0,0,0.2),0_12px_14px_-6px_rgba(0,0,0,0.42)]"
      />

      {/* Zona de arrastre */}
      <div
        ref={viewportRef}
        className="sin-seleccion absolute inset-0 z-20 touch-pan-y"
        onPointerLeave={() => setGhost("ATELIER")}
      >
        <div
          ref={trackRef}
          className="absolute left-0 top-[21%] flex w-max items-start gap-[2vw] px-[8vw] will-change-transform"
        >
          {prendas.map((p) => (
            <div
              key={p.id}
              data-id={p.id}
              className="relative mt-[calc(var(--w-item)*-0.0336)] w-[var(--w-item)] shrink-0 cursor-pointer"
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return;
                girar(e.currentTarget, true);
                setGhost(p.nombre);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "mouse") return;
                girar(e.currentTarget, false);
              }}
            >
              {/* El balanceo pivota en el centro del tubo, no en el borde de la percha */}
              <div data-sway className="[transform-origin:50%_calc(var(--w-item)*0.056)] [perspective:1100px]">
                {/*
                  Percha y prenda forman un solo objeto que gira sobre el eje del gancho:
                  cada cara lleva su propia percha, así nada queda fijo al girar.
                */}
                <div
                  data-flip
                  className="relative aspect-[1000/1292] w-full [transform-origin:50%_0%] [transform-style:preserve-3d]"
                >
                  <CaraPrenda foto src={imagenUrl(p.imagen_frente)} alt={`${p.nombre}, frente`} />
                  <CaraPrenda espalda src={imagenUrl(p.imagen_espalda || p.imagen_frente)} alt={`${p.nombre}, espalda`} />
                </div>
              </div>
              <div className="mt-3 flex flex-col items-center gap-1 text-center">
                <span className="font-serif text-lg leading-none tracking-[0.08em]">{p.nombre}</span>
                <span className="flex items-baseline gap-2 text-xs tabular-nums tracking-[0.08em] text-muted">
                  {enOferta(p) && <s className="opacity-60">${p.precio_antes}</s>}
                  <span className={enOferta(p) ? "font-medium text-accent" : ""}>${p.precio}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Invitación a bajar: al Runway si hay looks; si no, al catálogo */}
      <a
        href={hayLooks ? "#runway" : "#catalogo"}
        className="absolute bottom-[4.25rem] left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1 whitespace-nowrap px-4 py-2 text-[10px] uppercase tracking-[0.28em] text-foreground md:bottom-16"
      >
        {hayLooks ? "Ver los looks" : "Ver todas las prendas"}
        <svg viewBox="0 0 24 24" className="h-4 w-4 animate-bounce motion-reduce:animate-none" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </a>

      {/* Pie */}
      <footer className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:px-12 md:pb-6">
        <div className="mb-3 h-px w-full bg-line/60 md:mb-4">
          <div ref={progresoRef} className="h-px origin-left bg-foreground" style={{ transform: "scaleX(0.08)" }} />
        </div>
        <div className="flex items-end justify-between gap-4 text-[10px] uppercase tracking-[0.2em] text-muted md:tracking-[0.22em]">
          <span className="md:hidden">Desliza · Toca una prenda</span>
          <span className="hidden md:inline">Arrastra para explorar · Pasa el cursor para girar · Clic para descubrir</span>
          <span className="pointer-events-auto flex items-center gap-4">
            {ejemplo && <span className="hidden text-accent md:inline">Prendas de ejemplo</span>}
          </span>
        </div>
      </footer>

      {activo && <Detalle prenda={activo.prenda} origen={activo.origen} onClose={() => setActivo(null)} />}
    </main>
  );
}
