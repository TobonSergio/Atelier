/**
 * Panel en su propio dominio (opcional).
 * Si defines NEXT_PUBLIC_ADMIN_HOST (p. ej. "admin.tudominio.com"), el panel vive en ese dominio
 * sin el prefijo /admin, y en el dominio de la tienda /admin responde 404 (ver src/proxy.ts).
 * Sin esa variable todo funciona como siempre: la tienda en "/" y el panel en "/admin".
 */
export const HOST_ADMIN = process.env.NEXT_PUBLIC_ADMIN_HOST?.trim().toLowerCase() || null;

/** Dirección de la tienda pública, para los enlaces "Ver la tienda" del panel. */
export const URL_TIENDA = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || "/";

/** Ruta interna del panel según el dominio en el que se está. Solo usar en el navegador. */
export function rutaAdmin(destino: "panel" | "login"): string {
  const enDominioAdmin = !!HOST_ADMIN && window.location.hostname.toLowerCase() === HOST_ADMIN.split(":")[0];
  if (enDominioAdmin) return destino === "login" ? "/login" : "/";
  return destino === "login" ? "/admin/login" : "/admin";
}
