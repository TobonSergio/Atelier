import { getSupabase } from "./supabase/client";

/** Una prenda del catálogo dentro de un look y su punto numerado (x e y en % de la foto). */
export type PiezaLook = { prenda_id: string; x: number; y: number };

export type Look = {
  id: string;
  nombre: string;
  imagen: string | null;
  piezas: PiezaLook[];
  orden: number;
  publicado: boolean;
};

/** Descuento al llevarse el look completo (todas sus prendas). */
export const DESCUENTO_LOOK = 0.1;

/** Proporción de la foto de un modelo (ancho / alto). Las fotos se encajan en este marco. */
export const PROPORCION_MODELO = 200 / 520;

/**
 * Looks de ejemplo: siluetas con prendas de ejemplo. Se usan mientras el catálogo
 * de Supabase sigue con las prendas de ejemplo.
 */
export const LOOKS_EJEMPLO: Look[] = [
  {
    id: "look-1",
    nombre: "Mediodía",
    imagen: "/looks/look-1.png",
    piezas: [
      { prenda_id: "ej-3", x: 44, y: 28 },
      { prenda_id: "ej-2", x: 58, y: 36 },
    ],
    orden: 1,
    publicado: true,
  },
  {
    id: "look-2",
    nombre: "Vino y lino",
    imagen: "/looks/look-2.png",
    piezas: [
      { prenda_id: "ej-1", x: 44, y: 28 },
      { prenda_id: "ej-4", x: 58, y: 36 },
    ],
    orden: 2,
    publicado: true,
  },
  {
    id: "look-3",
    nombre: "Noche corta",
    imagen: "/looks/look-3.png",
    piezas: [
      { prenda_id: "ej-4", x: 44, y: 28 },
      { prenda_id: "ej-1", x: 58, y: 36 },
    ],
    orden: 3,
    publicado: true,
  },
  {
    id: "look-4",
    nombre: "Jardín",
    imagen: "/looks/look-4.png",
    piezas: [
      { prenda_id: "ej-2", x: 44, y: 28 },
      { prenda_id: "ej-3", x: 58, y: 36 },
    ],
    orden: 4,
    publicado: true,
  },
  {
    id: "look-5",
    nombre: "Club",
    imagen: "/looks/look-5.png",
    piezas: [
      { prenda_id: "ej-4", x: 34, y: 30 },
      { prenda_id: "ej-5", x: 50, y: 29 },
    ],
    orden: 5,
    publicado: true,
  },
  {
    id: "look-6",
    nombre: "Rojo y negro",
    imagen: "/looks/look-6.png",
    piezas: [{ prenda_id: "ej-2", x: 50, y: 29 }],
    orden: 6,
    publicado: true,
  },
  {
    id: "look-7",
    nombre: "Capas",
    imagen: "/looks/look-7.png",
    piezas: [
      { prenda_id: "ej-3", x: 36, y: 30 },
      { prenda_id: "ej-1", x: 52, y: 29 },
    ],
    orden: 7,
    publicado: true,
  },
  {
    id: "look-8",
    nombre: "Plisado",
    imagen: "/looks/look-8.png",
    piezas: [{ prenda_id: "ej-5", x: 50, y: 25 }],
    orden: 8,
    publicado: true,
  },
];

let looksEnCurso: Promise<Look[]> | null = null;

/** Looks publicados en Supabase. Si la tabla no existe todavía o falla, devuelve una lista vacía. */
export function cargarLooks(): Promise<Look[]> {
  // Showroom y Runway lo piden a la vez: comparten una sola petición.
  if (!looksEnCurso) {
    looksEnCurso = pedirLooks().finally(() => {
      looksEnCurso = null;
    });
  }
  return looksEnCurso;
}

async function pedirLooks(): Promise<Look[]> {
  try {
    const { data, error } = await getSupabase()
      .from("looks")
      .select("*")
      .eq("publicado", true)
      .order("orden", { ascending: true });
    if (error || !data) return [];
    return data as Look[];
  } catch {
    return [];
  }
}
