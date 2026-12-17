import { getSupabase } from "./supabase/client";

export type Prenda = {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string;
  caracteristicas: string[];
  precio: number;
  tallas: string[];
  imagen_frente: string | null;
  imagen_espalda: string | null;
  orden: number;
  publicado: boolean;
  /** Sale en el showroom (máx. 10). */
  destacada?: boolean;
  /** Precio normal tachado: si existe, `precio` es el precio de oferta. */
  precio_antes?: number | null;
  /** Unidades por talla, p. ej. {"S": 4, "M": 0}. Una talla que no aparece no tiene control de stock. */
  stock?: Record<string, number> | null;
};

/** Unidades disponibles de una talla, o null si esa talla no tiene control de stock. */
export function unidades(p: Pick<Prenda, "stock">, talla: string): number | null {
  const n = p.stock?.[talla];
  return typeof n === "number" ? Math.max(0, n) : null;
}

export const tallaAgotada = (p: Pick<Prenda, "stock">, talla: string) => unidades(p, talla) === 0;

/** Todas las tallas de la prenda están agotadas. */
export const agotada = (p: Pick<Prenda, "stock" | "tallas">) =>
  p.tallas.length > 0 && p.tallas.every((t) => tallaAgotada(p, t));

/** Aviso corto bajo la talla elegida: "Última unidad", "Quedan 3" o null si hay de sobra. */
export function avisoStock(p: Pick<Prenda, "stock">, talla: string): string | null {
  const n = unidades(p, talla);
  if (n === null || n > 3) return null;
  return n === 1 ? "Última unidad" : `Quedan ${n}`;
}

/** Prendas de ejemplo: se muestran mientras el catálogo de Supabase está vacío. */
export const PRENDAS_EJEMPLO: Prenda[] = [
  {
    id: "ej-1",
    slug: "merlot-botanica",
    nombre: "Merlot",
    descripcion:
      "Camisa de lino color vino, de caída fluida y tacto suave. Un tono profundo que combina con casi todo.",
    caracteristicas: ["100% lino", "Cuello clásico", "Botones de nácar", "Corte regular"],
    precio: 89,
    tallas: ["S", "M", "L", "XL"],
    imagen_frente: "/prendas/merlot-frente.png",
    imagen_espalda: "/prendas/merlot-espalda.png",
    orden: 1,
    publicado: true,
  },
  {
    id: "ej-2",
    slug: "bloodline",
    nombre: "Bloodline",
    descripcion:
      "Camisa roja intensa en algodón de buen peso, de corte limpio. Pensada para destacar sin esfuerzo.",
    caracteristicas: ["Algodón de buen peso", "Bolsillo en el pecho", "Cuello clásico", "Corte regular"],
    precio: 64,
    tallas: ["S", "M", "L", "XL"],
    imagen_frente: "/prendas/bloodline-frente.png",
    imagen_espalda: "/prendas/bloodline-espalda.png",
    orden: 2,
    publicado: true,
  },
  {
    id: "ej-3",
    slug: "sage",
    nombre: "Sage",
    descripcion:
      "Camisa verde salvia en lino ligero. Pensada para el verano: fresca, estructurada y fácil de combinar.",
    caracteristicas: ["Lino ligero", "Teñido salvia", "Cuello clásico", "Corte regular"],
    precio: 79,
    tallas: ["S", "M", "L", "XL"],
    imagen_frente: "/prendas/sage-frente.png",
    imagen_espalda: "/prendas/sage-espalda.png",
    orden: 3,
    publicado: true,
  },
  {
    id: "ej-4",
    slug: "willow",
    nombre: "Willow",
    descripcion:
      "Camisa azul claro con bolsillo en el pecho. Algodón lavado, suave desde el primer día.",
    caracteristicas: ["Algodón lavado", "Bolsillo en el pecho", "Cuello clásico", "Corte regular"],
    precio: 95,
    tallas: ["S", "M", "L", "XL"],
    imagen_frente: "/prendas/willow-frente.png",
    imagen_espalda: "/prendas/willow-espalda.png",
    orden: 4,
    publicado: true,
  },
  {
    id: "ej-5",
    slug: "polo-blanca",
    nombre: "Nieve",
    descripcion:
      "Polo blanco de piqué de algodón, de cuello limpio y botones de nácar. Fresco, luminoso y fácil de combinar con todo.",
    caracteristicas: ["Piqué de algodón", "Botones de nácar", "Cuello clásico", "Corte regular"],
    precio: 58,
    tallas: ["S", "M", "L", "XL"],
    imagen_frente: "/prendas/polo-blanca-frente.png",
    imagen_espalda: "/prendas/polo-blanca-espalda.png",
    orden: 5,
    publicado: true,
  },
  {
    id: "ej-6",
    slug: "polo-beige",
    nombre: "Arena",
    descripcion:
      "Polo beige de piqué de algodón con botones de corozo. Un tono cálido y neutro, pensado para looks relajados.",
    caracteristicas: ["Piqué de algodón", "Botones de corozo", "Tono arena", "Corte regular"],
    precio: 58,
    tallas: ["S", "M", "L", "XL"],
    imagen_frente: "/prendas/polo-beige-frente.png",
    imagen_espalda: "/prendas/polo-beige-espalda.png",
    orden: 6,
    publicado: true,
    precio_antes: 72,
  },
];

/** True si dos listas tienen el mismo contenido: evita reiniciar animaciones por datos que no cambiaron. */
export const mismoContenido = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const MAX_DESTACADAS = 10;

/**
 * Prendas del showroom: las marcadas como destacadas (máx. 10). Si el dueño aún no marcó
 * ninguna, se muestran las primeras 10 para que el showroom nunca quede vacío.
 */
export function prendasDestacadas(prendas: Prenda[]): Prenda[] {
  const marcadas = prendas.filter((p) => p.destacada);
  return (marcadas.length > 0 ? marcadas : prendas).slice(0, MAX_DESTACADAS);
}

export const enOferta = (p: Pick<Prenda, "precio" | "precio_antes">) =>
  p.precio_antes != null && Number(p.precio_antes) > Number(p.precio);

type Resultado = { prendas: Prenda[]; ejemplo: boolean };
let enCurso: Promise<Resultado> | null = null;

async function pedirPrendas(): Promise<Resultado> {
  try {
    const { data, error } = await getSupabase()
      .from("prendas")
      .select("*")
      .eq("publicado", true)
      .order("orden", { ascending: true });
    if (error || !data || data.length === 0) {
      return { prendas: PRENDAS_EJEMPLO, ejemplo: true };
    }
    return { prendas: data as Prenda[], ejemplo: false };
  } catch {
    return { prendas: PRENDAS_EJEMPLO, ejemplo: true };
  }
}

/**
 * Showroom, Runway y Catálogo piden las mismas prendas al cargar la página: mientras haya una
 * petición en curso todos comparten esa respuesta. No se guarda después, así que al volver
 * del panel siempre se ve lo último que se editó.
 */
export function cargarPrendas(): Promise<Resultado> {
  if (!enCurso) {
    enCurso = pedirPrendas().finally(() => {
      enCurso = null;
    });
  }
  return enCurso;
}
