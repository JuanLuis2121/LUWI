import { request } from "./api";

// Catálogo de competencias (backend de Naomi): solo devuelve las ACTIVAS.
// Forma: { _id, nombre, descripcion, categoria: "TECNICA" | "BLANDA" | "OTRA" }
export async function getCompetencias() {
  const json = await request("/competencias", {
    fallback: "No se pudo cargar el catálogo de competencias",
  });
  return Array.isArray(json) ? json : json.data ?? [];
}

// ---- Gestión del catálogo (BE-6 / FE-15). Solo el ADMIN. ----

// Todas, incluidas las desactivadas: { _id, nombre, descripcion, categoria, estado: "ACTIVA" | "INACTIVA" }
export async function getCompetenciasAdmin() {
  const json = await request("/competencias?incluirInactivas=true", {
    fallback: "No se pudo cargar el catálogo de competencias",
  });
  return Array.isArray(json) ? json : json.data ?? [];
}

// datos: { nombre, descripcion?, categoria? }
export const crearCompetencia = (datos) =>
  request("/competencias", { method: "POST", body: datos, fallback: "No se pudo crear la competencia" });

export const editarCompetencia = (id, datos) =>
  request(`/competencias/${id}`, { method: "PUT", body: datos, fallback: "No se pudo actualizar la competencia" });

export const desactivarCompetencia = (id) =>
  request(`/competencias/${id}/desactivar`, { method: "PATCH", fallback: "No se pudo desactivar la competencia" });

export const reactivarCompetencia = (id) =>
  request(`/competencias/${id}/reactivar`, { method: "PATCH", fallback: "No se pudo reactivar la competencia" });

export const CATEGORIAS_COMPETENCIA = {
  TECNICA: "Técnicas",
  BLANDA: "Blandas",
  OTRA: "Otras",
};
