"use client";

import { useEffect, useState } from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { getSupabase } from "./supabase/client";

export type Sesion = {
  /** Aún no se sabe si hay sesión. */
  cargando: boolean;
  usuario: { id: string; email: string; nombre: string } | null;
  esAdmin: boolean;
};

const SIN_SESION: Sesion = { cargando: true, usuario: null, esAdmin: false };

/**
 * Sesión actual de la tienda. Iniciar sesión es opcional para comprar; quien está en la tabla
 * `admins` además puede entrar al panel. Se actualiza sola al entrar o salir.
 */
export function useSesion(): Sesion {
  const [sesion, setSesion] = useState<Sesion>(SIN_SESION);

  useEffect(() => {
    const sb = getSupabase();
    let vivo = true;

    const leer = async (user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null): Promise<void> => {
      if (!user) {
        if (vivo) setSesion({ cargando: false, usuario: null, esAdmin: false });
        return;
      }
      const { data: fila } = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!vivo) return;
      const nombre = typeof user.user_metadata?.nombre === "string" ? user.user_metadata.nombre : "";
      setSesion({
        cargando: false,
        usuario: { id: user.id, email: user.email ?? "", nombre },
        esAdmin: !!fila,
      });
    };

    sb.auth.getUser().then((r: { data: { user: User | null } }) => leer(r.data.user));
    const { data: sub } = sb.auth.onAuthStateChange((_evento: AuthChangeEvent, s: Session | null) => {
      // Se difiere para no hacer consultas dentro del propio callback de autenticación.
      setTimeout(() => leer(s?.user ?? null), 0);
    });
    return () => {
      vivo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return sesion;
}
