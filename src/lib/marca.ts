/**
 * Datos de la marca para las secciones "Nosotros" y "Contacto".
 * Son textos de EJEMPLO: cámbialos aquí y se actualizan en toda la página.
 * Cuando pongas los reales, deja `EJEMPLO` en false para ocultar el aviso.
 */
export const EJEMPLO = true;

export const NOSOTROS = {
  titulo: "Ropa para usar, no para guardar.",
  texto:
    "Atelier nace de una idea simple: pocas prendas, bien hechas y fáciles de combinar. Elegimos telas que se sienten bien desde el primer día y cortes que no pasan de moda.",
  puntos: [
    { titulo: "Colecciones cortas", detalle: "Pocas piezas por temporada, para que cada una tenga su lugar en tu clóset." },
    { titulo: "Telas con carácter", detalle: "Lino, algodón de buen peso y acabados que mejoran con el uso." },
    { titulo: "Looks completos", detalle: "Armamos combinaciones listas para llevar, con 10% menos si te llevas el look entero." },
  ],
};

/**
 * Cómo se paga un pedido. Son datos de EJEMPLO: pon aquí tu cuenta real.
 * El cliente ve estas instrucciones al confirmar el pedido; tú marcas "Pagado" en el panel
 * cuando llega el dinero, y en ese momento se descuenta el stock.
 */
export const PAGO = {
  transferencia: {
    etiqueta: "Transferencia",
    detalle: "Pagas por transferencia y envías el comprobante.",
    datos: [
      { etiqueta: "Banco", valor: "Banco Ejemplo" },
      { etiqueta: "Tipo de cuenta", valor: "Ahorros" },
      { etiqueta: "Número", valor: "000-000000-00" },
      { etiqueta: "Titular", valor: "Atelier SAS" },
    ],
    comprobante: "Envía el comprobante con tu número de pedido a hola@atelier.com o por Instagram @atelier.ropa.",
  },
  contraentrega: {
    etiqueta: "Contra entrega",
    detalle: "Pagas en efectivo al recibir o al recoger tu pedido.",
    datos: [] as { etiqueta: string; valor: string }[],
    comprobante: "Te llamaremos para confirmar el pedido antes de enviarlo.",
  },
};

export const CONTACTO = {
  titulo: "Hablemos.",
  texto: "¿Una duda sobre una talla, un pedido o una prenda? Escríbenos y te respondemos pronto.",
  canales: [
    { etiqueta: "Correo", valor: "hola@atelier.com", href: "mailto:hola@atelier.com" },
    { etiqueta: "Instagram", valor: "@atelier.ropa", href: "https://instagram.com/atelier.ropa" },
    { etiqueta: "Showroom", valor: "Calle Ejemplo 123, Ciudad", href: null },
    { etiqueta: "Horario", valor: "Lunes a sábado, 10:00 a 19:00", href: null },
  ] as { etiqueta: string; valor: string; href: string | null }[],
};
