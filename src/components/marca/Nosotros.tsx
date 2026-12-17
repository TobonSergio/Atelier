import { EJEMPLO, NOSOTROS } from "@/lib/marca";

/** Sección "Nosotros": quién está detrás de la marca. */
export default function Nosotros() {
  return (
    <section id="nosotros" className="scroll-mt-16 border-t border-line bg-background px-6 py-24 text-foreground md:px-12 md:py-32">
      <div className="grid gap-14 md:grid-cols-[1.2fr_1fr] md:gap-20">
        <div>
          <h2 className="font-serif text-5xl leading-[0.95] md:text-7xl">{NOSOTROS.titulo}</h2>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-muted">{NOSOTROS.texto}</p>
          {EJEMPLO && <p className="mt-6 text-[11px] uppercase tracking-[0.22em] text-accent">Texto de ejemplo</p>}
        </div>
        <ul className="flex flex-col">
          {NOSOTROS.puntos.map((p) => (
            <li key={p.titulo} className="border-t border-line py-6 first:border-t-0 first:pt-0">
              <h3 className="font-serif text-2xl tracking-[0.06em]">{p.titulo}</h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{p.detalle}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
