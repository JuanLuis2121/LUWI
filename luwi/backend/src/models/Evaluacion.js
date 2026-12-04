import mongoose from "mongoose";

export const TIPOS_PREGUNTA = ["SELECCION_MULTIPLE", "VERDADERO_FALSO"];
export const OPCIONES_VERDADERO_FALSO = ["Verdadero", "Falso"];

// CURSO: examen de un curso (lo que ya existía).
// PREVIA: evaluación previa de un puesto, para un proceso de formación (BD-1).
export const TIPOS_EVALUACION = ["CURSO", "PREVIA"];

// Estados de las evaluaciones de CURSO (los que ya usan los controladores).
export const ESTADOS_EVALUACION = ["BORRADOR", "PUBLICADA", "INACTIVA"];

// Estados de la evaluación PREVIA:
//   BORRADOR   -> RR. HH. la está revisando.
//   HABILITADA -> el postulante ya la puede tomar.
//   CERRADA    -> el postulante terminó (o RR. HH. la cerró).
export const ESTADOS_EVALUACION_PREVIA = ["BORRADOR", "HABILITADA", "CERRADA"];

// Estados que admite cada tipo
export const ESTADOS_POR_TIPO = {
  CURSO: ESTADOS_EVALUACION,
  PREVIA: ESTADOS_EVALUACION_PREVIA,
};

// IA: la generó Gemini. MANUAL: la armó una persona. REGLAS: salió del banco
// de preguntas porque la IA falló (respaldo IA-4).
export const ORIGENES_EVALUACION = ["IA", "MANUAL", "REGLAS"];

// Pregunta de una evaluación.
// El campo "pregunta" es el enunciado (se mantiene el nombre de la entrega 4).
// Las preguntas no se borran: al retirarlas se marcan con "retirada", así los
// intentos ya guardados siguen apuntando a una pregunta que existe.
const preguntaSchema = new mongoose.Schema(
  {
    pregunta: {
      type: String,
      required: [true, "La pregunta debe tener un enunciado."],
      trim: true,
      minlength: [3, "El enunciado es demasiado corto."],
      maxlength: 1000,
    },
    tipo: {
      type: String,
      enum: TIPOS_PREGUNTA,
      default: "SELECCION_MULTIPLE",
    },
    // Selección múltiple: de 2 a 6 opciones.
    // Verdadero/falso: siempre ["Verdadero", "Falso"] (se fija automáticamente).
    opciones: { type: [String], default: [] },
    // Debe coincidir exactamente con una de las opciones.
    respuestaCorrecta: {
      type: String,
      required: [true, "La pregunta debe tener una respuesta correcta."],
      trim: true,
    },
    puntos: {
      type: Number,
      default: 1,
      min: [0.1, "Los puntos deben ser mayores que 0."],
      max: 100,
    },
    orden: { type: Number, default: 0 },
    // Competencia que mide la pregunta (obligatoria en las evaluaciones PREVIA).
    // Con ella se calcula el resultado por competencia del intento.
    competencia: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Competencia",
      required: false,
    },
    retirada: { type: Boolean, default: false },
    fechaRetiro: { type: Date },
  },
  { timestamps: true }
);

preguntaSchema.pre("validate", function () {
  if (this.tipo === "VERDADERO_FALSO") {
    this.opciones = [...OPCIONES_VERDADERO_FALSO];
  } else {
    this.opciones = (this.opciones || [])
      .map((o) => String(o).trim())
      .filter(Boolean);

    if (this.opciones.length < 2 || this.opciones.length > 6) {
      this.invalidate(
        "opciones",
        "Una pregunta de selección múltiple debe tener entre 2 y 6 opciones."
      );
    }
    const unicas = new Set(this.opciones.map((o) => o.toLowerCase()));
    if (unicas.size !== this.opciones.length) {
      this.invalidate("opciones", "Las opciones no pueden repetirse.");
    }
  }

  if (this.respuestaCorrecta && !this.opciones.includes(this.respuestaCorrecta)) {
    this.invalidate(
      "respuestaCorrecta",
      "La respuesta correcta debe ser una de las opciones de la pregunta."
    );
  }
  
});

const evaluacionSchema = new mongoose.Schema(
  {
    tipo: {
      type: String,
      enum: TIPOS_EVALUACION,
      default: "CURSO",
    },
    // Solo obligatorio en las de tipo CURSO
    curso: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Curso",
      required: [
        function () {
          return this.tipo !== "PREVIA";
        },
        "La evaluación debe estar asociada a un curso.",
      ],
    },
    // Solo en las de tipo PREVIA: el puesto que se evalúa y el proceso de
    // formación del postulante que la va a tomar.
    puesto: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Puesto",
      required: [
        function () {
          return this.tipo === "PREVIA";
        },
        "La evaluación previa debe estar asociada a un puesto.",
      ],
    },
    proceso: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProcesoFormacion",
      required: [
        function () {
          return this.tipo === "PREVIA";
        },
        "La evaluación previa debe estar asociada a un proceso de formación.",
      ],
    },
    // Se copia del proceso para validar permisos de RR. HH. rápidamente
    empresa: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Empresa",
      required: false,
    },
    origen: {
      type: String,
      enum: ORIGENES_EVALUACION,
      default: "MANUAL",
    },
    titulo: {
      type: String,
      required: [true, "La evaluación debe tener un título."],
      trim: true,
      minlength: 3,
      maxlength: 150,
    },
    descripcion: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    // CURSO  -> BORRADOR, PUBLICADA (se puede realizar) o INACTIVA.
    // PREVIA -> BORRADOR, HABILITADA o CERRADA.
    // Que el estado corresponda al tipo se revisa en el pre("validate").
    estado: {
      type: String,
      enum: [...new Set([...ESTADOS_EVALUACION, ...ESTADOS_EVALUACION_PREVIA])],
      default: "BORRADOR",
    },
    preguntas: { type: [preguntaSchema], default: [] },
    // Porcentaje (0-100). Se mantiene el nombre porque otros archivos lo leen.
    puntajeMinimoAprobar: {
      type: Number,
      default: 70,
      min: 0,
      max: 100,
    },
    // Usuario que creó la evaluación
    creadoPor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    // PREVIA: quién la habilitó al postulante y cuándo
    habilitadaPor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    fechaHabilitacion: { type: Date },
    fechaCierre: { type: Date },
    // PREVIA (Mejora 3): RR. HH. decide si el postulante puede ver cuáles respondió
    // bien y cuáles mal. La calificación sí la ve siempre al enviar.
    revisionHabilitada: { type: Boolean, default: false },
    revisionHabilitadaPor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    fechaRevisionHabilitada: { type: Date },
  },
  { timestamps: true }
);

evaluacionSchema.pre("validate", function () {
  const tipo = this.tipo || "CURSO";

  // El estado tiene que ser uno de los de su tipo
  if (!ESTADOS_POR_TIPO[tipo].includes(this.estado)) {
    this.invalidate(
      "estado",
      `Estado no válido para una evaluación ${tipo}. Usa ${ESTADOS_POR_TIPO[tipo].join(", ")}.`
    );
  }

  const vigentes = this.preguntas.filter((p) => !p.retirada);

  // No se puede publicar (CURSO) ni habilitar (PREVIA) sin al menos una pregunta vigente
  if (this.estado === "PUBLICADA" || this.estado === "HABILITADA") {
    if (vigentes.length === 0) {
      this.invalidate(
        "preguntas",
        "No se puede publicar una evaluación sin preguntas válidas."
      );
    }
  }

  if (tipo === "PREVIA") {
    // Cada pregunta guarda la competencia que mide
    if (vigentes.some((p) => !p.competencia)) {
      this.invalidate(
        "preguntas",
        "En la evaluación previa cada pregunta debe indicar la competencia que mide."
      );
    }
    if (this.estado === "HABILITADA" && !this.fechaHabilitacion) {
      this.fechaHabilitacion = new Date();
    }
    if (this.estado === "CERRADA" && !this.fechaCierre) {
      this.fechaCierre = new Date();
    }
  }
});

// Puntos totales de las preguntas vigentes
evaluacionSchema.virtual("puntajeTotal").get(function () {
  return this.preguntas
    .filter((p) => !p.retirada)
    .reduce((suma, p) => suma + (p.puntos ?? 1), 0);
});

// Versión segura para el postulante: sin respuestas correctas ni preguntas retiradas
evaluacionSchema.methods.paraPostulante = function () {
  const obj = this.toObject();
  obj.preguntas = obj.preguntas
    .filter((p) => !p.retirada)
    .map(({ respuestaCorrecta, ...resto }) => resto);
  obj.puntajeTotal = this.puntajeTotal;
  return obj;
};

// Consultar evaluaciones por curso
evaluacionSchema.index({ curso: 1, estado: 1 });

// Una sola evaluación previa vigente (BORRADOR o HABILITADA) por proceso.
// Cuando se CIERRA queda de historial y se podría crear otra.
evaluacionSchema.index(
  { proceso: 1 },
  {
    unique: true,
    partialFilterExpression: {
      tipo: "PREVIA",
      estado: { $in: ["BORRADOR", "HABILITADA"] },
    },
  }
);

// Evaluaciones previas por empresa (listados de RR. HH.)
evaluacionSchema.index({ empresa: 1, tipo: 1, estado: 1 });

const Evaluacion = mongoose.model("Evaluacion", evaluacionSchema);

export default Evaluacion;