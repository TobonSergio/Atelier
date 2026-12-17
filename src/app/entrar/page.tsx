import type { Metadata } from "next";
import Acceso from "@/components/cuenta/Acceso";

export const metadata: Metadata = {
  title: "Atelier — Entrar",
  description: "Entra o crea tu cuenta para ver tus pedidos y comprar más rápido.",
};

export default function Page() {
  return <Acceso />;
}
