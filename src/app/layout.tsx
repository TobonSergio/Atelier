import type { Metadata } from "next";
import { Anton, Inter } from "next/font/google";
import "./globals.css";
import { CarritoProvider } from "@/lib/carrito";
import Cajon from "@/components/carrito/Cajon";

// Tipografía de títulos: condensada y pesada, de cartel de calle. Solo existe en un peso.
const serif = Anton({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: "400",
});

const sans = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sitio = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  ...(sitio ? { metadataBase: new URL(sitio) } : {}),
  title: "Atelier — Showroom",
  description: "Colección Atelier: explora las prendas arrastrando, gira cada pieza y descubre el detalle.",
  openGraph: {
    title: "Atelier — Showroom",
    description: "Pocas prendas, bien hechas. Explora la colección y arma tu look.",
    locale: "es",
    type: "website",
    images: [{ url: "/looks/look-1.png" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" suppressHydrationWarning className={`${serif.variable} ${sans.variable} h-full antialiased`}>
      <head>
        {/* Aplica el tema guardado (o el del sistema) antes de pintar, para que no parpadee. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("tema");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.tema=t}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <CarritoProvider>
          {children}
          <Cajon />
        </CarritoProvider>
      </body>
    </html>
  );
}
