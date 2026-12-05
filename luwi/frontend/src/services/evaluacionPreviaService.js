import { request } from "./api";

// Servicio centralizado de Evaluación Previa lado RR. HH. (BE-7 / FE-7).
// Base: /api/procesos-formacion/:procesoId/evaluacion-previa

export async function getEvaluacionPrevia(procesoId) {
  const json = await request(`/procesos-formacion/${procesoId}/evaluacion-previa`, {
    fallback: "No se pudo consultar la evaluación previa",
  });
  return json.data;
}

export async function generarEvaluacionPrevia(procesoId, { regenerar = false } = {}) {
  const json = await request(`/procesos-formacion/${procesoId}/evaluacion-previa`, {
    method: "POST",
    body: regenerar ? { regenerar: true } : {},
    fallback: "No se pudo generar la evaluación previa",
  });
  return {
    data: json.data,
    message: json.message ?? "Evaluación generada.",
    avisos: json.avisos ?? [],
  };
}

// datos: { pregunta, opciones, respuestaCorrecta, competencia, tipo?, puntos? }
export async function agregarPreguntaPrevia(procesoId, datos) {
  const json = await request(`/procesos-formacion/${procesoId}/evaluacion-previa/preguntas`, {
    method: "POST",
    body: datos,
    fallback: "No se pudo agregar la pregunta",
  });
  return {
    data: json.data,
    message: json.message ?? "Pregunta agregada.",
  };
}

export async function editarPreguntaPrevia(procesoId, preguntaId, datos) {
  const json = await request(
    `/procesos-formacion/${procesoId}/evaluacion-previa/preguntas/${preguntaId}`,
    {
      method: "PUT",
      body: datos,
      fallback: "No se pudo actualizar la pregunta",
    }
  );
  return {
    data: json.data,
    message: json.message ?? "Pregunta actualizada.",
  };
}

export async function eliminarPreguntaPrevia(procesoId, preguntaId) {
  const json = await request(
    `/procesos-formacion/${procesoId}/evaluacion-previa/preguntas/${preguntaId}`,
    {
      method: "DELETE",
      fallback: "No se pudo eliminar la pregunta",
    }
  );
  return {
    data: json.data,
    message: json.message ?? "Pregunta eliminada.",
  };
}

export async function habilitarEvaluacionPrevia(procesoId) {
  const json = await request(`/procesos-formacion/${procesoId}/evaluacion-previa/habilitar`, {
    method: "PATCH",
    fallback: "No se pudo habilitar la evaluación previa",
  });
  return {
    data: json.data,
    message: json.message ?? "Evaluación habilitada.",
    avisos: json.avisos ?? [],
  };
}

export async function cerrarEvaluacionPrevia(procesoId) {
  const json = await request(`/procesos-formacion/${procesoId}/evaluacion-previa/cerrar`, {
    method: "PATCH",
    fallback: "No se pudo cerrar la evaluación previa",
  });
  return {
    data: json.data,
    message: json.message ?? "Evaluación cerrada.",
  };
}

// Mejora 3: permitir (o retirar) que el postulante vea sus respuestas correctas e incorrectas.
export async function revisionEvaluacionPrevia(procesoId, habilitada) {
  const json = await request(`/procesos-formacion/${procesoId}/evaluacion-previa/revision`, {
    method: "PATCH",
    body: { habilitada },
    fallback: "No se pudo actualizar la revisión",
  });
  return { data: json.data, message: json.message };
}
