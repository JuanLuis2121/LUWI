// Evaluación previa al puesto, lado del postulante (BE-8).
// Rutas en /api/mi-formacion/evaluacion-previa. RR. HH. la genera, la revisa y la habilita
// (BE-7, Marlon); aquí el postulante la consulta, la empieza y envía sus respuestas.
// Al enviarla, el servidor califica, calcula el resultado por competencia y guarda el resumen.
import Evaluacion from "../models/Evaluacion.js";
import IntentoEvaluacion from "../models/IntentoEvaluacion.js";
import Competencia from "../models/Competencia.js";
import {
  esId,
  ErrorFormacion,
  responderError,
  contextoPostulante,
} from "../services/formacion.service.js";
import { resultadoPorCompetencia, resumirBrechas } from "../services/evaluacionPrevia.service.js";

const mismo = (a, b) => a != null && b != null && String(a) === String(b);

const preguntasVigentes = (ev) =>
  (ev.preguntas ?? [])
    .filter((p) => !p.retirada)
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

function responder(res, error, mensaje500) {
  if (error?.name === "ValidationError") {
    const primero = Object.values(error.errors)[0];
    return res.status(400).json({ message: primero?.message ?? "Datos no válidos." });
  }
  if (!(error instanceof ErrorFormacion)) {
    console.error(mensaje500, error);
  }
  return responderError(res, error, mensaje500);
}

// Evaluación HABILITADA o CERRADA del proceso. El BORRADOR (RR. HH. revisando) no se muestra.
const evaluacionDelProceso = (procesoId) =>
  Evaluacion.findOne({
    tipo: "PREVIA",
    proceso: procesoId,
    estado: { $in: ["HABILITADA", "CERRADA"] },
  }).sort({ createdAt: -1 });

const intentoDe = (evaluacionId, candidatoId) =>
  IntentoEvaluacion.findOne({
    tipo: "PREVIA",
    evaluacion: evaluacionId,
    postulante: candidatoId,
  }).sort({ numeroIntento: -1 });

// Lo que ve el postulante: sin respuestas correctas ni competencia de cada pregunta.
function evaluacionParaPostulante(ev) {
  const preguntas = preguntasVigentes(ev).map((p) => ({
    _id: p._id,
    pregunta: p.pregunta,
    tipo: p.tipo,
    opciones: p.opciones,
  }));

  return {
    _id: ev._id,
    titulo: ev.titulo,
    descripcion: ev.descripcion ?? "",
    totalPreguntas: preguntas.length,
    preguntas,
  };
}

const intentoBreve = (i) => ({
  intentoId: String(i._id),
  estado: i.estado,
  fechaInicio: i.fechaInicio,
  fechaFinalizacion: i.fechaFinalizacion ?? null,
});

// Calificación que ve el postulante al terminar (Mejora 3).
// El detalle por pregunta solo se muestra si RR. HH. habilita la revisión.
const resultadoParaPostulante = (intento, ev) => {
  const respuestas = intento.respuestas ?? [];
  const correctas = respuestas.filter((r) => r.esCorrecta).length;
  return {
    calificacion: intento.calificacion ?? 0,
    correctas,
    total: respuestas.length,
    porCompetencia: (intento.resultadoPorCompetencia ?? []).map((c) => ({
      nombre: c.nombre,
      porcentaje: c.porcentaje,
      nivel: c.nivel,
    })),
    revisionHabilitada: Boolean(ev?.revisionHabilitada),
  };
};

// Contexto común: postulante con proceso vigente.
async function contexto(req) {
  const ctx = await contextoPostulante(req);
  if (!ctx.proceso) {
    throw new ErrorFormacion(404, "No tienes un proceso de formación vigente.", "SIN_PROCESO");
  }
  return ctx;
}

function exigirProcesoActivo(proceso) {
  if (proceso.estado === "SUSPENDIDO") {
    throw new ErrorFormacion(
      403,
      "Tu proceso de formación está suspendido. Contacta a Recursos Humanos.",
      "PROCESO_SUSPENDIDO",
    );
  }
}

// ======================================================================

// GET /api/mi-formacion/evaluacion-previa
// estado: SIN_PROCESO | NO_HABILITADA | PENDIENTE | EN_CURSO | COMPLETADA | CERRADA
export async function obtenerMiEvaluacionPrevia(req, res) {
  try {
    const ctx = await contextoPostulante(req);

    if (!ctx.proceso) {
      return res.json({ data: { estado: "SIN_PROCESO" } });
    }

    const base = {
      puesto: ctx.proceso.puesto ? { id: String(ctx.proceso.puesto._id), titulo: ctx.proceso.puesto.titulo } : null,
      procesoSuspendido: ctx.proceso.estado === "SUSPENDIDO",
    };

    const ev = await evaluacionDelProceso(ctx.proceso._id);

    if (!ev) {
      return res.json({ data: { ...base, estado: "NO_HABILITADA" } });
    }

    const intento = await intentoDe(ev._id, ctx.candidatoId);
    const resumen = {
      evaluacionId: String(ev._id),
      titulo: ev.titulo,
      descripcion: ev.descripcion ?? "",
      totalPreguntas: preguntasVigentes(ev).length,
    };

    if (intento?.estado === "FINALIZADO") {
      return res.json({
        data: {
          ...base,
          estado: "COMPLETADA",
          evaluacion: resumen,
          intento: intentoBreve(intento),
          resultado: resultadoParaPostulante(intento, ev),
          mensaje: "Ya enviaste tu evaluación. Recursos Humanos revisará tus resultados.",
        },
      });
    }

    if (ev.estado === "CERRADA") {
      return res.json({ data: { ...base, estado: "CERRADA", evaluacion: resumen } });
    }

    return res.json({
      data: {
        ...base,
        estado: intento ? "EN_CURSO" : "PENDIENTE",
        evaluacion: resumen,
        intento: intento ? intentoBreve(intento) : null,
      },
    });
  } catch (error) {
    return responder(res, error, "No se pudo consultar tu evaluación previa.");
  }
}

// POST /api/mi-formacion/evaluacion-previa/intento
// Empieza la evaluación (o continúa la que está en curso). Solo hay un intento.
export async function iniciarMiEvaluacionPrevia(req, res) {
  try {
    const ctx = await contexto(req);
    exigirProcesoActivo(ctx.proceso);

    const ev = await evaluacionDelProceso(ctx.proceso._id);

    if (!ev || ev.estado !== "HABILITADA") {
      throw new ErrorFormacion(
        409,
        "Tu evaluación previa todavía no está habilitada.",
        "EVALUACION_NO_HABILITADA",
      );
    }

    if (preguntasVigentes(ev).length === 0) {
      throw new ErrorFormacion(409, "La evaluación no tiene preguntas.", "EVALUACION_SIN_PREGUNTAS");
    }

    const existente = await intentoDe(ev._id, ctx.candidatoId);

    if (existente?.estado === "FINALIZADO") {
      throw new ErrorFormacion(409, "Ya enviaste tu evaluación previa.", "YA_RESPONDIDA");
    }

    if (existente) {
      return res.json({
        message: "Continúas tu evaluación.",
        data: { intento: intentoBreve(existente), evaluacion: evaluacionParaPostulante(ev) },
      });
    }

    let intento;
    try {
      intento = await IntentoEvaluacion.create({
        tipo: "PREVIA",
        evaluacion: ev._id,
        proceso: ctx.proceso._id,
        postulante: ctx.candidatoId,
        empresa: ev.empresa ?? ctx.proceso.empresa?._id ?? ctx.proceso.empresa,
        numeroIntento: 1,
        estado: "EN_CURSO",
        puntajeMinimoAprobar: ev.puntajeMinimoAprobar,
      });
    } catch (e) {
      // Doble clic: la otra solicitud ya creó el intento.
      if (e?.code === 11000) {
        const otro = await intentoDe(ev._id, ctx.candidatoId);
        if (otro) {
          return res.json({
            message: "Continúas tu evaluación.",
            data: { intento: intentoBreve(otro), evaluacion: evaluacionParaPostulante(ev) },
          });
        }
      }
      throw e;
    }

    return res.status(201).json({
      message: "Evaluación iniciada.",
      data: { intento: intentoBreve(intento), evaluacion: evaluacionParaPostulante(ev) },
    });
  } catch (error) {
    return responder(res, error, "No se pudo iniciar tu evaluación previa.");
  }
}

// PUT /api/mi-formacion/evaluacion-previa/intento/:intentoId
// body: { respuestas: [{ pregunta, respuesta }] }  (mismo formato que las evaluaciones de curso)
export async function enviarMiEvaluacionPrevia(req, res) {
  try {
    const ctx = await contexto(req);
    exigirProcesoActivo(ctx.proceso);

    const { intentoId } = req.params;
    if (!esId(intentoId)) throw new ErrorFormacion(404, "El intento no existe.", "NO_ENCONTRADO");

    const intento = await IntentoEvaluacion.findOne({
      _id: intentoId,
      tipo: "PREVIA",
      proceso: ctx.proceso._id,
      postulante: ctx.candidatoId,
    });

    if (!intento) throw new ErrorFormacion(404, "El intento no existe.", "NO_ENCONTRADO");
    if (intento.estado === "FINALIZADO") {
      throw new ErrorFormacion(409, "Ya enviaste tu evaluación previa.", "YA_RESPONDIDA");
    }

    const ev = await Evaluacion.findById(intento.evaluacion).populate("puesto", "titulo");
    if (!ev || ev.tipo !== "PREVIA" || !mismo(ev.proceso, ctx.proceso._id)) {
      throw new ErrorFormacion(404, "La evaluación no existe.", "NO_ENCONTRADO");
    }

    // ---- validar y calificar las respuestas ----
    const vigentes = preguntasVigentes(ev);
    const porId = new Map(vigentes.map((p) => [String(p._id), p]));
    const vistas = new Set();
    const calificadas = [];

    for (const { pregunta, respuesta } of req.body.respuestas) {
      const p = porId.get(String(pregunta));
      if (!p) {
        throw new ErrorFormacion(400, "Enviaste una respuesta para una pregunta que no existe.", "PREGUNTA_INVALIDA");
      }
      if (vistas.has(String(pregunta))) {
        throw new ErrorFormacion(400, "Enviaste dos respuestas para la misma pregunta.", "RESPUESTA_DUPLICADA");
      }
      vistas.add(String(pregunta));

      const opcion = p.opciones.find((o) => o.toLowerCase() === String(respuesta).trim().toLowerCase());
      if (!opcion) {
        throw new ErrorFormacion(400, `La respuesta "${respuesta}" no es una opción válida.`, "RESPUESTA_INVALIDA");
      }

      const esCorrecta = opcion === p.respuestaCorrecta;
      calificadas.push({
        pregunta: p._id,
        respuesta: opcion,
        esCorrecta,
        puntosObtenidos: esCorrecta ? p.puntos ?? 1 : 0,
      });
    }

    const faltan = vigentes.filter((p) => !vistas.has(String(p._id)));
    if (faltan.length > 0) {
      // No se guarda nada: el intento sigue EN_CURSO.
      throw new ErrorFormacion(400, `Faltan ${faltan.length} pregunta(s) por responder.`, "FALTAN_RESPUESTAS", {
        preguntasSinResponder: faltan.map((p) => String(p._id)),
      });
    }

    // ---- resultado por competencia ----
    const idsCompetencias = [...new Set(vigentes.map((p) => String(p.competencia)).filter((id) => id !== "undefined"))];
    const competencias = await Competencia.find({ _id: { $in: idsCompetencias } }).select("nombre").lean();
    const nombres = new Map(competencias.map((c) => [String(c._id), c.nombre]));
    const resultado = resultadoPorCompetencia(vigentes, calificadas, nombres);

    const puntajeObtenido = calificadas.reduce((t, r) => t + r.puntosObtenidos, 0);
    const puntajeTotal = vigentes.reduce((t, p) => t + (p.puntos ?? 1), 0);
    const calificacion = puntajeTotal > 0 ? Math.round((puntajeObtenido / puntajeTotal) * 10000) / 100 : 0;

    // Resumen de la IA (o por reglas si la IA no responde). Nunca bloquea el envío.
    const resumen = await resumirBrechas({
      puesto: ev.puesto?.titulo ?? "",
      resultado,
      calificacion,
    });

    intento.respuestas = calificadas;
    intento.puntajeObtenido = puntajeObtenido;
    intento.puntajeTotal = puntajeTotal;
    intento.puntajeMinimoAprobar = ev.puntajeMinimoAprobar;
    intento.resultadoPorCompetencia = resultado;
    intento.resumenIA = resumen.texto;
    intento.estado = "FINALIZADO";
    intento.fechaFinalizacion = new Date();
    await intento.save();

    // La evaluación queda cerrada: ya no se puede volver a tomar.
    await Evaluacion.updateOne(
      { _id: ev._id },
      { $set: { estado: "CERRADA", fechaCierre: new Date() } },
    );

    return res.json({
      message: "¡Listo! Enviaste tu evaluación. Recursos Humanos revisará tus resultados.",
      data: {
        intento: intentoBreve(intento),
        totalRespondidas: calificadas.length,
        resultado: resultadoParaPostulante(intento, ev),
      },
    });
  } catch (error) {
    return responder(res, error, "No se pudieron guardar tus respuestas. Inténtalo nuevamente.");
  }
}

// GET /api/mi-formacion/evaluacion-previa/revision  (Mejora 3)
// Detalle de cada pregunta: lo que respondió, la respuesta correcta y si acertó.
// Solo disponible cuando RR. HH. habilitó la revisión.
export async function revisionMiEvaluacionPrevia(req, res) {
  try {
    const ctx = await contexto(req);
    const ev = await evaluacionDelProceso(ctx.proceso._id);
    if (!ev) throw new ErrorFormacion(404, "No tienes una evaluación previa.", "SIN_EVALUACION");

    const intento = await intentoDe(ev._id, ctx.candidatoId);
    if (intento?.estado !== "FINALIZADO") {
      throw new ErrorFormacion(409, "Todavía no has enviado tu evaluación.", "SIN_RESPUESTAS");
    }
    if (!ev.revisionHabilitada) {
      throw new ErrorFormacion(
        403,
        "Recursos Humanos todavía no ha habilitado la revisión de tus respuestas.",
        "REVISION_NO_HABILITADA",
      );
    }

    await ev.populate("preguntas.competencia", "nombre");
    const dadas = new Map((intento.respuestas ?? []).map((r) => [String(r.pregunta), r]));
    const preguntas = preguntasVigentes(ev).map((p) => {
      const r = dadas.get(String(p._id));
      return {
        _id: p._id,
        pregunta: p.pregunta,
        competencia: p.competencia?.nombre ?? "",
        opciones: p.opciones,
        tuRespuesta: r?.respuesta ?? null,
        respuestaCorrecta: p.respuestaCorrecta,
        esCorrecta: Boolean(r?.esCorrecta),
      };
    });

    return res.json({
      data: {
        titulo: ev.titulo,
        resultado: resultadoParaPostulante(intento, ev),
        preguntas,
      },
    });
  } catch (error) {
    return responder(res, error, "No se pudo consultar la revisión de tu evaluación.");
  }
}
