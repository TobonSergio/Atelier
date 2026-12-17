/**
 * Solo el gancho cromado, que sale de la prenda y se agarra al tubo de la barra.
 *
 * Geometría (viewBox 200 × 92, el ancho del SVG es el 56 % del ancho de la prenda):
 *  - El tubo ocupa y = 12…28 (16 unidades = 4,5 % del ancho de la prenda).
 *  - El alambre sube por delante del tubo, pasa por encima de él y se pierde por detrás.
 *  - El casquillo termina en y = 56, detrás del cuello de la prenda.
 */

/** Degradados compartidos: se montan una sola vez y las perchas los referencian por id. */
export function GradientesPercha() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        <linearGradient id="percha-madera" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4c293" />
          <stop offset="0.5" stopColor="#bb8c55" />
          <stop offset="1" stopColor="#7b5229" />
        </linearGradient>
        <linearGradient id="percha-cromo" gradientUnits="userSpaceOnUse" x1="94" y1="0" x2="106" y2="0">
          <stop offset="0" stopColor="#6a6e73" />
          <stop offset="0.35" stopColor="#f8f9fa" />
          <stop offset="0.7" stopColor="#b3b7bc" />
          <stop offset="1" stopColor="#5a5e63" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export default function Percha() {
  return (
    <svg
      viewBox="0 0 200 92"
      aria-hidden
      className="relative z-0 mx-auto block w-[56%] overflow-visible [filter:drop-shadow(0_3px_2px_rgba(0,0,0,0.32))]"
    >
      {/* Casquillo metálico donde entra el gancho */}
      <rect x="94.5" y="38" width="11" height="18" rx="2.5" fill="url(#percha-cromo)" stroke="#474b4f" strokeWidth="0.6" />
      <path d="M95 46 H105" stroke="#474b4f" strokeOpacity="0.5" strokeWidth="0.6" />

      {/* Alambre del gancho: sube por delante del tubo... */}
      <path d="M100 40 V16" stroke="url(#percha-cromo)" strokeWidth="4" fill="none" />
      {/* ...rodea el tubo por arriba y se pierde por detrás */}
      <path d="M100 17 C100 4 113 2 115.5 9 L115.5 11.5" stroke="#aeb3b8" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M100.6 15 C100.8 6.5 111 4.5 113.6 9.5" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1" fill="none" strokeLinecap="round" />
    </svg>
  );
}
