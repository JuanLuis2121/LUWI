// IA-4 · Respaldo por reglas.
// Si Gemini no está configurado, falla o tarda más de 20 segundos, la evaluación
// previa sale del banco de preguntas y la propuesta de capacitación sale de estas
// reglas. Así el flujo nunca se queda trabado por la IA.
//
// Las funciones "puras" (sin base de datos) se exportan aparte para poder probarlas.
import BancoPregunta from "../models/BancoPregunta.js";

export const PREGUNTAS_POR_COMPETENCIA = 3;
export const MAXIMO_CURSOS_PROPUESTA = 8;

const ORDEN_NIVEL_CURSO = { "básico": 1, basico: 1, intermedio: 2, avanzado: 3 };
const mismo = (a, b) => a != null && b != null && String(a) === String(b);

// ---------------------------------------------------------------------------
// Evaluación previa desde el banco
// ---------------------------------------------------------------------------

/**
 * Convierte preguntas del banco al formato de Evaluacion.preguntas.
 * - porCompetencia: [{ competencia, preguntas: [docs de BancoPregunta] }]
 * Devuelve las preguntas intercaladas por competencia (1 de cada una, luego la
 * segunda de cada una...) para que el examen no quede agrupado por tema.
 */
export function preguntasDelBanco(porCompetencia) {
  const salida = [];
  const maximo = Math.max(0, ...porCompetencia.map((g) => g.preguntas.length));

  for (let i = 0; i < maximo; i += 1) {
    for (const grupo of porCompetencia) {
      const p = grupo.preguntas[i];
      if (!p) continue;
      salida.push({
        pregunta: p.enunciado,
        tipo: "SELECCION_MULTIPLE",
        opciones: [...p.opciones],
        respuestaCorrecta: p.respuestaCorrecta,
        competencia: grupo.competencia,
        puntos: 1,
        orden: salida.length + 1,
      });
    }
  }
  return salida;
}

/**
 * Arma el examen con preguntas al azar del banco.
 * - competencias: [{ _id, nombre }]
 * Devuelve { preguntas, sinPreguntas: [nombres de competencias sin preguntas en el banco] }.
 */
export async function examenDesdeBanco(competencias, porCompetencia = PREGUNTAS_POR_COMPETENCIA) {
  const grupos = await Promise.all(
    competencias.map(async (c) => {
      const preguntas = await BancoPregunta.aggregate([
        { $match: { competencia: c._id, activa: true } },
        { $sample: { size: porCompetencia } },
      ]);
      return { competencia: c._id, nombre: c.nombre, preguntas };
    }),
  );

  return {
    preguntas: preguntasDelBanco(grupos),
    sinPreguntas: grupos.filter((g) => g.preguntas.length === 0).map((g) => g.nombre),
  };
}

// ---------------------------------------------------------------------------
// Propuesta de capacitación por reglas
// ---------------------------------------------------------------------------

const lista = (nombres) =>
  nombres.length <= 1
    ? nombres.join("")
    : `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;

/**
 * Frase que explica por qué se recomienda un curso.
 * - cubiertas: brechas que cubre el curso [{ nombre, nivel, porcentaje }]
 */
export function motivoPorReglas(cubiertas) {
  const brechas = cubiertas.filter((b) => b.nivel === "BRECHA");
  const parciales = cubiertas.filter((b) => b.nivel === "PARCIAL");
  const partes = [];

  if (brechas.length) {
    partes.push(
      `Cubre ${lista(brechas.map((b) => b.nombre))}, donde obtuvo ${lista(
        brechas.map((b) => `${Math.round(b.porcentaje)} %`),
      )} en la evaluación previa`,
    );
  }
  if (parciales.length) {
    partes.push(
      `${brechas.length ? "y refuerza" : "Refuerza"} ${lista(
        parciales.map((b) => b.nombre),
      )}, que domina solo en parte`,
    );
  }
  return `${partes.join(" ")}.`.slice(0, 500);
}

/**
 * Elige los cursos que cubren las brechas, de la más débil a la más fuerte.
 * - brechas: [{ competencia, nombre, nivel: "BRECHA"|"PARCIAL", porcentaje }]
 *   (ya ordenadas de la más débil a la más fuerte).
 * - cursos: cursos disponibles [{ _id, titulo, nivel, duracionHoras, competencias: [ids] }]
 * Reglas:
 *   1. Se recorre cada brecha en orden. Si ya la cubre un curso elegido, se salta.
 *   2. Entre los cursos que la cubren se prefiere el que cubre más brechas a la vez;
 *      a igualdad, el de nivel más bajo (BRECHA empieza por lo básico) y luego el más corto.
 *   3. Máximo MAXIMO_CURSOS_PROPUESTA cursos.
 * Devuelve { cursos: [{ curso, orden, competencias, motivo }], sinCurso: [nombres sin curso] }.
 */
export function propuestaPorReglas(brechas, cursos, maximo = MAXIMO_CURSOS_PROPUESTA) {
  const elegidos = [];
  const cubiertas = new Set();
  const sinCurso = [];

  const brechasDe = (curso) =>
    brechas.filter((b) => (curso.competencias ?? []).some((c) => mismo(c, b.competencia)));

  for (const brecha of brechas) {
    const clave = String(brecha.competencia);
    if (cubiertas.has(clave)) continue;
    if (elegidos.length >= maximo) break;

    const candidatos = cursos
      .filter((c) => !elegidos.some((e) => mismo(e.curso._id, c._id)))
      .filter((c) => (c.competencias ?? []).some((id) => mismo(id, brecha.competencia)))
      .map((c) => ({
        curso: c,
        // cuántas brechas todavía sin cubrir resuelve este curso
        nuevas: brechasDe(c).filter((b) => !cubiertas.has(String(b.competencia))).length,
      }))
      .sort(
        (a, b) =>
          b.nuevas - a.nuevas ||
          (ORDEN_NIVEL_CURSO[a.curso.nivel] ?? 9) - (ORDEN_NIVEL_CURSO[b.curso.nivel] ?? 9) ||
          (a.curso.duracionHoras ?? 0) - (b.curso.duracionHoras ?? 0),
      );

    if (candidatos.length === 0) {
      sinCurso.push(brecha.nombre);
      continue;
    }

    const elegido = candidatos[0].curso;
    const cubre = brechasDe(elegido);
    cubre.forEach((b) => cubiertas.add(String(b.competencia)));
    elegidos.push({ curso: elegido, cubre });
  }

  return {
    cursos: elegidos.map((e, i) => ({
      curso: e.curso._id,
      orden: i + 1,
      competencias: e.cubre.map((b) => b.competencia),
      motivo: motivoPorReglas(e.cubre),
    })),
    sinCurso,
  };
}
