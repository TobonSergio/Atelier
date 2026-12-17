"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthUI } from "@/components/ui/auth-ui";
import { getSupabase } from "@/lib/supabase/client";
import { mensajeAuth, useSesion } from "@/lib/sesion";
import { rutaAdmin } from "@/lib/rutas";

/**
 * Página de acceso única: clientes (opcional para comprar) y administradores.
 * Quien está en la tabla `admins` va directo al panel; el resto vuelve a la tienda.
 */
export default function Acceso() {
  const router = useRouter();
  const sesion = useSesion();

  // Si ya hay sesión, no tiene sentido ver el formulario.
  useEffect(() => {
    if (sesion.cargando || !sesion.usuario) return;
    router.replace(sesion.esAdmin ? rutaAdmin("panel") : "/");
  }, [sesion, router]);

  // El botón de Google solo aparece cuando ya está activado en Supabase (ver DEPLOY.md).
  const conGoogle = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "true";

  return (
    <AuthUI
      homeHref="/"
      onGoogle={
        conGoogle
          ? () => {
              // Google devuelve al visitante a esta misma página; el efecto de arriba lo envía a la tienda o al panel.
              void getSupabase().auth.signInWithOAuth({
                provider: "google",
                options: { redirectTo: `${window.location.origin}/entrar` },
              });
            }
          : undefined
      }
      onSignIn={async ({ email, password }) => {
        const sb = getSupabase();
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) return mensajeAuth(error.message);
        const { data: fila } = await sb.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
        router.replace(fila ? rutaAdmin("panel") : "/");
      }}
      onSignUp={async ({ name, email, password }) => {
        if (name.length < 2) return "Escribe tu nombre.";
        if (password.length < 6) return "La contraseña debe tener al menos 6 caracteres.";
        const { data, error } = await getSupabase().auth.signUp({
          email,
          password,
          options: { data: { nombre: name } },
        });
        if (error) return mensajeAuth(error.message);
        // Con "confirmar correo" activo en Supabase no hay sesión hasta que el cliente confirma.
        if (!data.session) {
          return { aviso: "Casi listo: te enviamos un correo para confirmar tu cuenta. Después vuelve aquí y entra." };
        }
        router.replace("/");
      }}
    />
  );
}
