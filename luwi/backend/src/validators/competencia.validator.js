import { z } from "zod";
import { CATEGORIAS_COMPETENCIA } from "../models/Competencia.js";

// Catálogo de competencias (BE-6). Solo el ADMIN lo gestiona.

const nombre = z
  .string({ error: "El nombre es obligatorio." })
  .trim()
  .min(2, "El nombre debe tener al menos 2 caracteres.")
  .max(80, "El nombre no puede superar los 80 caracteres.");

const descripcion = z
  .string()
  .trim()
  .max(300, "La descripción no puede superar los 300 caracteres.");

const categoria = z.preprocess(
  (v) => (typeof v === "string" ? v.trim().toUpperCase() : v),
  z.enum(CATEGORIAS_COMPETENCIA, {
    error: "La categoría debe ser TECNICA, BLANDA u OTRA.",
  }),
);

export const crearCompetenciaValidator = z
  .object({
    nombre,
    descripcion: descripcion.optional(),
    categoria: categoria.optional(),
  })
  .strict();

export const editarCompetenciaValidator = z
  .object({
    nombre: nombre.optional(),
    descripcion: descripcion.optional(),
    categoria: categoria.optional(),
  })
  .strict()
  .refine((datos) => Object.keys(datos).length > 0, "Envía un campo para actualizar.");
