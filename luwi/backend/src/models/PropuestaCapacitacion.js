import mongoose from "mongoose";

// Propuesta de capacitación (BD-3).
// Es la lista de cursos que la IA (o las reglas de respaldo) recomienda a un
// postulante según sus brechas, ANTES de que RR. HH. la apruebe. Al aprobarla
// se crea una AsignacionRuta con origen PERSONALIZADA que apunta aquí.

export const ORIGENES_PROPUESTA = ["IA", "REGLAS"];
export const ESTADOS_PROPUESTA = ["PROPUESTA", "APROBADA", "DESCARTADA"];

const cursoPropuestoSchema = new mongoose.Schema(
  {
    curso: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Curso",
      required: true,
    },
    orden: { type: Number, required: true, min: 1 },
    // Competencias (con BRECHA o PARCIAL) que cubre este curso
    competencias: [{ type: mongoose.Schema.Types.ObjectId, ref: "Competencia" }],
    // Frase que explica por qué se recomienda (la escribe la IA o las reglas)
    motivo: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },
  { _id: false }
);

const propuestaCapacitacionSchema = new mongoose.Schema(
  {
    proceso: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProcesoFormacion",
      required: true,
    },
    // Se copia del proceso para validar permisos de RR. HH. rápidamente
    empresa: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Empresa",
      required: true,
    },
    // Intento de la evaluación previa del que salen las brechas
    intento: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "IntentoEvaluacion",
      required: false,
    },
    cursos: {
      type: [cursoPropuestoSchema],
      validate: [
        {
          validator: (cursos) => cursos.length > 0,
          message: "La propuesta debe tener al menos un curso.",
        },
        {
          validator: (cursos) =>
            new Set(cursos.map((c) => String(c.curso))).size === cursos.length,
          message: "No puede haber cursos repetidos en la propuesta.",
        },
        {
          validator: (cursos) =>
            new Set(cursos.map((c) => c.orden)).size === cursos.length,
          message: "No puede haber dos cursos con el mismo orden.",
        },
      ],
    },
    // IA: la generó Gemini. REGLAS: la IA falló y se usó el respaldo (IA-4).
    origen: {
      type: String,
      enum: ORIGENES_PROPUESTA,
      required: true,
    },
    estado: {
      type: String,
      enum: ESTADOS_PROPUESTA,
      default: "PROPUESTA",
    },
    // Quién la aprobó (o descartó) y cuándo
    aprobadaPor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    fechaAprobacion: { type: Date },
    descartadaPor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    fechaDescarte: { type: Date },
  },
  { timestamps: true }
);

propuestaCapacitacionSchema.pre("validate", function () {
  if (this.estado === "APROBADA") {
    if (!this.aprobadaPor) {
      this.invalidate("aprobadaPor", "Hay que indicar quién aprobó la propuesta.");
    }
    if (!this.fechaAprobacion) this.fechaAprobacion = new Date();
  }
  if (this.estado === "DESCARTADA" && !this.fechaDescarte) {
    this.fechaDescarte = new Date();
  }
});

// Una sola propuesta pendiente (PROPUESTA) por proceso.
// Las APROBADAS y DESCARTADAS quedan de historial.
propuestaCapacitacionSchema.index(
  { proceso: 1 },
  {
    unique: true,
    partialFilterExpression: { estado: "PROPUESTA" },
  }
);

// Listados de RR. HH. por empresa
propuestaCapacitacionSchema.index({ empresa: 1, estado: 1 });

export default mongoose.model("PropuestaCapacitacion", propuestaCapacitacionSchema);
