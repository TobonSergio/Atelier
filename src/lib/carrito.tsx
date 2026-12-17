"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from "react";
import { unidades, type Prenda } from "./prendas";

export type LineaCarrito = {
  id: string;
  nombre: string;
  precio: number;
  talla: string;
  imagen: string | null;
  cantidad: number;
  /** Descuento de look completo (0–1). Las líneas con y sin descuento son distintas. */
  descuento?: number;
  /** Unidades disponibles de esa talla cuando se añadió (si tiene control de stock). */
  max?: number;
};

const mismo = (l: LineaCarrito, id: string, talla: string, descuento = 0) =>
  l.id === id && l.talla === talla && (l.descuento ?? 0) === descuento;

/** Precio unitario real de una línea, con su descuento aplicado. */
export const precioLinea = (l: LineaCarrito) => l.precio * (1 - (l.descuento ?? 0));

const CLAVE = "atelier-carrito";
const VACIO: LineaCarrito[] = [];

/* ── Almacén mínimo persistido en localStorage (seguro para SSR) ── */
let crudo: string | null = null;
let cache: LineaCarrito[] = VACIO;
const oyentes = new Set<() => void>();

function leer(): LineaCarrito[] {
  let actual: string | null = null;
  try {
    actual = localStorage.getItem(CLAVE);
  } catch {
    return cache;
  }
  if (actual === crudo) return cache;
  crudo = actual;
  try {
    const datos = actual ? JSON.parse(actual) : [];
    cache = Array.isArray(datos) ? (datos as LineaCarrito[]) : VACIO;
  } catch {
    cache = VACIO;
  }
  return cache;
}

function escribir(lineas: LineaCarrito[]) {
  cache = lineas;
  crudo = JSON.stringify(lineas);
  try {
    localStorage.setItem(CLAVE, crudo);
  } catch {
    /* almacenamiento no disponible: el carrito vive solo en memoria */
  }
  oyentes.forEach((o) => o());
}

function suscribir(cb: () => void) {
  oyentes.add(cb);
  const alCambiar = (e: StorageEvent) => e.key === CLAVE && cb();
  window.addEventListener("storage", alCambiar);
  return () => {
    oyentes.delete(cb);
    window.removeEventListener("storage", alCambiar);
  };
}

const sumar = (actuales: LineaCarrito[], prenda: Prenda, talla: string, descuento: number) =>
  actuales.some((l) => mismo(l, prenda.id, talla, descuento))
    ? actuales.map((l) =>
        mismo(l, prenda.id, talla, descuento)
          ? { ...l, cantidad: l.max != null ? Math.min(l.cantidad + 1, l.max) : l.cantidad + 1 }
          : l,
      )
    : [
        ...actuales,
        {
          id: prenda.id,
          nombre: prenda.nombre,
          precio: prenda.precio,
          talla,
          imagen: prenda.imagen_frente,
          cantidad: 1,
          ...(unidades(prenda, talla) !== null ? { max: unidades(prenda, talla) as number } : {}),
          ...(descuento ? { descuento } : {}),
        },
      ];

/* ── Contexto ── */
type Ctx = {
  lineas: LineaCarrito[];
  cantidad: number;
  total: number;
  abierto: boolean;
  abrir: () => void;
  cerrar: () => void;
  anadir: (prenda: Prenda, talla: string) => void;
  /** Añade varias prendas de golpe (un look completo) con un descuento. */
  anadirLook: (piezas: { prenda: Prenda; talla: string }[], descuento: number) => void;
  quitar: (id: string, talla: string, descuento?: number) => void;
  cambiarCantidad: (id: string, talla: string, cantidad: number, descuento?: number) => void;
  vaciar: () => void;
};

const CarritoContext = createContext<Ctx | null>(null);

export function CarritoProvider({ children }: { children: React.ReactNode }) {
  const lineas = useSyncExternalStore(suscribir, leer, () => VACIO);
  const [abierto, setAbierto] = useState(false);

  const anadir = useCallback((prenda: Prenda, talla: string) => {
    escribir(sumar(leer(), prenda, talla, 0));
    setAbierto(true);
  }, []);

  const anadirLook = useCallback((piezas: { prenda: Prenda; talla: string }[], descuento: number) => {
    escribir(piezas.reduce((acc, p) => sumar(acc, p.prenda, p.talla, descuento), leer()));
    setAbierto(true);
  }, []);

  const quitar = useCallback((id: string, talla: string, descuento = 0) => {
    escribir(leer().filter((l) => !mismo(l, id, talla, descuento)));
  }, []);

  const cambiarCantidad = useCallback((id: string, talla: string, cantidad: number, descuento = 0) => {
    const actuales = leer();
    escribir(
      cantidad <= 0
        ? actuales.filter((l) => !mismo(l, id, talla, descuento))
        : actuales.map((l) =>
            mismo(l, id, talla, descuento) ? { ...l, cantidad: l.max != null ? Math.min(cantidad, l.max) : cantidad } : l,
          ),
    );
  }, []);

  const vaciar = useCallback(() => escribir(VACIO), []);
  const abrir = useCallback(() => setAbierto(true), []);
  const cerrar = useCallback(() => setAbierto(false), []);

  const valor = useMemo<Ctx>(
    () => ({
      lineas,
      cantidad: lineas.reduce((s, l) => s + l.cantidad, 0),
      total: lineas.reduce((s, l) => s + precioLinea(l) * l.cantidad, 0),
      abierto,
      abrir,
      cerrar,
      anadir,
      anadirLook,
      quitar,
      cambiarCantidad,
      vaciar,
    }),
    [lineas, abierto, abrir, cerrar, anadir, anadirLook, quitar, cambiarCantidad, vaciar],
  );

  return <CarritoContext.Provider value={valor}>{children}</CarritoContext.Provider>;
}

export function useCarrito(): Ctx {
  const ctx = useContext(CarritoContext);
  if (!ctx) throw new Error("useCarrito debe usarse dentro de <CarritoProvider>");
  return ctx;
}
