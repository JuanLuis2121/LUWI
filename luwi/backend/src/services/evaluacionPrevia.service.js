// Lógica de la evaluación previa al puesto (BE-8).
// Las funciones de cálculo son puras (sin base de datos) para poder probarlas fácilmente.

// Los umbrales (80 % DOMINA, 50 % PARCIAL) y el cálculo del nivel viven en el
// modelo IntentoEvaluacion (BD-2). Aquí se reutilizan para no tener dos copias.
import {
  UMBRAL_DOMINA,
  UMBRAL_PARCIAL,
  nivelPorPorcentaje,
} from "../models/IntentoEvaluacion.js";

export { UMBRAL_DOMINA, UMBRAL_PARCIAL };
export const nivelDePorcentaje = nivelPorPorcentaje;
export const TIEMPO_MAXIMO_IA_MS = 20000;

const redondear = (n) => Math.round(n * 100) / 100;

/**
 * Agrupa las respuestas calificadas por competencia.
 * - preguntas: preguntas vigentes de la evaluación ({ _id, competencia, puntos }).
 * - calificadas: [{ pregunta, esCorrecta }].
 * - nombres: Map(idCompetencia -> nombre).
 * Devuelve [{ competencia, nombre, correctas, total, porcentaje, nivel }],
 * ordenado de la competencia más débil a la más fuerte.
 */
export function resultadoPorCompetencia(preguntas, calificadas, nombres = new Map()) {
  const correctaPor = new Map(calificadas.map((c) => [String(c.pregunta), Boolean(c.esCorrecta)]));
  const grupos = new Map();

  for (const p of preguntas) {
    if (!p.competencia) continue;
    const clave = String(p.competencia);
    const g = grupos.get(clave) ?? { competencia: p.competencia, correctas: 0, total: 0 };
    g.total += 1;
    if (correctaPor.get(String(p._id))) g.correctas += 1;
    grupos.set(clave, g);
  }

  return [...grupos.values()]
    .map((g) => {
      const porcentaje = redondear((g.correctas / g.total) * 100);
      return {
        competencia: g.competencia,
        nombre: nombres.get(String(g.competencia)) ?? "",
        correctas: g.correctas,
        total: g.total,
        porcentaje,
        nivel: nivelDePorcentaje(porcentaje),
      };
    })
    .sort((a, b) => a.porcentaje - b.porcentaje);
}

const lista = (nombres) =>
  nombres.length <= 1 ? nombres.join("") : `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;

/**
 * Resumen por reglas: se usa si la IA no está disponible, falla o tarda demasiado.
 */
export function resumenPorReglas({ puesto, resultado, calificacion }) {
  const nombre = (r) => r.nombre || "una competencia";
  const domina = resultado.filter((r) => r.nivel === "DOMINA").map(nombre);
  const parcial = resultado.filter((r) => r.nivel === "PARCIAL").map(nombre);
  const brecha = resultado.filter((r) => r.nivel === "BRECHA").map(nombre);

  const partes = [
    `Resultado general de la evaluación previa${puesto ? ` para el puesto ${puesto}` : ""}: ${calificacion}%.`,
  ];

  if (domina.length) partes.push(`Domina ${lista(domina)}.`);
  if (parcial.length) partes.push(`Tiene un dominio parcial de ${lista(parcial)}, que conviene reforzar.`);
  if (brecha.length) partes.push(`Las brechas principales están en ${lista(brecha)}; ahí debe enfocarse la capacitación.`);
  if (!parcial.length && !brecha.length) partes.push("No se detectaron brechas en las competencias evaluadas.");

  partes.push("Este resultado es una recomendación de apoyo; la decisión final corresponde a la empresa.");

  return partes.join(" ");
}

const conTiempoLimite = (promesa, ms) =>
  Promise.race([
    promesa,
    new Promise((_, rechazar) =>
      setTimeout(() => rechazar(new Error("La IA tardó demasiado en responder.")), ms),
    ),
  ]);

/**
 * Pide a la IA el resumen de las brechas. Usa la función explicarBrechas del
 * servicio de IA (IA-2, Wallan) si ya existe; si no existe, falla o tarda más de 20 s,
 * se usa el resumen por reglas. Nunca lanza error: el postulante siempre termina su evaluación.
 * Devuelve { texto, origen: "IA" | "REGLAS" }.
 */
export async function resumirBrechas({ puesto, resultado, calificacion }) {
  try {
    const ia = await import("./ia.service.js");

    if (typeof ia.explicarBrechas === "function") {
      const texto = await conTiempoLimite(
        Promise.resolve(ia.explicarBrechas({ puesto, resultadoPorCompetencia: resultado, calificacion })),
        TIEMPO_MAXIMO_IA_MS,
      );

      if (typeof texto === "string" && texto.trim()) {
        return { texto: texto.trim().slice(0, 4000), origen: "IA" };
      }
    }
  } catch (error) {
    console.error("Resumen de brechas con IA no disponible, se usa el de reglas:", error.message);
  }

  return { texto: resumenPorReglas({ puesto, resultado, calificacion }), origen: "REGLAS" };
}
