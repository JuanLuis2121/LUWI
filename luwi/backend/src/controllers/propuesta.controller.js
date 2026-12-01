// BE-9 · Propuesta de capacitación.
// Rutas bajo /api/procesos-formacion/:procesoId/propuesta
//
// Flujo: el postulante envía su evaluación previa -> RR. HH. genera la propuesta
// (IA o reglas) -> la revisa, quita o reordena cursos -> la aprueba.
// Al aprobarla se crea la AsignacionRuta PERSONALIZADA (BD-4) y el postulante
// empieza a formarse. Si la descarta, puede generar otra.
import mongoose from "mongoose";
import PropuestaCapacitacion from "../models/PropuestaCapacitacion.js";
import AsignacionRuta from "../models/AsignacionRuta.js";
import ProgresoUnidad from "../models/ProgresoUnidad.js";
import Curso from "../models/Curso.js";
import Competencia from "../models/Competencia.js";
import { ErrorFormacion, responderError } from "../services/formacion.service.js";
import { resultadoPrevioDelProceso } from "../services/resultadoPrevio.service.js";
import { generarCursosPropuesta } from "../services/iaFormacion.service.js";
import { motivoPorReglas } from "../services/respaldoReglas.service.js";
import { procesoAutorizado, exigirActivo } from "./evaluacionPreviaRRHH.controller.js";

const mismo = (a, b) => a != null && b != null && String(a) === String(b);

const responder = (res, error, mensaje500) => {
  if (!(error instanceof ErrorFormacion)) console.error(mensaje500, error);
  if (error?.code === 11000) {
    return res.status(409).json({
      message: "Este proceso ya tiene una propuesta pendiente.",
      codigo: "YA_EXISTE_PROPUESTA",
    });
  }
  if (error?.name === "ValidationError") {
    const primero = Object.values(error.errors ?? {})[0];
    return res.status(400).json({ message: primero?.message ?? error.message, codigo: "DATOS_INVALIDOS" });
  }
  return responderError(res, error, mensaje500);
};

// Cursos que se pueden asignar en la empresa del proceso: publicados y globales o de la empresa
const filtroCursosDisponibles = (empresa) => ({
  estado: "PUBLICADO",
  $or: [{ empresa: null }, { empresa }],
});

const ultimaPropuesta = (procesoId) =>
  PropuestaCapacitacion.findOne({ proceso: procesoId }).sort({ createdAt: -1 });

async function brechasDelProceso(procesoId) {
  const resultado = await resultadoPrevioDelProceso(procesoId);
  if (!resultado) {
    throw new ErrorFormacion(
      409,
      "El postulante todavía no ha enviado su evaluación previa.",
      "SIN_RESULTADO_PREVIO",
    );
  }
  return { resultado, brechas: resultado.brechas };
}

// Propuesta con los datos de cada curso y el nombre de las competencias
async function formatear(propuesta) {
  if (!propuesta) return null;
  await propuesta.populate([
    { path: "cursos.curso", select: "titulo descripcion nivel duracionHoras estado" },
    { path: "cursos.competencias", select: "nombre" },
    { path: "aprobadaPor", select: "nombreCompleto username email" },
  ]);
  const obj = propuesta.toObject();
  obj.cursos = [...obj.cursos].sort((a, b) => a.orden - b.orden);
  obj.duracionTotalHoras =
    Math.round(obj.cursos.reduce((t, c) => t + (c.curso?.duracionHoras ?? 0), 0) * 100) / 100;
  return obj;
}

function exigirPendiente(propuesta) {
  if (!propuesta) {
    throw new ErrorFormacion(404, "Este proceso no tiene propuesta de capacitación.", "SIN_PROPUESTA");
  }
  if (propuesta.estado !== "PROPUESTA") {
    throw new ErrorFormacion(
      409,
      propuesta.estado === "APROBADA"
        ? "La propuesta ya fue aprobada."
        : "La propuesta fue descartada. Genera una nueva.",
      propuesta.estado === "APROBADA" ? "YA_APROBADA" : "DESCARTADA",
    );
  }
}

// GET /api/procesos-formacion/:procesoId/propuesta
export async function verPropuesta(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    const propuesta = await ultimaPropuesta(proceso._id);
    const resultado = await resultadoPrevioDelProceso(proceso._id);

    return res.json({
      data: {
        propuesta: await formatear(propuesta),
        brechas: resultado?.brechas ?? [],
        evaluacionEnviada: Boolean(resultado),
      },
    });
  } catch (error) {
    return responder(res, error, "No se pudo consultar la propuesta.");
  }
}

// POST /api/procesos-formacion/:procesoId/propuesta
// Body opcional: { regenerar: true } para rehacer una propuesta pendiente.
export async function generarPropuesta(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    exigirActivo(proceso);
    const regenerar = req.body?.regenerar === true || req.body?.regenerar === "true";

    const { resultado, brechas } = await brechasDelProceso(proceso._id);
    if (brechas.length === 0) {
      throw new ErrorFormacion(
        409,
        "El postulante domina todas las competencias evaluadas: no hay brechas que cubrir.",
        "SIN_BRECHAS",
      );
    }

    const existente = await ultimaPropuesta(proceso._id);
    if (existente?.estado === "PROPUESTA" && !regenerar) {
      throw new ErrorFormacion(
        409,
        "Ya hay una propuesta pendiente. Envía regenerar: true para crearla de nuevo.",
        "YA_EXISTE_PROPUESTA",
      );
    }
    if (existente?.estado === "APROBADA") {
      throw new ErrorFormacion(409, "La propuesta ya fue aprobada.", "YA_APROBADA");
    }

    const idsBrechas = brechas.map((b) => new mongoose.Types.ObjectId(String(b.competencia)));
    const cursos = await Curso.find({
      ...filtroCursosDisponibles(proceso.empresa),
      competencias: { $in: idsBrechas },
    })
      .select("titulo descripcion nivel duracionHoras competencias")
      .lean();

    // Nombres de todas las competencias que aparecen en los cursos (para la IA)
    const idsCompetencias = [...new Set(cursos.flatMap((c) => (c.competencias ?? []).map(String)))];
    const nombres = new Map(
      (await Competencia.find({ _id: { $in: idsCompetencias } }).select("nombre").lean()).map((c) => [
        String(c._id),
        c.nombre,
      ]),
    );

    const { cursos: elegidos, origen, sinCurso } = await generarCursosPropuesta({
      puesto: proceso.puesto,
      brechas,
      cursos,
      nombresCompetencias: nombres,
    });

    if (elegidos.length === 0) {
      throw new ErrorFormacion(
        422,
        "No hay cursos publicados que cubran las brechas del postulante.",
        "SIN_CURSOS_PARA_BRECHAS",
        { sinCurso: brechas.map((b) => b.nombre) },
      );
    }

    let propuesta;
    if (existente?.estado === "PROPUESTA") {
      existente.set({ cursos: elegidos, origen, intento: resultado.intentoId });
      propuesta = await existente.save();
    } else {
      propuesta = await PropuestaCapacitacion.create({
        proceso: proceso._id,
        empresa: proceso.empresa,
        intento: resultado.intentoId,
        cursos: elegidos,
        origen,
        estado: "PROPUESTA",
      });
    }

    return res.status(existente?.estado === "PROPUESTA" ? 200 : 201).json({
      message:
        origen === "IA"
          ? "Propuesta generada con IA. Revísala antes de aprobarla."
          : "La IA no estaba disponible: la propuesta se armó por reglas. Revísala antes de aprobarla.",
      data: await formatear(propuesta),
      avisos: sinCurso.length
        ? [`No hay cursos publicados para: ${sinCurso.join(", ")}.`]
        : [],
    });
  } catch (error) {
    return responder(res, error, "No se pudo generar la propuesta.");
  }
}

// PUT /api/procesos-formacion/:procesoId/propuesta
// RR. HH. manda la lista final (puede quitar, agregar o reordenar cursos).
export async function editarPropuesta(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    const propuesta = await ultimaPropuesta(proceso._id);
    exigirPendiente(propuesta);

    const { brechas } = await brechasDelProceso(proceso._id);
    const ids = req.body.cursos.map((c) => c.curso);
    const cursos = await Curso.find({ _id: { $in: ids }, ...filtroCursosDisponibles(proceso.empresa) })
      .select("titulo competencias")
      .lean();

    const noDisponibles = ids.filter((id) => !cursos.some((c) => mismo(c._id, id)));
    if (noDisponibles.length) {
      throw new ErrorFormacion(
        400,
        "Algunos cursos no existen, no están publicados o son de otra empresa.",
        "CURSOS_NO_DISPONIBLES",
        { cursos: noDisponibles },
      );
    }

    propuesta.cursos = req.body.cursos.map((item, i) => {
      const curso = cursos.find((c) => mismo(c._id, item.curso));
      const cubre = brechas.filter((b) =>
        (curso.competencias ?? []).some((c) => mismo(c, b.competencia)),
      );
      const anterior = propuesta.cursos.find((c) => mismo(c.curso, item.curso));
      return {
        curso: curso._id,
        orden: i + 1,
        competencias: cubre.map((b) => b.competencia),
        motivo:
          item.motivo ||
          anterior?.motivo ||
          (cubre.length ? motivoPorReglas(cubre) : "Agregado por Recursos Humanos."),
      };
    });
    await propuesta.save();

    return res.json({ message: "Propuesta actualizada.", data: await formatear(propuesta) });
  } catch (error) {
    return responder(res, error, "No se pudo actualizar la propuesta.");
  }
}

// PATCH /api/procesos-formacion/:procesoId/propuesta/aprobar
// Body opcional: { habilitarPrimero: false } para dejar todos los cursos bloqueados.
// Crea la asignación PERSONALIZADA; si había una ruta sin avance, la reemplaza.
export async function aprobarPropuesta(req, res) {
  const session = await mongoose.startSession();
  try {
    const proceso = await procesoAutorizado(req);
    exigirActivo(proceso);
    const propuesta = await ultimaPropuesta(proceso._id);
    exigirPendiente(propuesta);
    const habilitarPrimero = req.body?.habilitarPrimero !== false && req.body?.habilitarPrimero !== "false";

    const existente = await AsignacionRuta.findOne({ proceso: proceso._id, estado: "ACTIVA" });
    if (existente && (await ProgresoUnidad.exists({ asignacion: existente._id }))) {
      throw new ErrorFormacion(
        409,
        "El postulante ya tiene avance en su ruta actual; no se puede reemplazar.",
        "ASIGNACION_CON_AVANCE",
      );
    }

    const ordenados = [...propuesta.cursos].sort((a, b) => a.orden - b.orden);
    const cursos = await Curso.find({
      _id: { $in: ordenados.map((c) => c.curso) },
      ...filtroCursosDisponibles(proceso.empresa),
    })
      .select("titulo duracionHoras nivel competencia")
      .lean();

    const faltan = ordenados.filter((c) => !cursos.some((d) => mismo(d._id, c.curso)));
    if (faltan.length) {
      throw new ErrorFormacion(
        409,
        "Algún curso de la propuesta ya no está publicado. Edita la propuesta antes de aprobarla.",
        "CURSOS_NO_DISPONIBLES",
        { cursos: faltan.map((c) => String(c.curso)) },
      );
    }

    const ahora = new Date();
    const asignacion = new AsignacionRuta({
      proceso: proceso._id,
      empresa: proceso.empresa,
      origen: "PERSONALIZADA",
      propuesta: propuesta._id,
      estructura: {
        nombre: `Plan personalizado · ${proceso.puesto?.titulo ?? "puesto"}`,
        descripcion: "Cursos elegidos según la evaluación previa y aprobados por Recursos Humanos.",
        puesto: proceso.puesto._id,
      },
      cursos: ordenados.map((item, i) => {
        const curso = cursos.find((d) => mismo(d._id, item.curso));
        const acceso = habilitarPrimero && i === 0 ? "HABILITADO" : "BLOQUEADO";
        return {
          curso: curso._id,
          titulo: curso.titulo,
          duracionHoras: curso.duracionHoras,
          nivel: curso.nivel,
          competencia: curso.competencia,
          competencias: item.competencias,
          motivo: item.motivo,
          orden: i + 1,
          acceso,
          fechaCambioAcceso: ahora,
          cambiadoPor: req.user._id,
          historialAcceso: [{ acceso, fecha: ahora, responsable: req.user._id }],
        };
      }),
      asignadoPor: req.user._id,
      fechaAsignacion: ahora,
    });
    await asignacion.validate();

    propuesta.estado = "APROBADA";
    propuesta.aprobadaPor = req.user._id;
    propuesta.fechaAprobacion = ahora;

    await session.withTransaction(async () => {
      if (existente) {
        existente.estado = "REEMPLAZADA";
        existente.reemplazadaEn = ahora;
        await existente.save({ session });
      }
      await asignacion.save({ session });
      await propuesta.save({ session });
    });

    return res.json({
      message: habilitarPrimero
        ? "Propuesta aprobada. El postulante ya puede empezar su primer curso."
        : "Propuesta aprobada. Habilita los cursos cuando el postulante deba empezar.",
      data: {
        propuesta: await formatear(propuesta),
        asignacion: { _id: asignacion._id, origen: asignacion.origen, cursos: asignacion.cursos.length },
      },
    });
  } catch (error) {
    return responder(res, error, "No se pudo aprobar la propuesta.");
  } finally {
    await session.endSession();
  }
}

// PATCH /api/procesos-formacion/:procesoId/propuesta/descartar
export async function descartarPropuesta(req, res) {
  try {
    const proceso = await procesoAutorizado(req);
    const propuesta = await ultimaPropuesta(proceso._id);
    exigirPendiente(propuesta);

    propuesta.estado = "DESCARTADA";
    propuesta.descartadaPor = req.user._id;
    propuesta.fechaDescarte = new Date();
    await propuesta.save();

    return res.json({
      message: "Propuesta descartada. Puedes generar una nueva.",
      data: await formatear(propuesta),
    });
  } catch (error) {
    return responder(res, error, "No se pudo descartar la propuesta.");
  }
}
