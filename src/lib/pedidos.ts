import { getSupabase } from "./supabase/client";
import type { LineaCarrito } from "./carrito";

export const ESTADOS = ["pendiente", "pagado", "enviado", "entregado", "cancelado"] as const;
export type Estado = (typeof ESTADOS)[number];

export const ETIQUETA_ESTADO: Record<Estado, string> = {
  pendiente: "Pendiente",
  pagado: "Pagado",
  enviado: "Enviado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export type MetodoPago = "transferencia" | "contraentrega";

export type PedidoItem = {
  id: string;
  prenda_id: string | null;
  nombre: string;
  talla: string;
  precio: number;
  descuento: number;
  cantidad: number;
};

export type Pedido = {
  id: string;
  numero: number;
  cliente_nombre: string;
  cliente_telefono: string;
  cliente_email: string | null;
  entrega: "envio" | "recojo";
  direccion: string | null;
  notas_cliente: string | null;
  estado: Estado;
  subtotal: number;
  total: number;
  notas_admin: string | null;
  metodo_pago?: MetodoPago;
  stock_descontado?: boolean;
  created_at: string;
  pedido_items: PedidoItem[];
};

export type DatosCliente = {
  nombre: string;
  telefono: string;
  email: string;
  entrega: "envio" | "recojo";
  direccion: string;
  notas: string;
  pago: MetodoPago;
};

/** Registra el pedido en Supabase. Los precios los vuelve a calcular el servidor. */
export async function crearPedido(
  cliente: DatosCliente,
  lineas: LineaCarrito[],
): Promise<{ numero: number; total: number }> {
  const base = {
    p_nombre: cliente.nombre,
    p_telefono: cliente.telefono,
    p_email: cliente.email,
    p_entrega: cliente.entrega,
    p_direccion: cliente.direccion,
    p_notas: cliente.notas,
    p_items: lineas.map((l) => ({
      prenda_id: l.id,
      talla: l.talla,
      cantidad: l.cantidad,
      descuento: l.descuento ?? 0,
    })),
  };
  const sb = getSupabase();
  let { data, error } = await sb.rpc("crear_pedido", { ...base, p_pago: cliente.pago });
  // Si la migración 0005 aún no se ejecutó, se usa la versión anterior de la función.
  if (error && /could not find the function|schema cache/i.test(error.message)) {
    ({ data, error } = await sb.rpc("crear_pedido", base));
  }
  if (error) {
    if (/could not find the function|schema cache|does not exist/i.test(error.message)) {
      throw new Error("La tienda aún no puede recibir pedidos. Inténtalo más tarde.");
    }
    throw new Error(error.message);
  }
  const fila = (Array.isArray(data) ? data[0] : data) as { o_numero: number; o_total: number } | undefined;
  if (!fila) throw new Error("No se recibió confirmación del pedido.");
  return { numero: Number(fila.o_numero), total: Number(fila.o_total) };
}

/** Precio unitario de una línea del pedido, con su descuento. */
export const precioItem = (i: PedidoItem) => Math.round(Number(i.precio) * (1 - Number(i.descuento)) * 100) / 100;
