"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import ClothingRailHero, { type RailGarment } from "@/components/ui/product-rail-gallery";
import { agotada, avisoStock, cargarPrendas, mismoContenido, tallaAgotada, type Prenda } from "@/lib/prendas";
import { imagenUrl } from "@/lib/supabase/client";
import { useCarrito } from "@/lib/carrito";
import { colorDominante, paletaDesde, type Paleta } from "@/lib/color";

/** True en celulares y tabletas (sin mouse) o en pantallas angostas: ahí no existe "pasar el cursor". */
const CONSULTA_TACTIL = "(hover: none), (max-width: 639px)";
function suscribirTactil(cb: () => void) {
  const m = window.matchMedia(CONSULTA_TACTIL);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const esTactil = () => window.matchMedia(CONSULTA_TACTIL).matches;

/** Talla + botón de compra dentro de la vista de detalle de una prenda. */
function Comprar({ prenda, cerrar }: { prenda: Prenda; cerrar: () => void }) {
  const { anadir } = useCarrito();
  const [talla, setTalla] = useState<string | null>(null);

  // En celular la compra queda fija abajo de la ficha: no hay que desplazarse para llegar al botón.
  return (
    <div className="sticky bottom-0 z-10 -mx-6 mt-2 flex flex-col gap-3 bg-background/95 px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-center backdrop-blur-md md:static md:mx-0 md:mt-3 md:bg-transparent md:p-0 md:text-left md:backdrop-blur-none">
      <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Talla</p>
      <div className="flex flex-wrap justify-center gap-2 md:justify-start">
        {prenda.tallas.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={talla === t}
            onClick={() => setTalla(t)}
            disabled={tallaAgotada(prenda, t)}
            title={tallaAgotada(prenda, t) ? "Agotada" : undefined}
            className={`h-10 min-w-10 border px-2 text-xs transition-colors disabled:cursor-not-allowed disabled:line-through disabled:opacity-35 ${
              talla === t ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      {talla && avisoStock(prenda, talla) && <p className="text-xs text-accent">{avisoStock(prenda, talla)}</p>}
      {agotada(prenda) && <p className="text-xs text-muted-foreground">Agotada por ahora.</p>}
      <button
        type="button"
        disabled={!talla}
        onClick={() => {
          if (!talla) return;
          anadir(prenda, talla);
          cerrar();
        }}
        className="flex h-12 w-full items-center justify-center bg-accent text-[11px] uppercase tracking-[0.26em] text-accent-fg transition-opacity disabled:opacity-40"
      >
        {talla ? `Añadir a la bolsa · $${prenda.precio}` : "Elige una talla"}
      </button>
    </div>
  );
}

/**
 * Sección "Todas las prendas": el perchero completo de la tienda.
 * Pasa el cursor (o desliza en el móvil) para girar una prenda; al tocarla se abre su detalle.
 */
export default function Catalogo() {
  const [prendas, setPrendas] = useState<Prenda[]>([]);
  const [paletas, setPaletas] = useState<Record<string, Paleta>>({});
  const tactil = useSyncExternalStore(suscribirTactil, esTactil, () => false);

  useEffect(() => {
    let vivo = true;
    cargarPrendas().then(({ prendas }) => {
      if (vivo) setPrendas((anterior) => (mismoContenido(anterior, prendas) ? anterior : prendas));
    });
    return () => {
      vivo = false;
    };
  }, []);

  // Cada prenda tiene su propia paleta, sacada del color dominante de su foto.
  useEffect(() => {
    let vivo = true;
    prendas.forEach((p) => {
      if (!p.imagen_frente) return;
      colorDominante(imagenUrl(p.imagen_frente)).then((rgb) => {
        if (vivo && rgb) setPaletas((m) => ({ ...m, [p.id]: paletaDesde(rgb) }));
      });
    });
    return () => {
      vivo = false;
    };
  }, [prendas]);

  const items = useMemo<RailGarment[]>(
    () =>
      prendas.map((p) => ({
        id: p.id,
        name: p.nombre,
        description: p.descripcion,
        details: p.caracteristicas,
        tag: `$${p.precio}`,
        image: p.imagen_frente ? imagenUrl(p.imagen_frente) : undefined,
        backImage: p.imagen_espalda ? imagenUrl(p.imagen_espalda) : undefined,
      })),
    [prendas],
  );

  return (
    <section id="catalogo" className="relative bg-background text-foreground">
      <div className="px-6 pb-2 pt-20 md:px-12">
        <h2 className="font-serif text-5xl leading-[0.95] md:text-7xl">Todas las prendas.</h2>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
          {tactil
            ? "Todo lo que hay en la tienda, en un solo perchero. Desliza para ver más y toca una prenda para ver el detalle."
            : "Todo lo que hay en la tienda, en un solo perchero. Pasa el cursor para girar una prenda y tócala para ver el detalle."}
        </p>
      </div>
      {items.length > 0 && (
        <ClothingRailHero
          items={items}
          hanger="hook"
          labels={{ front: "Frente", back: "Espalda", close: "Cerrar", show: "Ver" }}
          caption={tactil ? "Desliza y toca una prenda." : "Pasa el cursor por el perchero."}
          detailStyle={(item) => {
            const pa = paletas[item.id];
            if (!pa) return undefined;
            return {
              "--background": pa.background,
              "--foreground": pa.foreground,
              "--muted": pa.muted,
              "--line": pa.line,
              "--accent": pa.accent,
              "--accent-fg": pa.onAccent,
            } as React.CSSProperties;
          }}
          renderDetailAction={(item, cerrar) => {
            const prenda = prendas.find((p) => p.id === item.id);
            return prenda ? <Comprar prenda={prenda} cerrar={cerrar} /> : null;
          }}
        />
      )}
    </section>
  );
}
