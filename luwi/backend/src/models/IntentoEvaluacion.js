import mongoose from "mongoose";
import { TIPOS_EVALUACION } from "./Evaluacion.js";

export const ESTADOS_INTENTO = ["EN_CURSO", "FINALIZADO"];
export const RESULTADOS = ["APROBADO", "REPROBADO"];

// Máximo de intentos por evaluación en cada asignación (acordado con el equipo)
export const MAX_INTENTOS = 2;

// Nivel por competencia (BD-2 / IA-2). Lo calculan las reglas, no la IA:
//   80 % o más -> DOMINA, de 50 % a 79 % -> PARCIAL, menos de 50 % -> BRECHA.
export const NIVELES_COMPETENCIA = ["DOMINA", "PARCIAL", "BRECHA"];
export const UMBRAL_DOMINA = 80;
export const UMBRAL_PARCIAL = 50;

export const nivelPorPorcentaje = (porcentaje) => {
  if (porcentaje >= UMBRAL_DOMINA) return "DOMINA";
  if (porcentaje >= UMBRAL_PARCIAL) return "PARCIAL";
  return "BRECHA";
};

// Resultado de una competencia dentro de un intento de evaluación previa.
// porcentaje y nivel se recalculan siempre a partir de correctas/total, así
// el resultado es el mismo sin importar quién lo guarde.
const resultadoCompetenciaSchema = new mongoose.Schema(
  {
    competencia: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Competencia",
      required: true,
    },
    // Copia del nombre, para mostrar el resultado aunque luego se edite el catálogo
    nombre: { type: String, trim: true },
    correctas: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 1 },
    porcentaje: { type: Number, min: 0, max: 100 },
    nivel: { type: String, enum: NIVELES_COMPETENCIA },
  },
  { _id: false }
);

resultadoCompetenciaSchema.pre("validate", function () {
  if (this.correctas > this.total) {
    this.invalidate("correctas", "Las respuestas correctas no pueden superar el total.");
    return;
  }
  this.porcentaje = Math.round((this.correctas / this.total) * 10000) / 100;
  this.nivel = nivelPorPorcentaje(this.porcentaje);
});

// Respuesta a una pregunta. "pregunta" es el _id de la pregunta dentro de
// Evaluacion.preguntas. esCorrecta y puntosObtenidos los calcula el servidor.
const respuestaSchema = new mongoose.Schema(
  {
    pregunta: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    respuesta: { type: String, required: true, trim: true },
    esCorrecta: { type: Boolean, default: false },
    puntosObtenidos: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

// Un documento = un intento de un postulante en una evaluación,
// dentro de una asignación y un proceso de formación concretos.
const intentoEvaluacionSchema = new mongoose.Schema(
  {
    evaluacion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Evaluacion",
      required: true,
    },
    // Copia del tipo de la evaluación. Los intentos de una evaluación PREVIA
    // no pertenecen a ningún curso ni asignación.
    tipo: {
      type: String,
      enum: TIPOS_EVALUACION,
      default: "CURSO",
    },
    // Curso original (para consultar resultados por curso). Solo en CURSO.
    curso: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Curso",
      required: function () {
        return this.tipo !== "PREVIA";
      },
    },
    // Misma estructura que ProgresoUnidad. Solo en CURSO.
    asignacion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AsignacionRuta",
      required: function () {
        return this.tipo !== "PREVIA";
      },
    },
    // _id del curso dentro de AsignacionRuta.cursos. Solo en CURSO.
    cursoAsignadoId: {
      type: mongoose.Schema.Types.ObjectId,
      required: function () {
        return this.tipo !== "PREVIA";
      },
    },
    proceso: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProcesoFormacion",
      required: true,
    },
    postulante: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Candidato",
      required: true,
    },
    // Se copia del proceso para validar permisos de RR. HH. rápidamente
    empresa: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Empresa",
      required: true,
    },

    numeroIntento: {
      type: Number,
      required: true,
      min: 1,
      max: [MAX_INTENTOS, `Solo se permiten ${MAX_INTENTOS} intentos por evaluación.`],
    },
    estado: {
      type: String,
      enum: ESTADOS_INTENTO,
      default: "EN_CURSO",
    },

    respuestas: { type: [respuestaSchema], default: [] },

    // Se copian al finalizar para que el resultado no cambie si luego se
    // edita la evaluación
    puntajeObtenido: { type: Number, default: 0, min: 0 },
    puntajeTotal: { type: Number, default: 0, min: 0 },
    puntajeMinimoAprobar: { type: Number, default: 70, min: 0, max: 100 },

    // Porcentaje 0-100 (mismo formato que Progreso.calificacionEvaluacion)
    calificacion: { type: Number, min: 0, max: 100 },
    resultado: { type: String, enum: RESULTADOS },

    // Solo en PREVIA: resultado por competencia (lo calcula el servidor al
    // enviar las respuestas) y el resumen que redacta la IA (o las reglas).
    resultadoPorCompetencia: { type: [resultadoCompetenciaSchema], default: [] },
    resumenIA: { type: String, trim: true, maxlength: 5000, default: "" },

    fechaInicio: { type: Date, default: Date.now },
    fechaFinalizacion: { type: Date },
  },
  { timestamps: true }
);

intentoEvaluacionSchema.pre("validate", function () {
  const ids = this.respuestas.map((r) => String(r.pregunta));
  if (new Set(ids).size !== ids.length) {
    this.invalidate("respuestas", "No puede haber dos respuestas para la misma pregunta.");
  }

  const comps = this.resultadoPorCompetencia.map((r) => String(r.competencia));
  if (new Set(comps).size !== comps.length) {
    this.invalidate(
      "resultadoPorCompetencia",
      "No puede haber dos resultados para la misma competencia."
    );
  }

  if (this.estado === "FINALIZADO") {
    if (this.puntajeObtenido > this.puntajeTotal) {
      this.invalidate("puntajeObtenido", "El puntaje obtenido no puede superar el total.");
    }
    if (!this.fechaFinalizacion) this.fechaFinalizacion = new Date();

    this.calificacion =
      this.puntajeTotal > 0
        ? Math.round((this.puntajeObtenido / this.puntajeTotal) * 10000) / 100
        : 0;
    this.resultado =
      this.calificacion >= this.puntajeMinimoAprobar ? "APROBADO" : "REPROBADO";
  }
  
});

// Un solo intento con ese número por evaluación y asignación
intentoEvaluacionSchema.index(
  { asignacion: 1, evaluacion: 1, numeroIntento: 1 },
  { unique: true }
);

// Solo un intento EN_CURSO a la vez (evita duplicados si se da doble clic en "iniciar")
intentoEvaluacionSchema.index(
  { asignacion: 1, evaluacion: 1, postulante: 1 },
  { unique: true, partialFilterExpression: { estado: "EN_CURSO" } }
);

// Consultas de resultados
intentoEvaluacionSchema.index({ postulante: 1, fechaFinalizacion: -1 });
intentoEvaluacionSchema.index({ curso: 1 });
intentoEvaluacionSchema.index({ proceso: 1 });
intentoEvaluacionSchema.index({ empresa: 1, evaluacion: 1 });

export default mongoose.model("IntentoEvaluacion", intentoEvaluacionSchema);