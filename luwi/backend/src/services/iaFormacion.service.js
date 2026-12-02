// Punto de conexión entre BE-7 / BE-9 y la IA (IA-1, IA-3), con respaldo IA-4.
//
// Este archivo NO llama a Gemini directamente. Busca en ia.service.js estas funciones
// (las hacen Marlon y Wallan); si no existen, fallan, tardan más de 20 s o devuelven
// algo inválido, se usa el respaldo por reglas:
//
//   generarEvaluacionPrevia({ puesto, competencias, preguntasPorCompetencia })
//     puesto:       { titulo, descripcion, requisitos }
//     competencias: [{ id, nombre, categoria }]
//     Debe devolver un arreglo de preguntas:
//       [{ enunciado, opciones: [4 textos], respuestaCorrecta, competencia: id o nombre }]
//
//   proponerCapacitacion({ puesto, brechas, cursos })
//     brechas: [{ competencia: id, nombre, nivel, porcentaje }]  (de la más débil a la más fuerte)
//     cursos:  [{ id, titulo, descripcion, nivel, duracionHoras, competencias: [{ id, nombre }] }]
//     Debe devolver un arreglo ordenado: [{ curso: id, motivo }]
//
// La IA solo recomienda: las respuestas se validan aquí y la decisión es de RR. HH.
import mongoose from "mongoose";
import {
  examenDesdeBanco,
  propuestaPorReglas,
  motivoPorReglas,
  PREGUNTAS_POR_COMPETENCIA,
  MAXIMO_CURSOS_PROPUESTA,
} from "./respaldoReglas.service.js";

export const TIEMPO_MAXIMO_IA_MS = 20000;

const mismo = (a, b) => a != null && b != null && String(a) === String(b);
const normalizar = (t) =>
  String(t ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// Busca una función de ia.service.js sin romper si el archivo o la función no existen.
async function funcionIA(nombre) {
  try {
    const ia = await import("./ia.service.js");
    return typeof ia[nombre] === "function" ? ia[nombre] : null;
  } catch {
    return null;
  }
}

// Ejecuta la IA con tiempo límite. Devuelve el resultado o null si falló o tardó.
export async function conTiempoLimite(promesa, ms = TIEMPO_MAXIMO_IA_MS) {
  let reloj;

  const limite = new Promise((resolver) => {
    reloj = setTimeout(() => {
      console.warn(`[Gemini] Se alcanzó el límite de ${ms} ms.`);
      resolver(null);
    }, ms);
  });

  const respuestaIA = promesa.catch((error) => {
    console.error("[Gemini] Error:", error.status ?? error.name, error.message);
    return null;
  });

  try {
    return await Promise.race([respuestaIA, limite]);
  } finally {
    clearTimeout(reloj);
  }
}

// ---------------------------------------------------------------------------
// Validación de lo que devuelve la IA (funciones puras)
// ---------------------------------------------------------------------------

/**
 * Deja solo las preguntas válidas de la IA, en el formato de Evaluacion.preguntas.
 * - competencias: [{ _id, nombre }] del puesto. La IA puede referirse a ellas por id o por nombre.
 */
export function validarPreguntasIA(crudas, competencias) {
  if (!Array.isArray(crudas)) return [];
  const vistas = new Set();
  const salida = [];

  for (const p of crudas) {
    const enunciado = String(p?.enunciado ?? p?.pregunta ?? "").trim();
    const opciones = Array.isArray(p?.opciones)
      ? p.opciones.map((o) => String(o ?? "").trim()).filter(Boolean)
      : [];
    const correcta = String(p?.respuestaCorrecta ?? "").trim();
    const comp = competencias.find(
      (c) =>
        mismo(c._id, p?.competencia) ||
        normalizar(c.nombre) === normalizar(p?.competencia),
    );

    const valida =
      enunciado.length >= 3 &&
      enunciado.length <= 1000 &&
      opciones.length >= 2 &&
      opciones.length <= 6 &&
      new Set(opciones.map(normalizar)).size === opciones.length &&
      opciones.includes(correcta) &&
      comp &&
      !vistas.has(normalizar(enunciado));

    if (!valida) continue;
    vistas.add(normalizar(enunciado));
    salida.push({
      pregunta: enunciado,
      tipo: "SELECCION_MULTIPLE",
      opciones,
      respuestaCorrecta: correcta,
      competencia: comp._id,
      puntos: 1,
    });
  }
  return salida;
}

/**
 * Deja solo los cursos válidos de la propuesta de la IA.
 * - cursos: cursos disponibles [{ _id, competencias }]
 * - brechas: [{ competencia, nombre, nivel, porcentaje }]
 * Cada curso guarda las brechas que cubre; si la IA no explica el motivo, lo escriben las reglas.
 */
export function validarPropuestaIA(cruda, cursos, brechas) {
  if (!Array.isArray(cruda)) return [];
  const salida = [];

  for (const item of cruda) {
    const id = item?.curso ?? item?.id ?? item?.cursoId;
    const curso = cursos.find((c) => mismo(c._id, id));
    if (!curso || salida.some((s) => mismo(s.curso, curso._id))) continue;

    const cubre = brechas.filter((b) =>
      (curso.competencias ?? []).some((c) => mismo(c, b.competencia)),
    );
    if (cubre.length === 0) continue; // un curso que no toca ninguna brecha no se propone

    const motivo = String(item?.motivo ?? "").trim();
    salida.push({
      curso: curso._id,
      orden: salida.length + 1,
      competencias: cubre.map((b) => b.competencia),
      motivo: (motivo || motivoPorReglas(cubre)).slice(0, 500),
    });
    if (salida.length >= MAXIMO_CURSOS_PROPUESTA) break;
  }
  return salida;
}

// ---------------------------------------------------------------------------
// Lo que usan los controladores
// ---------------------------------------------------------------------------

/**
 * Preguntas de la evaluación previa.
 * Si la IA deja competencias sin preguntas, esas se completan con el banco.
 * Devuelve { preguntas, origen: "IA" | "REGLAS", sinPreguntas: [nombres] }.
 */
export async function generarPreguntasPrevia({ puesto, competencias }) {
  let deIA = [];
  const generar = await funcionIA("generarEvaluacionPrevia");

  if (generar) {
    const cruda = await conTiempoLimite(
      Promise.resolve().then(() =>
        generar({
          puesto: {
            titulo: puesto.titulo,
            descripcion: puesto.descripcion,
            requisitos: puesto.requisitos,
          },
          competencias: competencias.map((c) => ({
            id: String(c._id),
            nombre: c.nombre,
            categoria: c.categoria,
          })),
          preguntasPorCompetencia: PREGUNTAS_POR_COMPETENCIA,
        }),
      ),
    );
    deIA = validarPreguntasIA(cruda, competencias);
  }

  // Competencias que la IA no cubrió (todas, si no hubo IA)
  const faltantes = competencias.filter(
    (c) => !deIA.some((p) => mismo(p.competencia, c._id)),
  );
  const banco = faltantes.length
    ? await examenDesdeBanco(faltantes)
    : { preguntas: [], sinPreguntas: [] };

  const preguntas = [...deIA, ...banco.preguntas].map((p, i) => ({
    ...p,
    orden: i + 1,
  }));

  return {
    preguntas,
    origen: deIA.length > 0 ? "IA" : "REGLAS",
    sinPreguntas: banco.sinPreguntas,
  };
}

/**
 * Cursos de la propuesta de capacitación.
 * Devuelve { cursos, origen: "IA" | "REGLAS", sinCurso: [nombres de brechas sin curso] }.
 */
export async function generarCursosPropuesta({
  puesto,
  brechas,
  cursos,
  nombresCompetencias,
}) {
  const proponer = await funcionIA("proponerCapacitacion");

  if (proponer) {
    const cruda = await conTiempoLimite(
      Promise.resolve().then(() =>
        proponer({
          puesto: { titulo: puesto.titulo, descripcion: puesto.descripcion },
          brechas: brechas.map((b) => ({
            competencia: String(b.competencia),
            nombre: b.nombre,
            nivel: b.nivel,
            porcentaje: b.porcentaje,
          })),
          cursos: cursos.map((c) => ({
            id: String(c._id),
            titulo: c.titulo,
            descripcion: c.descripcion,
            nivel: c.nivel,
            duracionHoras: c.duracionHoras,
            competencias: (c.competencias ?? []).map((id) => ({
              id: String(id),
              nombre: nombresCompetencias.get(String(id)) ?? "",
            })),
          })),
        }),
      ),
    );
    const deIA = validarPropuestaIA(cruda, cursos, brechas);
    if (deIA.length > 0) {
      const cubiertas = new Set(
        deIA.flatMap((c) => c.competencias.map(String)),
      );
      return {
        cursos: deIA,
        origen: "IA",
        sinCurso: brechas
          .filter((b) => !cubiertas.has(String(b.competencia)))
          .map((b) => b.nombre),
      };
    }
  }

  const reglas = propuestaPorReglas(brechas, cursos);
  return { ...reglas, origen: "REGLAS" };
}

export const esObjectId = (v) =>
  typeof v === "string" && mongoose.isObjectIdOrHexString(v);
