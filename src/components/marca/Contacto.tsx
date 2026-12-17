import { CONTACTO, EJEMPLO } from "@/lib/marca";

/** Sección "Contacto" con los canales de la tienda y el pie de página. */
export default function Contacto() {
  return (
    <section id="contacto" className="scroll-mt-16 border-t border-line bg-background px-6 pb-10 pt-24 text-foreground md:px-12 md:pt-32">
      <div className="grid gap-14 md:grid-cols-[1.2fr_1fr] md:gap-20">
        <div>
          <h2 className="font-serif text-5xl leading-[0.95] md:text-7xl">{CONTACTO.titulo}</h2>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted">{CONTACTO.texto}</p>
          <a
            href={CONTACTO.canales[0]?.href ?? "#"}
            className="mt-8 inline-flex h-12 items-center bg-accent px-8 text-[11px] uppercase tracking-[0.26em] text-accent-fg transition-opacity hover:opacity-90"
          >
            Escríbenos
          </a>
          {EJEMPLO && <p className="mt-6 text-[11px] uppercase tracking-[0.22em] text-accent">Datos de ejemplo</p>}
        </div>
        <dl className="flex flex-col">
          {CONTACTO.canales.map((c) => (
            <div key={c.etiqueta} className="flex flex-col gap-1 border-t border-line py-5 first:border-t-0 first:pt-0">
              <dt className="text-[11px] uppercase tracking-[0.22em] text-muted">{c.etiqueta}</dt>
              <dd className="text-lg">
                {c.href ? (
                  <a href={c.href} className="underline-offset-4 transition-opacity hover:underline hover:opacity-70">
                    {c.valor}
                  </a>
                ) : (
                  c.valor
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <footer className="mt-20 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-[11px] uppercase tracking-[0.22em] text-muted">
        <span className="font-serif text-xl tracking-[0.1em] text-foreground">ATELIER</span>
        <span>© Atelier. Todos los derechos reservados</span>
      </footer>
    </section>
  );
}
