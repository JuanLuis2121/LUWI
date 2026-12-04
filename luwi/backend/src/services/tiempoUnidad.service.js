// Mejora 4 · Tiempo mínimo en una unidad antes de poder marcarla como revisada.
// Evita que el postulante complete un curso solo haciendo clic en "Marcar y continuar".
//
// - TEXTO: la mitad del tiempo normal de lectura (200 palabras por minuto).
// - VIDEO: 60 segundos (no se conoce la duración del video) más el texto que acompañe.
// - ENLACE: 30 segundos más el texto que acompañe.
// El resultado se limita entre 15 segundos y 5 minutos.
//
// UNIDAD_FACTOR_TIEMPO (opcional, en el .env) ajusta todos los tiempos: 0 lo desactiva
// (útil para una demostración) y 0.5 los reduce a la mitad.

const PALABRAS_POR_MINUTO = 200;
const MINIMO = 15;
const MAXIMO = 300;
const BASE_POR_TIPO = { TEXTO: 0, VIDEO: 60, ENLACE: 30 };

const factor = () => {
  const f = Number(process.env.UNIDAD_FACTOR_TIEMPO);
  return Number.isFinite(f) && f >= 0 ? f : 1;
};

export function segundosMinimos(unidad) {
  const f = factor();
  if (f === 0) return 0;

  const palabras = String(unidad?.contenido ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const lectura = (palabras / PALABRAS_POR_MINUTO) * 60 * 0.5;
  const base = BASE_POR_TIPO[unidad?.tipo] ?? 0;

  const total = Math.min(MAXIMO, Math.max(MINIMO, Math.round(base + lectura)));
  return Math.round(total * f);
}
