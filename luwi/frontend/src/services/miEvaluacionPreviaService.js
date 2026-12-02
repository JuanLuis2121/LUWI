import { request } from "./api";

// Evaluación previa al puesto, lado del postulante (BE-8 / FE-8).
// Base: /api/mi-formacion/evaluacion-previa. Nunca devuelve respuestas correctas ni resultados.
const BASE = "/mi-formacion/evaluacion-previa";

/**
 * Estado de mi evaluación previa.
 * { estado: SIN_PROCESO | NO_HABILITADA | PENDIENTE | EN_CURSO | COMPLETADA | CERRADA,
 *   puesto?: { id, titulo }, procesoSuspendido?, evaluacion?: { evaluacionId, titulo, descripcion, totalPreguntas },
 *   intento?: { intentoId, estado, fechaInicio, fechaFinalizacion }, mensaje? }
 */
export async function getMiEvaluacionPrevia() {
  const json = await request(BASE, { fallback: "No se pudo consultar tu evaluación previa" });
  return json.data ?? { estado: "SIN_PROCESO" };
}

/**
 * Empieza (o retoma) el único intento.
 * { intento: { intentoId, ... }, evaluacion: { titulo, descripcion, totalPreguntas, preguntas: [{ _id, pregunta, tipo, opciones }] } }
 */
export async function iniciarMiEvaluacionPrevia() {
  const json = await request(`${BASE}/intento`, {
    method: "POST",
    fallback: "No se pudo iniciar tu evaluación previa",
  });
  return json.data;
}

/** respuestas: [{ pregunta, respuesta }] (respuesta = texto de la opción elegida). */
export async function enviarMiEvaluacionPrevia(intentoId, respuestas) {
  const json = await request(`${BASE}/intento/${intentoId}`, {
    method: "PUT",
    body: { respuestas },
    fallback: "No se pudieron guardar tus respuestas. Inténtalo nuevamente.",
  });
  return { message: json.message, ...json.data };
}
