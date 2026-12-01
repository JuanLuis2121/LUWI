import IntentoEvaluacion from "../models/IntentoEvaluacion.js";

/**
 * Resultado de la evaluación previa de un proceso, para RR. HH. (lo usan BE-7, BE-9 y FE-9).
 * Devuelve null si el postulante todavía no la ha enviado.
 * {
 *   intentoId, evaluacionId, fecha, calificacion,
 *   resultadoPorCompetencia: [{ competencia, nombre, correctas, total, porcentaje, nivel }],
 *   brechas: [...solo PARCIAL y BRECHA, de la más débil a la más fuerte],
 *   resumen: texto del resumen (IA o, si la IA falla, reglas)
 * }
 */
export async function resultadoPrevioDelProceso(procesoId) {
  const intento = await IntentoEvaluacion.findOne({
    tipo: "PREVIA",
    proceso: procesoId,
    estado: "FINALIZADO",
  })
    .sort({ fechaFinalizacion: -1 })
    .lean();

  if (!intento) return null;

  const resultado = (intento.resultadoPorCompetencia ?? []).map((r) => ({
    ...r,
    competencia: String(r.competencia),
  }));

  return {
    intentoId: String(intento._id),
    evaluacionId: String(intento.evaluacion),
    fecha: intento.fechaFinalizacion,
    calificacion: intento.calificacion ?? 0,
    resultadoPorCompetencia: resultado,
    brechas: resultado.filter((r) => r.nivel !== "DOMINA"),
    resumen: intento.resumenIA ?? "",
  };
}
