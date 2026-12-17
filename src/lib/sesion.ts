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

/** Traduce los errores de Supabase Auth a mensajes claros. */
export function mensajeAuth(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return "Correo o contraseña incorrectos.";
  if (/already registered|already been registered/i.test(msg)) return "Ya existe una cuenta con ese correo. Prueba a entrar.";
  if (/password/i.test(msg) && /(least|short|weak)/i.test(msg)) return "La contraseña debe tener al menos 6 caracteres.";
  if (/not confirmed/i.test(msg)) return "Confirma tu correo antes de entrar. Te enviamos un enlace al registrarte.";
  if (/rate limit|too many/i.test(msg)) return "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
  if (/signups? (not allowed|are disabled)|signup is disabled/i.test(msg)) return "Crear cuentas está desactivado por ahora.";
  return "No pudimos completar la acción. Inténtalo de nuevo.";
}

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
      // Con correo y contraseña el nombre se guarda como "nombre"; con Google llega como "full_name".
      const meta = user.user_metadata ?? {};
      const candidato = [meta.nombre, meta.full_name, meta.name].find((v) => typeof v === "string" && v.trim());
      const nombre = typeof candidato === "string" ? candidato : "";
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
