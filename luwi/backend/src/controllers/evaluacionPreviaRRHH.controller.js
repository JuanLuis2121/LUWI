// BE-7 · Evaluación previa, lado de RR. HH.
// Rutas bajo /api/procesos-formacion/:procesoId/evaluacion-previa
//
// Estados (modelo de Dominic y Naomy, BD-1):
//   BORRADOR   -> la generó la IA (o el banco) y RR. HH. la está revisando.
//   HABILITADA -> el postulante ya la puede tomar (BE-8).
//   CERRADA    -> el postulante la envió, o RR. HH. la cerró.
import mongoose from "mongoose";
import ProcesoFormacion from "../models/ProcesoFormacion.js";
import Evaluacion from "../models/Evaluacion.js";
import IntentoEvaluacion from "../models/IntentoEvaluacion.js";
import Competencia from "../models/Competencia.js";
import { perteneceAEmpresa } from "../middlewares/auth.middleware.js";
import { ErrorFormacion, responderError } from "../services/formacion.service.js";
import { generarPreguntasPrevia } from "../services/iaFormacion.service.js";
import { resultadoPrevioDelProceso } from "../services/resultadoPrevio.service.js";
import { preguntaValidator } from "../validators/evaluacion.validator.js";

const responder = (res, error, mensaje500) => {
  if (!(error instanceof ErrorFormacion)) console.error(mensaje500, error);
  if (error?.name === "ValidationError") {
    const primero = Object.values(error.errors ?? {})[0];
    return res.status(400).json({ message: primero?.message ?? error.message, codigo: "DATOS_INVALIDOS" });
  }
  return responderError(res, error, mensaje500);
};

// Busca el proceso con su puesto y comprueba que sea de la empresa del usuario.
export async function procesoAutorizado(req) {
  const { procesoId } = req.params;
  if (!mongoose.isValidObjectId(procesoId)) {
    throw new ErrorFormacion(400, "ID de proceso inválido.", "ID_INVALIDO");
  }
  const proceso = await ProcesoFormacion.findById(procesoId).populate(
    "puesto",
    "titulo descripcion requisitos competencias",
  );
  if (!proceso) {
    throw new ErrorFormacion(404, "Proceso de formación no encontrado.", "PROCESO_NO_ENCONTRADO");
  }
  if (!perteneceAEmpresa(req.user, proceso.empresa)) {
    throw new ErrorFormacion(403, "Este proceso pertenece a otra empresa.", "OTRA_EMPRESA");
  }
  return proceso;
}

export function exigirActivo(proceso) {
  if (proceso.estado !== "ACTIVO") {
    throw new ErrorFormacion(
      409,
      "El proceso de formación no está activo.",
      "PROCESO_NO_ACTIVO",
    );
  }
}

// La evaluación previa más reciente del proceso (de cualquier estado)
const ultimaEvaluacion = (procesoId) =>
  Evaluacion.findOne({ tipo: "PREVIA", proceso: procesoId }).sort({ createdAt: -1 });

const intentoDe = (evaluacionId) =>
  IntentoEvaluacion.findOne({ tipo: "PREVIA", evaluacion: evaluacionId })
    .sort({ createdAt: -1 })
    .lean();

// Competencias activas del puesto, con su nombre
async function competenciasDelPuesto(puesto) {
  const ids = puesto?.competencias ?? [];
  if (ids.length === 0) return [];
  return Competencia.find({ _id: { $in: ids }, estado: "ACTIVA" })
    .select("nombre categoria")
    .sort({ nombre: 1 })
    .lean();
}

// Evaluación lista para RR. HH. (con respuestas correctas y nombre de la competencia)
async function formatear(evaluacion) {
  await evaluacion.populate("preguntas.competencia", "nombre categoria");
  const obj = evaluacion.toObject({ virtuals: true });
  obj.preguntas = obj.preguntas
    .filter((p) => !p.retirada)
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

  // Cuántas preguntas tiene cada competencia (para que RR. HH. vea si quedó balanceada)
  const porCompetencia = new Map();
  for (const p of obj.preguntas) {
    const clave = String(p.competencia?._id ?? p.competencia);
    const actual = porCompetencia.get(clave) ?? {
      competencia: clave,
      nombre: p.competencia?.nombre ?? "",
      preguntas: 0,
    };
    actual.preguntas += 1;
    porCompetencia.set(clave, actual);
  }
  obj.resumenPorCompetencia = [...porCompetencia.values()];
  obj.totalPreguntas = obj.preguntas.length;
  return obj;
}

function exigirBorrador(evaluacion) {
  if (!evaluacion) {
    throw new ErrorFormacion(404, "Este proceso no tiene evaluación previa.", "SIN_EVALUACION");
  }
  if (evaluacion.estado !== "BORRADOR") {
    throw new ErrorFormacion(
      409,
      evaluacion.estado === "HABILITADA"
        ? "La evaluación ya está habilitada para el postulante; ya no se puede editar."
        : "La evaluación ya está cerrada; ya no se puede editar.",
      evaluacion.estado === "HABILITADA" ? "YA_HABILITADA" : "YA_CERRADA",
    );
  }
}

// Valida una pregunta con el mismo validador de las evaluaciones de curso,
// y además exige que la competencia sea una de las del puesto.
function validarPregunta(datos, competenciasPuesto) {
  const { competencia, ...resto } = datos ?? {};
  const r = preguntaValidator.safeParse({ tipo: "SELECCION_MULTIPLE", ...resto });
  if (!r.success) {
    throw new ErrorFormacion(400, r.error.issues[0].message, "PREGUNTA_INVALIDA");
  }
  const comp = competenciasPuesto.find((c) => String(c._id) === String(competencia));
  if (!comp) {
    throw new ErrorFormacion(
      400,
      "Indica la competencia que mide la pregunta (debe ser una de las del puesto).",
      "COMPETENCIA_INVALIDA",
    );
  }
  return { ...r.data, competencia: comp._id };
}

// GET /api/procesos-formacion/:procesoId/evaluacion-previa
export async function verEvaluacionPrevia(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    const evaluacion = await ultimaEvaluacion(proceso._id);

    if (!evaluacion) {
      const competencias = await competenciasDelPuesto(proceso.puesto);
      return res.json({
        data: {
          estado: "SIN_EVALUACION",
          puesto: { _id: proceso.puesto?._id, titulo: proceso.puesto?.titulo },
          competenciasDelPuesto: competencias,
          evaluacion: null,
          intento: null,
          resultado: null,
        },
      });
    }

    const intento = await intentoDe(evaluacion._id);
    const resultado = await resultadoPrevioDelProceso(proceso._id);

    return res.json({
      data: {
        estado: evaluacion.estado,
        puesto: { _id: proceso.puesto?._id, titulo: proceso.puesto?.titulo },
        evaluacion: await formatear(evaluacion),
        intento: intento
          ? {
              _id: intento._id,
              estado: intento.estado,
              fechaInicio: intento.fechaInicio,
              fechaFinalizacion: intento.fechaFinalizacion,
              calificacion: intento.calificacion ?? null,
            }
          : null,
        resultado,
      },
    });
  } catch (error) {
    return responder(res, error, "No se pudo consultar la evaluación previa.");
  }
}

// POST /api/procesos-formacion/:procesoId/evaluacion-previa
// Body opcional: { regenerar: true } para rehacer un BORRADOR.
export async function generarEvaluacionPrevia(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    exigirActivo(proceso);
    const regenerar = req.body?.regenerar === true || req.body?.regenerar === "true";

    const existente = await ultimaEvaluacion(proceso._id);
    if (existente?.estado === "BORRADOR" && !regenerar) {
      throw new ErrorFormacion(
        409,
        "Ya hay una evaluación en revisión. Envía regenerar: true para crearla de nuevo.",
        "YA_EXISTE_BORRADOR",
      );
    }
    if (existente?.estado === "HABILITADA") {
      throw new ErrorFormacion(
        409,
        "La evaluación ya está habilitada para el postulante. Ciérrala antes de generar otra.",
        "YA_HABILITADA",
      );
    }
    if (existente?.estado === "CERRADA") {
      const intento = await intentoDe(existente._id);
      if (intento?.estado === "FINALIZADO") {
        throw new ErrorFormacion(
          409,
          "El postulante ya respondió su evaluación previa.",
          "YA_RESPONDIDA",
        );
      }
    }

    const competencias = await competenciasDelPuesto(proceso.puesto);
    if (competencias.length === 0) {
      throw new ErrorFormacion(
        409,
        "El puesto no tiene competencias. Agrégalas en el puesto antes de generar la evaluación.",
        "PUESTO_SIN_COMPETENCIAS",
      );
    }

    const { preguntas, origen, sinPreguntas } = await generarPreguntasPrevia({
      puesto: proceso.puesto,
      competencias,
    });

    if (preguntas.length === 0) {
      throw new ErrorFormacion(
        422,
        "No se pudieron generar preguntas: la IA no respondió y el banco no tiene preguntas para estas competencias.",
        "SIN_PREGUNTAS",
        { sinPreguntas },
      );
    }

    let evaluacion;
    if (existente?.estado === "BORRADOR") {
      existente.preguntas = preguntas;
      existente.origen = origen;
      evaluacion = await existente.save();
    } else {
      evaluacion = await Evaluacion.create({
        tipo: "PREVIA",
        titulo: `Evaluación previa · ${proceso.puesto.titulo}`.slice(0, 150),
        descripcion:
          "Mide qué tanto domina el postulante cada competencia del puesto antes de empezar su formación.",
        puesto: proceso.puesto._id,
        proceso: proceso._id,
        empresa: proceso.empresa,
        origen,
        estado: "BORRADOR",
        preguntas,
        creadoPor: req.user._id,
      });
    }

    return res.status(existente?.estado === "BORRADOR" ? 200 : 201).json({
      message:
        origen === "IA"
          ? "Evaluación generada con IA. Revísala antes de habilitarla."
          : "La IA no estaba disponible: la evaluación se armó con el banco de preguntas. Revísala antes de habilitarla.",
      data: await formatear(evaluacion),
      avisos: sinPreguntas.length
        ? [`Sin preguntas para: ${sinPreguntas.join(", ")}. Puedes agregarlas a mano.`]
        : [],
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Este proceso ya tiene una evaluación previa vigente.",
        codigo: "YA_EXISTE",
      });
    }
    return responder(res, error, "No se pudo generar la evaluación previa.");
  }
}

// POST /api/procesos-formacion/:procesoId/evaluacion-previa/preguntas
export async function agregarPreguntaPrevia(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    const evaluacion = await ultimaEvaluacion(proceso._id);
    exigirBorrador(evaluacion);

    const competencias = await competenciasDelPuesto(proceso.puesto);
    const pregunta = validarPregunta(req.body, competencias);
    const maxOrden = Math.max(0, ...evaluacion.preguntas.map((p) => p.orden ?? 0));
    evaluacion.preguntas.push({ ...pregunta, orden: maxOrden + 1 });
    await evaluacion.save();

    return res.status(201).json({ message: "Pregunta agregada.", data: await formatear(evaluacion) });
  } catch (error) {
    return responder(res, error, "No se pudo agregar la pregunta.");
  }
}

// PUT /api/procesos-formacion/:procesoId/evaluacion-previa/preguntas/:preguntaId
// Acepta cambios parciales: solo se envía lo que cambia.
export async function editarPreguntaPrevia(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    const evaluacion = await ultimaEvaluacion(proceso._id);
    exigirBorrador(evaluacion);

    const pregunta = evaluacion.preguntas.id(req.params.preguntaId);
    if (!pregunta || pregunta.retirada) {
      throw new ErrorFormacion(404, "Pregunta no encontrada.", "PREGUNTA_NO_ENCONTRADA");
    }

    const competencias = await competenciasDelPuesto(proceso.puesto);
    const actual = {
      pregunta: pregunta.pregunta,
      tipo: pregunta.tipo,
      opciones: [...pregunta.opciones],
      respuestaCorrecta: pregunta.respuestaCorrecta,
      puntos: pregunta.puntos,
      competencia: String(pregunta.competencia ?? ""),
    };
    const cambios = Object.fromEntries(
      Object.entries(req.body ?? {}).filter(([k]) => k in actual),
    );
    const nueva = validarPregunta({ ...actual, ...cambios }, competencias);
    pregunta.set(nueva);
    await evaluacion.save();

    return res.json({ message: "Pregunta actualizada.", data: await formatear(evaluacion) });
  } catch (error) {
    return responder(res, error, "No se pudo editar la pregunta.");
  }
}

// DELETE /api/procesos-formacion/:procesoId/evaluacion-previa/preguntas/:preguntaId
// En BORRADOR nadie la ha respondido, así que se elimina de verdad.
export async function eliminarPreguntaPrevia(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    const evaluacion = await ultimaEvaluacion(proceso._id);
    exigirBorrador(evaluacion);

    const pregunta = evaluacion.preguntas.id(req.params.preguntaId);
    if (!pregunta) {
      throw new ErrorFormacion(404, "Pregunta no encontrada.", "PREGUNTA_NO_ENCONTRADA");
    }
    pregunta.deleteOne();
    evaluacion.preguntas
      .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
      .forEach((p, i) => {
        p.orden = i + 1;
      });
    await evaluacion.save();

    return res.json({ message: "Pregunta eliminada.", data: await formatear(evaluacion) });
  } catch (error) {
    return responder(res, error, "No se pudo eliminar la pregunta.");
  }
}

// PATCH /api/procesos-formacion/:procesoId/evaluacion-previa/habilitar
export async function habilitarEvaluacionPrevia(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    exigirActivo(proceso);
    const evaluacion = await ultimaEvaluacion(proceso._id);
    exigirBorrador(evaluacion);

    const competencias = await competenciasDelPuesto(proceso.puesto);
    const vigentes = evaluacion.preguntas.filter((p) => !p.retirada);
    const sinPreguntas = competencias.filter(
      (c) => !vigentes.some((p) => String(p.competencia) === String(c._id)),
    );

    evaluacion.estado = "HABILITADA";
    evaluacion.habilitadaPor = req.user._id;
    evaluacion.fechaHabilitacion = new Date();
    await evaluacion.save();

    return res.json({
      message: "Evaluación habilitada. El postulante ya la puede tomar.",
      data: await formatear(evaluacion),
      avisos: sinPreguntas.length
        ? [
            `Estas competencias del puesto no tienen preguntas y no se medirán: ${sinPreguntas
              .map((c) => c.nombre)
              .join(", ")}.`,
          ]
        : [],
    });
  } catch (error) {
    return responder(res, error, "No se pudo habilitar la evaluación.");
  }
}

// PATCH /api/procesos-formacion/:procesoId/evaluacion-previa/cerrar
// HABILITADA -> CERRADA (para retirarla y poder generar otra). Un BORRADOR se descarta.
export async function cerrarEvaluacionPrevia(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    const evaluacion = await ultimaEvaluacion(proceso._id);

    if (!evaluacion) {
      throw new ErrorFormacion(404, "Este proceso no tiene evaluación previa.", "SIN_EVALUACION");
    }
    if (evaluacion.estado === "CERRADA") {
      throw new ErrorFormacion(409, "La evaluación ya está cerrada.", "YA_CERRADA");
    }

    const intento = await intentoDe(evaluacion._id);
    if (intento?.estado === "EN_CURSO") {
      throw new ErrorFormacion(
        409,
        "El postulante está respondiendo la evaluación en este momento.",
        "INTENTO_EN_CURSO",
      );
    }

    // Un borrador no se "cierra": se descarta para poder generar otro.
    if (evaluacion.estado === "BORRADOR") {
      await evaluacion.deleteOne();
      return res.json({ message: "Borrador descartado.", data: null });
    }

    evaluacion.estado = "CERRADA";
    evaluacion.fechaCierre = new Date();
    await evaluacion.save();

    return res.json({ message: "Evaluación cerrada.", data: await formatear(evaluacion) });
  } catch (error) {
    return responder(res, error, "No se pudo cerrar la evaluación.");
  }
}

// PATCH /api/procesos-formacion/:procesoId/evaluacion-previa/revision  (Mejora 3)
// body: { habilitada: boolean }
// Permite (o retira) que el postulante vea qué preguntas respondió bien y cuáles mal.
// Solo tiene sentido cuando el postulante ya envió la evaluación.
export async function revisionEvaluacionPrevia(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    const evaluacion = await ultimaEvaluacion(proceso._id);

    if (!evaluacion) {
      throw new ErrorFormacion(404, "Este proceso no tiene evaluación previa.", "SIN_EVALUACION");
    }
    if (typeof req.body?.habilitada !== "boolean") {
      throw new ErrorFormacion(400, "Indica si la revisión queda habilitada (true o false).", "DATOS_INVALIDOS");
    }

    const intento = await intentoDe(evaluacion._id);
    if (intento?.estado !== "FINALIZADO") {
      throw new ErrorFormacion(
        409,
        "El postulante todavía no ha enviado la evaluación.",
        "SIN_RESPUESTAS",
      );
    }

    evaluacion.revisionHabilitada = req.body.habilitada;
    evaluacion.revisionHabilitadaPor = req.body.habilitada ? req.user._id : undefined;
    evaluacion.fechaRevisionHabilitada = req.body.habilitada ? new Date() : undefined;
    await evaluacion.save();

    return res.json({
      message: req.body.habilitada
        ? "El postulante ya puede ver sus respuestas correctas e incorrectas."
        : "El postulante ya no puede ver el detalle de sus respuestas.",
      data: { revisionHabilitada: evaluacion.revisionHabilitada },
    });
  } catch (error) {
    return responder(res, error, "No se pudo actualizar la revisión de la evaluación.");
  }
}
