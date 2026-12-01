import { z } from "zod";
import mongoose from "mongoose";

const esId = (v) => typeof v === "string" && mongoose.isObjectIdOrHexString(v);

// Body de PUT /propuesta: la lista final, en el orden en que se quiere.
export const editarPropuestaValidator = z.object({
  cursos: z
    .array(
      z.object({
        curso: z.string({ error: "Indica el curso." }).refine(esId, "Curso inválido."),
        motivo: z.string().trim().max(500, "El motivo no puede superar 500 caracteres.").optional(),
      }),
      { error: "Envía la lista de cursos." },
    )
    .min(1, "La propuesta debe tener al menos un curso.")
    .max(15, "La propuesta no puede tener más de 15 cursos.")
    .refine(
      (cursos) => new Set(cursos.map((c) => c.curso)).size === cursos.length,
      "No puede haber cursos repetidos.",
    ),
});
