import { createBrowserClient } from "@supabase/ssr";

let client: ReturnType<typeof createBrowserClient> | null = null;

export function getSupabase() {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
  }
  return client;
}

/** Convierte una ruta del bucket "prendas" (o una URL/ruta local) en una URL usable. */
export function imagenUrl(ruta: string | null | undefined): string {
  if (!ruta) return "";
  if (ruta.startsWith("/") || ruta.startsWith("http")) return ruta;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/prendas/${ruta}`;
}
