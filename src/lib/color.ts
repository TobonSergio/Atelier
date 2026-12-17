/** Paleta de la ficha de detalle, derivada del color de la prenda. */
export type Paleta = {
  background: string;
  foreground: string;
  muted: string;
  line: string;
  accent: string;
  /** Texto sobre el color de acento (botón principal). */
  onAccent: string;
};

type Hsl = { h: number; s: number; l: number };

function rgbAHsl(r: number, g: number, b: number): Hsl {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

const hsl = (h: number, s: number, l: number) =>
  `hsl(${Math.round(h)} ${Math.round(Math.min(1, Math.max(0, s)) * 100)}% ${Math.round(Math.min(1, Math.max(0, l)) * 100)}%)`;

/**
 * Color dominante de una imagen con transparencia: ignora los píxeles vacíos y agrupa
 * los colores parecidos. Devuelve null si el navegador no deja leer la imagen (CORS).
 */
export async function colorDominante(src: string): Promise<[number, number, number] | null> {
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    await img.decode();

    const lado = 64;
    const canvas = document.createElement("canvas");
    canvas.width = lado;
    canvas.height = lado;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, lado, lado);
    const { data } = ctx.getImageData(0, 0, lado, lado);

    const grupos = new Map<number, { n: number; r: number; g: number; b: number }>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const clave = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const grupo = grupos.get(clave) ?? { n: 0, r: 0, g: 0, b: 0 };
      grupo.n++;
      grupo.r += r;
      grupo.g += g;
      grupo.b += b;
      grupos.set(clave, grupo);
    }
    let mejor: { n: number; r: number; g: number; b: number } | null = null;
    for (const g of grupos.values()) if (!mejor || g.n > mejor.n) mejor = g;
    if (!mejor) return null;
    return [mejor.r / mejor.n, mejor.g / mejor.n, mejor.b / mejor.n];
  } catch {
    return null;
  }
}

/**
 * Paleta a partir del color de la prenda. La prenda nunca se confunde con el fondo:
 * una prenda oscura va sobre un fondo claro teñido de su tono, y una clara sobre uno profundo.
 */
export function paletaDesde([r, g, b]: [number, number, number]): Paleta {
  const { h, s, l } = rgbAHsl(r, g, b);
  const sat = Math.min(s, 0.75);
  const prendaOscura = l < 0.55;

  if (prendaOscura) {
    return {
      background: hsl(h, sat * 0.9 + 0.04, 0.64),
      foreground: hsl(h, sat * 0.7, 0.08),
      muted: hsl(h, sat * 0.5, 0.22),
      line: hsl(h, sat * 0.5, 0.45),
      accent: hsl(h, Math.max(sat, 0.25), Math.min(l, 0.2)),
      onAccent: hsl(h, sat * 0.4, 0.94),
    };
  }
  return {
    background: hsl(h, sat * 0.85 + 0.05, 0.27),
    foreground: hsl(h, sat * 0.3, 0.95),
    muted: hsl(h, sat * 0.3, 0.8),
    line: hsl(h, sat * 0.4, 0.45),
    accent: hsl(h, Math.max(sat, 0.3), 0.8),
    onAccent: hsl(h, sat * 0.6, 0.12),
  };
}
