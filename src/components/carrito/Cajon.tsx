"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Drawer } from "vaul";
import { precioLinea, useCarrito } from "@/lib/carrito";
import { imagenUrl } from "@/lib/supabase/client";
import Checkout from "./Checkout";

/** Botón de la cabecera: "Bolsa" con contador. Abre el cajón. */
export function BotonBolsa({ className = "" }: { className?: string }) {
  const { cantidad, abrir } = useCarrito();
  return (
    <button
      onClick={abrir}
      aria-label={`Abrir la bolsa, ${cantidad} ${cantidad === 1 ? "artículo" : "artículos"}`}
      className={`flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] transition-opacity hover:opacity-60 ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
        <path d="M5 8h14l-1 12H6L5 8Z" strokeLinejoin="round" />
        <path d="M9 8V6.5a3 3 0 0 1 6 0V8" strokeLinecap="round" />
      </svg>
      Bolsa
      <span
        className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] tracking-normal transition-colors ${
          cantidad > 0 ? "bg-accent text-accent-fg" : "border border-line text-muted"
        }`}
      >
        {cantidad}
      </span>
    </button>
  );
}

const dinero = (n: number) =>
  `$${n.toLocaleString("es", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** Cajón lateral del carrito (estructura de Drawer de 21st, con vaul). */
export default function Cajon() {
  const { lineas, cantidad, total, abierto, abrir, cerrar, quitar, cambiarCantidad } = useCarrito();
  const [paso, setPaso] = useState<"bolsa" | "datos">("bolsa");

  return (
    <Drawer.Root
      open={abierto}
      onOpenChange={(o) => {
        if (o) abrir();
        else {
          cerrar();
          setPaso("bolsa");
        }
      }}
      direction="right"
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[70] bg-foreground/30 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed inset-y-0 right-0 z-[71] flex w-[min(92vw,420px)] flex-col border-l border-line bg-background outline-none">
          <header className="flex items-start justify-between border-b border-line/70 px-6 py-6">
            <div>
              <Drawer.Title className="font-serif text-3xl font-medium leading-none">{paso === "datos" ? "Finalizar" : "Tu bolsa"}</Drawer.Title>
              <Drawer.Description className="mt-2 text-[11px] uppercase tracking-[0.22em] text-muted">
                {cantidad} {cantidad === 1 ? "artículo" : "artículos"}
              </Drawer.Description>
            </div>
            <Drawer.Close
              aria-label="Cerrar la bolsa"
              className="text-[11px] uppercase tracking-[0.22em] transition-opacity hover:opacity-60"
            >
              Cerrar ✕
            </Drawer.Close>
          </header>

          {paso === "datos" ? (
            <Checkout
              onVolver={() => setPaso("bolsa")}
              onCerrar={() => {
                cerrar();
                setPaso("bolsa");
              }}
            />
          ) : (
            <>
          <div className="flex-1 overflow-y-auto px-6 py-4">
            {lineas.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
                <p className="font-serif text-2xl italic text-muted">Tu bolsa está vacía</p>
                <Drawer.Close className="border border-foreground px-6 py-3 text-[11px] uppercase tracking-[0.25em] transition-colors hover:bg-foreground hover:text-background">
                  Seguir explorando
                </Drawer.Close>
              </div>
            ) : (
              <ul className="divide-y divide-line/60">
                {lineas.map((l) => (
                  <li key={`${l.id}-${l.talla}-${l.descuento ?? 0}`} className="flex gap-4 py-5">
                    <div className="h-24 w-20 shrink-0 bg-foreground/[0.04]">
                      <img src={imagenUrl(l.imagen)} alt={l.nombre} className="h-full w-full object-contain" />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-serif text-xl font-medium leading-tight">{l.nombre}</h3>
                        <span className="text-sm">{dinero(precioLinea(l) * l.cantidad)}</span>
                      </div>
                      <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-muted">
                        Talla {l.talla} · {dinero(precioLinea(l))} c/u
                        {l.descuento ? (
                          <>
                            {" "}
                            <s className="opacity-60">{dinero(l.precio)}</s> · Look −{Math.round(l.descuento * 100)}%
                          </>
                        ) : null}
                      </p>
                      <div className="mt-auto flex items-center justify-between pt-3">
                        <div className="flex items-center border border-line">
                          <button
                            onClick={() => cambiarCantidad(l.id, l.talla, l.cantidad - 1, l.descuento)}
                            aria-label={`Quitar una unidad de ${l.nombre}`}
                            className="h-10 w-10 text-sm transition-colors hover:bg-foreground hover:text-background md:h-8 md:w-8"
                          >
                            −
                          </button>
                          <span className="w-8 text-center text-xs" aria-live="polite">
                            {l.cantidad}
                          </span>
                          <button
                            onClick={() => cambiarCantidad(l.id, l.talla, l.cantidad + 1, l.descuento)}
                            aria-label={`Añadir una unidad de ${l.nombre}`}
                            disabled={l.max != null && l.cantidad >= l.max}
                            title={l.max != null && l.cantidad >= l.max ? `Solo quedan ${l.max}` : undefined}
                            className="h-10 w-10 text-sm transition-colors hover:bg-foreground hover:text-background disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-inherit md:h-8 md:w-8"
                          >
                            +
                          </button>
                        </div>
                        <button
                          onClick={() => quitar(l.id, l.talla, l.descuento)}
                          className="text-[10px] uppercase tracking-[0.22em] text-muted underline-offset-4 hover:text-foreground hover:underline"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {lineas.length > 0 && (
            <footer className="border-t border-line/70 px-6 py-5">
              <div className="mb-4 flex items-baseline justify-between">
                <span className="text-[11px] uppercase tracking-[0.22em] text-muted">Total</span>
                <span className="font-serif text-3xl font-medium">{dinero(total)}</span>
              </div>
              <button
                onClick={() => setPaso("datos")}
                className="w-full bg-accent py-4 text-[11px] uppercase tracking-[0.28em] text-accent-fg transition-opacity hover:opacity-90"
              >
                Finalizar pedido
              </button>
            </footer>
          )}
            </>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
