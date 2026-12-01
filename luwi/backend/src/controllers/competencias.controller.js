import mongoose from "mongoose";
import Competencia from "../models/Competencia.js";
import Puesto from "../models/Puesto.js";
import Curso from "../models/Curso.js";

// Catálogo de competencias.
// Consultar: todo el personal. Crear, editar, desactivar y reactivar: solo el ADMIN (BE-6).
// No se borran: se desactivan, para no dañar los puestos y cursos que ya las usan.

const COLLATION = { locale: "es", strength: 1 };

const presentar = (c) => ({
  _id: c._id,
  id: String(c._id),
  nombre: c.nombre,
  descripcion: c.descripcion ?? "",
  categoria: c.categoria,
  estado: c.estado,
});

const responderError = (res, error, mensaje) => {
  if (error?.code === 11000) {
    return res.status(409).json({ message: "Ya existe una competencia con ese nombre." });
  }
  if (error?.name === "ValidationError") {
    const primero = Object.values(error.errors)[0];
    return res.status(400).json({ message: primero?.message ?? "Datos no válidos." });
  }
  console.error(mensaje, error);
  return res.status(500).json({ message: mensaje });
};

// GET /api/competencias?categoria=BLANDA&incluirInactivas=true
// Por defecto solo las activas. incluirInactivas solo aplica al ADMIN (pantalla de catálogo).
export const getCompetencias = async (req, res) => {
  try {
    const { categoria, incluirInactivas } = req.query;

    const filtro = {};

    if (!(incluirInactivas === "true" && req.user?.role === "ADMIN")) {
      filtro.estado = "ACTIVA";
    }

    if (categoria) {
      filtro.categoria = String(categoria).toUpperCase();
    }

    const competencias = await Competencia.find(filtro)
      .select("nombre descripcion categoria estado")
      .sort({ categoria: 1, nombre: 1 })
      .collation({ locale: "es" })
      .lean();

    return res.status(200).json(competencias);
  } catch (error) {
    return responderError(res, error, "Error al consultar las competencias.");
  }
};

// POST /api/competencias
export const crearCompetencia = async (req, res) => {
  try {
    const { nombre, descripcion, categoria } = req.body;

    // Evita duplicados aunque cambien mayúsculas o tildes ("Ingles" = "Inglés").
    const existe = await Competencia.findOne({ nombre }).collation(COLLATION).lean();
    if (existe) {
      return res.status(409).json({
        message:
          existe.estado === "INACTIVA"
            ? "Ya existe una competencia con ese nombre, pero está desactivada. Reactívala en vez de crearla."
            : "Ya existe una competencia con ese nombre.",
      });
    }

    const competencia = await Competencia.create({
      nombre,
      descripcion,
      categoria: categoria ?? "OTRA",
      creadaPor: req.user._id,
    });

    return res.status(201).json({
      message: "Competencia creada correctamente.",
      data: presentar(competencia.toObject()),
    });
  } catch (error) {
    return responderError(res, error, "Error al crear la competencia.");
  }
};

// PUT /api/competencias/:id
export const editarCompetencia = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "ID de competencia inválido." });
    }

    if (req.body.nombre !== undefined) {
      const repetida = await Competencia.findOne({ nombre: req.body.nombre, _id: { $ne: id } })
        .collation(COLLATION)
        .lean();
      if (repetida) {
        return res.status(409).json({ message: "Ya existe otra competencia con ese nombre." });
      }
    }

    const competencia = await Competencia.findByIdAndUpdate(
      id,
      { $set: req.body },
      { new: true, runValidators: true },
    ).lean();

    if (!competencia) {
      return res.status(404).json({ message: "Competencia no encontrada." });
    }

    return res.status(200).json({
      message: "Competencia actualizada correctamente.",
      data: presentar(competencia),
    });
  } catch (error) {
    return responderError(res, error, "Error al actualizar la competencia.");
  }
};

// PATCH /api/competencias/:id/desactivar
// Ya no se puede elegir en puestos y cursos nuevos; los que la tienen la conservan.
export const desactivarCompetencia = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "ID de competencia inválido." });
    }

    const competencia = await Competencia.findByIdAndUpdate(
      id,
      { $set: { estado: "INACTIVA" } },
      { new: true },
    ).lean();

    if (!competencia) {
      return res.status(404).json({ message: "Competencia no encontrada." });
    }

    const [puestos, cursos] = await Promise.all([
      Puesto.countDocuments({ competencias: id }),
      Curso.countDocuments({ competencias: id }),
    ]);

    return res.status(200).json({
      message:
        puestos + cursos > 0
          ? `Competencia desactivada. La siguen usando ${puestos} puesto(s) y ${cursos} curso(s), que no cambian.`
          : "Competencia desactivada.",
      data: { ...presentar(competencia), usadaEn: { puestos, cursos } },
    });
  } catch (error) {
    return responderError(res, error, "Error al desactivar la competencia.");
  }
};

// PATCH /api/competencias/:id/reactivar
export const reactivarCompetencia = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "ID de competencia inválido." });
    }

    const competencia = await Competencia.findByIdAndUpdate(
      id,
      { $set: { estado: "ACTIVA" } },
      { new: true },
    ).lean();

    if (!competencia) {
      return res.status(404).json({ message: "Competencia no encontrada." });
    }

    return res.status(200).json({
      message: "Competencia reactivada.",
      data: presentar(competencia),
    });
  } catch (error) {
    return responderError(res, error, "Error al reactivar la competencia.");
  }
};
