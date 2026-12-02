import { z } from "zod";
import mongoose from "mongoose";

export const puestoSchema = z.object({
  titulo: z
    .string()
    .trim()
    .min(3, "El título debe tener al menos 3 caracteres.")
    .max(120, "El título no puede superar los 120 caracteres."),

  // Solo la envía el ADMIN (elige la empresa). RR. HH. usa la de su sesión.
  empresa: z
    .string()
    .refine(
      (id) => mongoose.isObjectIdOrHexString(id),
      "Debes seleccionar una empresa válida.",
    )
    .optional(),

  descripcion: z
    .string()
    .trim()
    .min(1, "La descripción es obligatoria.")
    .max(2000, "La descripción no puede superar los 2000 caracteres."),

  requisitos: z
    .string()
    .trim()
    .min(1, "Los requisitos son obligatorios.")
    .max(2000, "Los requisitos no pueden superar los 2000 caracteres."),

  // Competencias del catálogo que exige el puesto (BE-6).
  // Antes Zod las descartaba en silencio porque no estaban en el esquema.
  competencias: z
    .array(
      z
        .string()
        .refine(
          (id) => mongoose.isObjectIdOrHexString(id),
          "Una de las competencias no es válida.",
        ),
    )
    .max(20, "Un puesto no puede tener más de 20 competencias.")
    .refine(
      (ids) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length,
      "No repitas competencias.",
    )
    .optional(),
});
