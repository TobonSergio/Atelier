/**
 * Preparación de fotos en el navegador del administrador, antes de subirlas:
 *  - quitarFondo(): recorta la prenda con un modelo de IA (BiRefNet lite, licencia MIT) que corre en el
 *    propio navegador: no hay costo por imagen ni se envía la foto a ningún servicio.
 *  - optimizar(): recorta el espacio vacío, limita el tamaño y convierte a WebP.
 *
 * El modelo (~115 MB con WebGPU, ~225 MB sin ella) se descarga la primera vez y el navegador lo guarda.
 */

export type Progreso = (texto: string, fraccion?: number) => void;

const MODELO = "studioludens/birefnet-lite-512";
const LADO_MAX = 1400;

type Cargado = {
  model: (entrada: Record<string, unknown>) => Promise<Record<string, { dims: number[] } & Record<string, unknown>>>;
  processor: (img: unknown) => Promise<{ pixel_values: unknown }>;
  RawImage: {
    fromBlob: (b: Blob) => Promise<{ width: number; height: number }>;
    fromTensor: (t: unknown) => { resize: (w: number, h: number) => Promise<{ data: Uint8ClampedArray }> };
  };
};

let promesaModelo: Promise<Cargado> | null = null;
// Algunas tarjetas gráficas no soportan el modelo en WebGPU: entonces se usa la CPU (más lento, pero funciona).
let soloCpu = false;

async function cargarModelo(avisar: Progreso): Promise<Cargado> {
  if (promesaModelo) return promesaModelo;
  promesaModelo = (async () => {
    const tf = await import("@huggingface/transformers");
    const gpu = !soloCpu && typeof navigator !== "undefined" && "gpu" in navigator;
    const progress_callback = (p: { status?: string; progress?: number }) => {
      if (p.status === "progress" && typeof p.progress === "number") {
        avisar("Descargando el modelo de recorte (solo la primera vez)…", p.progress / 100);
      }
    };
    const opciones = gpu
      ? { device: "webgpu" as const, dtype: "fp16" as const, progress_callback }
      : { device: "wasm" as const, dtype: "fp32" as const, progress_callback };
    const [model, processor] = await Promise.all([
      tf.AutoModel.from_pretrained(MODELO, opciones),
      tf.AutoProcessor.from_pretrained(MODELO),
    ]);
    return { model, processor, RawImage: tf.RawImage } as unknown as Cargado;
  })();
  // Si falla, que el próximo intento vuelva a empezar.
  promesaModelo.catch(() => {
    promesaModelo = null;
  });
  return promesaModelo;
}

function aCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Devuelve la foto con fondo transparente (PNG). */
export async function quitarFondo(archivo: File, avisar: Progreso = () => {}): Promise<Blob> {
  const { model, processor, RawImage } = await cargarModelo(avisar);
  avisar("Quitando el fondo…");

  const imagen = await RawImage.fromBlob(archivo);
  const { pixel_values } = await processor(imagen);
  let salida;
  try {
    salida = await model({ input_image: pixel_values });
  } catch (e) {
    if (soloCpu) throw e;
    soloCpu = true;
    promesaModelo = null;
    return quitarFondo(archivo, avisar);
  }
  const tensor = (Object.values(salida)[0] ?? null) as unknown as {
    dims: number[];
    sigmoid: () => { mul: (n: number) => { to: (t: string) => unknown } };
    [i: number]: unknown;
  } | null;
  if (!tensor) throw new Error("El modelo no devolvió resultado.");

  // Máscara (0–255) al tamaño original de la foto.
  const mascaraTensor = (tensor as unknown as { [i: number]: { sigmoid: () => { mul: (n: number) => { to: (t: string) => unknown } } } })[0];
  const mascara = await RawImage.fromTensor(mascaraTensor.sigmoid().mul(255).to("uint8")).resize(imagen.width, imagen.height);

  const bmp = await createImageBitmap(archivo);
  const canvas = aCanvas(imagen.width, imagen.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar la imagen.");
  ctx.drawImage(bmp, 0, 0, imagen.width, imagen.height);
  const px = ctx.getImageData(0, 0, imagen.width, imagen.height);
  for (let i = 0; i < mascara.data.length; i++) px.data[i * 4 + 3] = mascara.data[i];
  ctx.putImageData(px, 0, 0);

  return new Promise((ok, fallo) => canvas.toBlob((b) => (b ? ok(b) : fallo(new Error("No se pudo crear la imagen."))), "image/png"));
}

/** Recorta el espacio transparente, limita a LADO_MAX px y convierte a WebP. */
export async function optimizar(origen: Blob, nombreBase: string): Promise<File> {
  const bmp = await createImageBitmap(origen);
  const c1 = aCanvas(bmp.width, bmp.height);
  const x1 = c1.getContext("2d", { willReadFrequently: true });
  if (!x1) throw new Error("No se pudo preparar la imagen.");
  x1.drawImage(bmp, 0, 0);
  const { data, width, height } = x1.getImageData(0, 0, bmp.width, bmp.height);

  // Caja que contiene la prenda (píxeles con algo de opacidad).
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) {
    minX = 0; minY = 0; maxX = width - 1; maxY = height - 1;
  }
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const escala = Math.min(1, LADO_MAX / Math.max(cw, ch));
  const w = Math.max(1, Math.round(cw * escala));
  const h = Math.max(1, Math.round(ch * escala));
  const c2 = aCanvas(w, h);
  const x2 = c2.getContext("2d");
  if (!x2) throw new Error("No se pudo preparar la imagen.");
  x2.imageSmoothingQuality = "high";
  x2.drawImage(c1, minX, minY, cw, ch, 0, 0, w, h);

  const blob: Blob = await new Promise((ok, fallo) =>
    c2.toBlob((b) => (b ? ok(b) : fallo(new Error("No se pudo crear la imagen."))), "image/webp", 0.9),
  );
  return new File([blob], `${nombreBase}.webp`, { type: "image/webp" });
}

/** ¿La imagen ya tiene transparencia real? (si es así no hace falta recortarla) */
export async function tieneTransparencia(archivo: File): Promise<boolean> {
  if (archivo.type === "image/jpeg") return false;
  const bmp = await createImageBitmap(archivo);
  const w = Math.min(bmp.width, 200);
  const h = Math.max(1, Math.round((bmp.height * w) / bmp.width));
  const c = aCanvas(w, h);
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) return false;
  x.drawImage(bmp, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  let claros = 0;
  for (let i = 3; i < d.length; i += 4) if ((d[i] ?? 255) < 200) claros++;
  return claros / (w * h) > 0.05;
}
