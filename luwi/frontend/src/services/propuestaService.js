import { request } from "./api";

// Servicio centralizado de Propuesta de Capacitación personalizada (BE-9 / FE-10).
// Base: /api/procesos-formacion/:procesoId/propuesta

export async function getPropuesta(procesoId) {
  const json = await request(`/procesos-formacion/${procesoId}/propuesta`, {
    fallback: "No se pudo consultar la propuesta de capacitación",
  });
  return json.data;
}

export async function generarPropuesta(procesoId, { regenerar = false } = {}) {
  const json = await request(`/procesos-formacion/${procesoId}/propuesta`, {
    method: "POST",
    body: regenerar ? { regenerar: true } : {},
    fallback: "No se pudo generar la propuesta de capacitación",
  });
  return {
    data: json.data,
    message: json.message ?? "Propuesta generada.",
    avisos: json.avisos ?? [],
  };
}

// cursos: [{ curso: string (id), motivo?: string }]
export async function editarPropuesta(procesoId, cursos) {
  const json = await request(`/procesos-formacion/${procesoId}/propuesta`, {
    method: "PUT",
    body: { cursos },
    fallback: "No se pudieron guardar los cambios de la propuesta",
  });
  return {
    data: json.data,
    message: json.message ?? "Propuesta actualizada.",
  };
}

export async function aprobarPropuesta(procesoId, { habilitarPrimero = true } = {}) {
  const json = await request(`/procesos-formacion/${procesoId}/propuesta/aprobar`, {
    method: "PATCH",
    body: { habilitarPrimero },
    fallback: "No se pudo aprobar y asignar la propuesta",
  });
  return {
    data: json.data,
    message: json.message ?? "Propuesta aprobada y asignada.",
  };
}

export async function descartarPropuesta(procesoId) {
  const json = await request(`/procesos-formacion/${procesoId}/propuesta/descartar`, {
    method: "PATCH",
    fallback: "No se pudo descartar la propuesta",
  });
  return {
    data: json.data,
    message: json.message ?? "Propuesta descartada.",
  };
}
