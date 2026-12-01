import mongoose from "mongoose";

// Banco de preguntas por competencia (BD-7).
// Lo usa el respaldo por reglas (IA-4): si Gemini falla o tarda, la evaluación
// previa se arma con preguntas de este banco. Se carga con `npm run seed:demo`.
// Tiene la misma forma que pide IA-1: enunciado, 4 opciones, respuesta correcta
// y competencia, para que el backend las trate igual venga de donde venga.

export const NIVELES_PREGUNTA = ["básico", "intermedio", "avanzado"];

const bancoPreguntaSchema = new mongoose.Schema(
  {
    competencia: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Competencia",
      required: true,
    },
    enunciado: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 1000,
    },
    opciones: {
      type: [String],
      validate: [
        {
          validator: (o) => o.length === 4,
          message: "Cada pregunta del banco debe tener 4 opciones.",
        },
        {
          validator: (o) => new Set(o.map((x) => x.trim().toLowerCase())).size === o.length,
          message: "Las opciones no pueden repetirse.",
        },
      ],
    },
    respuestaCorrecta: {
      type: String,
      required: true,
      trim: true,
    },
    nivel: {
      type: String,
      enum: NIVELES_PREGUNTA,
      default: "básico",
    },
    activa: { type: Boolean, default: true },
  },
  { timestamps: true }
);

bancoPreguntaSchema.pre("validate", function () {
  this.opciones = (this.opciones || []).map((o) => String(o).trim());
  if (this.respuestaCorrecta && !this.opciones.includes(this.respuestaCorrecta)) {
    this.invalidate(
      "respuestaCorrecta",
      "La respuesta correcta debe ser una de las opciones."
    );
  }
});

// El mismo enunciado no se repite dentro de una competencia (el seed es idempotente)
bancoPreguntaSchema.index({ competencia: 1, enunciado: 1 }, { unique: true });
bancoPreguntaSchema.index({ competencia: 1, activa: 1 });

export default mongoose.model("BancoPregunta", bancoPreguntaSchema);
