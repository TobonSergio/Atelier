import { NextResponse, type NextRequest } from "next/server";

/**
 * Separa el panel de la tienda por dominio. Solo actúa si existe NEXT_PUBLIC_ADMIN_HOST;
 * sin ella (desarrollo local, o antes de tener dominio) no cambia nada.
 *  - admin.tudominio.com/        -> el panel
 *  - admin.tudominio.com/login   -> el login
 *  - tudominio.com/admin...      -> 404
 */
const HOST_ADMIN = process.env.NEXT_PUBLIC_ADMIN_HOST?.trim().toLowerCase().split(":")[0];

export function proxy(request: NextRequest) {
  if (!HOST_ADMIN) return NextResponse.next();

  const host = (request.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const { pathname, search } = request.nextUrl;
  const esRutaAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  if (host === HOST_ADMIN) {
    // Una dirección vieja con /admin se limpia: /admin/login -> /login
    if (esRutaAdmin) {
      const limpia = pathname.replace(/^\/admin/, "") || "/";
      const protocolo = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
      return NextResponse.redirect(new URL(limpia + search, `${protocolo}://${request.headers.get("host")}`));
    }
    return NextResponse.rewrite(new URL(pathname === "/" ? "/admin" : `/admin${pathname}`, request.url));
  }

  // Dominio de la tienda (o cualquier otro, como *.vercel.app): el panel no existe.
  if (esRutaAdmin) return NextResponse.rewrite(new URL("/ruta-que-no-existe", request.url));
  return NextResponse.next();
}

export const config = {
  // No toca archivos estáticos ni imágenes.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|svg|gif|ico|woff2?)$).*)"],
};
