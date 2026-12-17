import type { Metadata } from "next";

// El panel no debe aparecer en Google.
export const metadata: Metadata = {
  title: "Atelier — Panel",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
