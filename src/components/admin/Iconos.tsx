import type { ReactNode, SVGProps } from "react";

function Icono({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...p}
    >
      {children}
    </svg>
  );
}

type P = SVGProps<SVGSVGElement>;

export const IconoPedidos = (p: P) => (
  <Icono {...p}>
    <path d="M6 7h12l-1 13H7L6 7Z" />
    <path d="M9 7a3 3 0 0 1 6 0" />
  </Icono>
);

export const IconoPrendas = (p: P) => (
  <Icono {...p}>
    <path d="M9 4 3 7l2 4 2-1v10h10V10l2 1 2-4-6-3a3 3 0 0 1-6 0Z" />
  </Icono>
);

export const IconoLooks = (p: P) => (
  <Icono {...p}>
    <circle cx="12" cy="7" r="3" />
    <path d="M6 21v-4a6 6 0 0 1 12 0v4" />
  </Icono>
);

export const IconoMas = (p: P) => (
  <Icono {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icono>
);

export const IconoCerrar = (p: P) => (
  <Icono {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icono>
);

export const IconoBuscar = (p: P) => (
  <Icono {...p}>
    <circle cx="11" cy="11" r="6" />
    <path d="m20 20-4-4" />
  </Icono>
);

export const IconoPapelera = (p: P) => (
  <Icono {...p}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Icono>
);

export const IconoLapiz = (p: P) => (
  <Icono {...p}>
    <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
    <path d="m13.5 6.5 4 4" />
  </Icono>
);

export const IconoSubir = (p: P) => (
  <Icono {...p}>
    <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M5 19h14" />
  </Icono>
);

export const IconoSalir = (p: P) => (
  <Icono {...p}>
    <path d="M10 5H5v14h5M15 8l4 4-4 4M19 12H9" />
  </Icono>
);

export const IconoSitio = (p: P) => (
  <Icono {...p}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" />
  </Icono>
);

export const IconoOk = (p: P) => (
  <Icono {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icono>
);
