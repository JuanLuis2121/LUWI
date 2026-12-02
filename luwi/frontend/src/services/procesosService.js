import { request } from "./api";

// Pipeline de postulantes y procesos de formación.
//
// Forma de cada proceso:
//   { id, estado: "ACTIVO" | "SUSPENDIDO" | "FINALIZADO", etapa: "POR_ASIGNAR" | "EN_FORMACION" | "LISTO",
//     fechaInicio, fechaSuspension, fechaFinalizacion, actualizadoEn,
//     postulante: { id, nombre, correo, telefono, habilidades, puestosAplicados: [{ id, titulo }],
//                   cuenta: "PENDIENTE" | "ACTIVA" | "DESACTIVADA" | "SIN_CUENTA" },
//     puesto: { id, titulo }, empresa: { id, nombre },
//     asignacion: null | { id, ruta: { id, nombre }, porcentaje, cursosHabilitados, totalCursos, duracionHoras } }

export async function getPipeline() {
  const json = await request("/procesos-formacion", {
    fallback: "No se pudo cargar el pipeline de postulantes",
  });
  return {
    procesos: json.data?.procesos ?? [],
    candidatosSinProceso: json.data?.candidatosSinProceso ?? [],
  };
}

export async function iniciarProceso(candidatoId, puestoId) {
  const json = await request("/procesos-formacion", {
    method: "POST",
    body: { candidatoId, puestoId },
    fallback: "No se pudo iniciar el proceso",
  });
  return json.data;
}

// estado: "ACTIVO" | "SUSPENDIDO" | "FINALIZADO". Devuelve el proceso actualizado.
export async function cambiarEstadoProceso(procesoId, estado) {
  const json = await request(`/procesos-formacion/${procesoId}/estado`, {
    method: "PATCH",
    body: { estado },
    fallback: "No se pudo cambiar el estado del proceso",
  });
  return json.data;
}

// Alta de postulante en un puesto (RR. HH. o ADMIN). El backend crea la cuenta, abre el
// proceso de formación en ese puesto y envía la invitación por correo. Si el correo falla,
// devuelve el enlace de activación para compartirlo a mano.
export async function crearPostulante({ nombre, correo, telefono, habilidades, puestoId }) {
  const json = await request("/candidatos", {
    method: "POST",
    body: { nombre, correo, telefono, habilidades, puestoId, puestosAplicados: puestoId ? [puestoId] : [] },
    fallback: "No se pudo registrar el postulante",
  });
  return {
    candidato: json.candidato,
    proceso: json.proceso ?? null,
    correoEnviado: json.correoEnviado !== false,
    enlaceActivacion: json.enlaceActivacion ?? null,
    mensaje: json.message,
  };
}
