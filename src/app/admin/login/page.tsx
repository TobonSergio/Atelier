"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import { rutaAdmin } from "@/lib/rutas";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError("");
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    setCargando(false);
    if (error) return setError("Correo o contraseña incorrectos.");
    router.replace(rutaAdmin("panel"));
  };

  return (
    <main className="grano flex min-h-screen items-center justify-center px-6">
      <form onSubmit={entrar} className="w-full max-w-sm space-y-5">
        <h1 className="font-serif text-5xl tracking-[0.1em]">ATELIER</h1>
        <p className="text-[11px] uppercase tracking-[0.25em] text-muted">Acceso de administrador</p>
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="Correo"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border border-line bg-transparent px-4 py-3 text-base outline-none focus:border-foreground md:text-sm"
        />
        <input
          type="password"
          required
          autoComplete="current-password"
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full border border-line bg-transparent px-4 py-3 text-base outline-none focus:border-foreground md:text-sm"
        />
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button
          disabled={cargando}
          className="w-full bg-accent py-4 text-[11px] uppercase tracking-[0.28em] text-background disabled:opacity-50"
        >
          {cargando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
