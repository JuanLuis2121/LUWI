import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import Candidato from "../models/Candidato.js";
import User, { ROLES } from "../models/user.model.js";
import Invitacion from "../models/Invitacion.js";
import Puesto from "../models/Puesto.js";
import ProcesoFormacion from "../models/ProcesoFormacion.js";
import { enviarCorreoActivacion } from "../services/email.service.js";
import {
  generarTokenInvitacion,
  enlaceDeActivacion,
  renovarInvitacion,
} from "../services/invitacion.service.js";

const ROL_POSTULANTE = ROLES[3]; // "POSTULANTE"

const isValidId = (id) => mongoose.isValidObjectId(id);

const esAdmin = (req) => req.user?.role === "ADMIN";

// Empresa del usuario de la sesión (el ADMIN general no tiene).
const getEmpresaId = (req) => req.user.empresa?._id ?? req.user.empresa ?? null;

// El ADMIN ve todos los postulantes; el resto, solo los de su empresa.
const filtroEmpresa = (req) => (esAdmin(req) ? {} : { empresa: getEmpresaId(req) });

const errorConEstado = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

// GET /api/candidatos
export const getCandidatos = async (req, res) => {
  try {
    const candidatos = await Candidato.find(filtroEmpresa(req))
      .select("-password")
      .populate("usuario", "username email role estadoCuenta")
      .populate("puestosAplicados", "titulo")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json(candidatos);
  } catch (error) {
    console.error("Error al consultar postulantes:", error);
    return res.status(500).json({
      message: "Error al consultar postulantes.",
    });
  }
};

// GET /api/candidatos/:id
export const getCandidato = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        message: "ID de postulante inválido.",
      });
    }

    const candidato = await Candidato.findOne({
      _id: req.params.id,
      ...filtroEmpresa(req),
    })
      .select("-password")
      .populate("usuario", "username email role estadoCuenta")
      .populate("puestosAplicados", "titulo")
      .lean();

    if (!candidato) {
      return res.status(404).json({
        message: "Postulante no encontrado.",
      });
    }

    return res.status(200).json(candidato);
  } catch (error) {
    console.error("Error al consultar el postulante:", error);
    return res.status(500).json({
      message: "Error al consultar el postulante.",
    });
  }
};

// POST /api/candidatos  (BE-5: enrolar en un paso)
// body: { nombre, correo, telefono?, habilidades?, puestosAplicados?, puestoId? }
// Si viene puestoId, en la misma operación se crea el proceso de formación para ese puesto.
// El ADMIN general debe enviar puestoId: la empresa se toma del puesto.
export const createCandidato = async (req, res) => {
  const {
    nombre,
    correo,
    telefono,
    habilidades = [],
    puestosAplicados = [],
    puestoId,
  } = req.body ?? {};

  if (
    typeof nombre !== "string" ||
    !nombre.trim() ||
    typeof correo !== "string" ||
    !correo.trim()
  ) {
    return res.status(400).json({
      message: "Nombre y correo son obligatorios.",
    });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
    return res.status(400).json({
      message: "Escribe un correo válido.",
    });
  }

  if (
    !Array.isArray(habilidades) ||
    habilidades.some((h) => typeof h !== "string") ||
    !Array.isArray(puestosAplicados) ||
    puestosAplicados.some((id) => !isValidId(id))
  ) {
    return res.status(400).json({
      message: "Habilidades o puestos aplicados inválidos.",
    });
  }

  if (puestoId !== undefined && puestoId !== null && puestoId !== "" && !isValidId(puestoId)) {
    return res.status(400).json({
      message: "El puesto indicado no es válido.",
    });
  }

  const tienePuesto = Boolean(puestoId);

  // Empresa: la del usuario de la sesión; para el ADMIN, la del puesto.
  let empresaId = getEmpresaId(req);

  if (!empresaId) {
    if (!esAdmin(req) || !tienePuesto) {
      return res.status(403).json({
        message: esAdmin(req)
          ? "Indica el puesto para saber a qué empresa pertenece el postulante."
          : "No tienes una empresa asociada.",
      });
    }

    const puestoAdmin = await Puesto.findById(puestoId).select("empresa").lean();

    if (!puestoAdmin) {
      return res.status(404).json({ message: "Puesto no encontrado." });
    }

    empresaId = puestoAdmin.empresa;
  }

  const email = correo.trim().toLowerCase();
  const nombreLimpio = nombre.trim();
  const habilidadesLimpias = [...new Set(habilidades.map((h) => h.trim()).filter(Boolean))];

  // El puesto del proceso también queda como puesto de interés.
  const puestosInteres = [...new Set([...puestosAplicados.map(String), ...(tienePuesto ? [String(puestoId)] : [])])];

  const { token, tokenHash, expiraEn } = generarTokenInvitacion();

  const session = await mongoose.startSession();

  let candidatoCreado;
  let procesoCreado = null;

  try {
    await session.withTransaction(async () => {
      // Los puestos deben ser de la misma empresa.
      const puestosValidos = await Puesto.countDocuments({
        _id: { $in: puestosInteres },
        empresa: empresaId,
      }).session(session);

      if (puestosValidos !== puestosInteres.length) {
        throw errorConEstado(400, "Uno o más puestos no pertenecen a la empresa.");
      }

      // No crear otra cuenta si el correo ya existe.
      const usuarioExistente = await User.findOne({ email }).session(session);

      if (usuarioExistente) {
        throw errorConEstado(
          409,
          "El correo ya está registrado. No se modificó la cuenta existente.",
        );
      }

      // Cuenta pendiente: se activa con el enlace de invitación.
      const [usuario] = await User.create(
        [
          {
            username: nombreLimpio,
            nombreCompleto: nombreLimpio,
            email,
            password: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10),
            role: ROL_POSTULANTE,
            empresa: empresaId,
            estadoCuenta: "PENDIENTE",
          },
        ],
        { session },
      );

      const [candidato] = await Candidato.create(
        [
          {
            nombre: nombreLimpio,
            correo: email,
            usuario: usuario._id,
            empresa: empresaId,
            telefono,
            habilidades: habilidadesLimpias,
            puestosAplicados: puestosInteres,
          },
        ],
        { session },
      );

      await User.updateOne(
        { _id: usuario._id },
        { $set: { candidato: candidato._id } },
        { session },
      );

      await Invitacion.create(
        [
          {
            usuario: usuario._id,
            tokenHash,
            expiraEn,
            estado: "PENDIENTE",
            creadaPor: req.user._id,
          },
        ],
        { session },
      );

      // Proceso de formación para el puesto al que aplica.
      if (tienePuesto) {
        const [proceso] = await ProcesoFormacion.create(
          [
            {
              candidato: candidato._id,
              empresa: empresaId,
              puesto: puestoId,
              estado: "ACTIVO",
              fechaInicio: new Date(),
              creadoPor: req.user._id,
            },
          ],
          { session },
        );

        procesoCreado = proceso;
      }

      candidatoCreado = candidato;
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "El correo ya está registrado.",
      });
    }

    if (error.status === 400 || error.status === 409) {
      return res.status(error.status).json({ message: error.message });
    }

    if (error.name === "ValidationError") {
      const primero = Object.values(error.errors)[0];
      return res.status(400).json({ message: primero?.message ?? "Datos no válidos." });
    }

    console.error("Error al crear el postulante:", error);
    return res.status(500).json({
      message: "Error al crear el postulante.",
    });
  } finally {
    await session.endSession();
  }

  // El correo se envía después de confirmar la transacción.
  const respuesta = {
    candidato: candidatoCreado,
    proceso: procesoCreado
      ? { id: String(procesoCreado._id), puesto: String(procesoCreado.puesto), estado: procesoCreado.estado }
      : null,
  };

  try {
    await enviarCorreoActivacion({ correo: email, nombre: nombreLimpio, token });
  } catch (emailError) {
    console.error("Error al enviar correo de activación:", emailError);

    // Plan B: se devuelve el enlace para que RR. HH. lo copie y se lo haga llegar.
    return res.status(201).json({
      message:
        "Postulante creado, pero no se pudo enviar el correo. Copia el enlace de activación y envíaselo.",
      ...respuesta,
      correoEnviado: false,
      enlaceActivacion: enlaceDeActivacion(token),
      expiraEn,
    });
  }

  return res.status(201).json({
    message: procesoCreado
      ? "Postulante enrolado en el puesto. Invitación enviada por correo."
      : "Postulante creado correctamente. Invitación enviada por correo.",
    ...respuesta,
    correoEnviado: true,
  });
};

// POST /api/candidatos/:id/reenviar-invitacion  (BE-1)
// Genera un enlace nuevo (el anterior queda inválido), intenta enviarlo por correo
// y lo devuelve para que RR. HH. pueda copiarlo si el correo no llega.
export const reenviarInvitacion = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "ID de postulante inválido." });
    }

    const candidato = await Candidato.findOne({
      _id: req.params.id,
      ...filtroEmpresa(req),
    })
      .select("nombre correo usuario")
      .lean();

    if (!candidato || !candidato.usuario) {
      return res.status(404).json({ message: "Postulante no encontrado." });
    }

    const usuario = await User.findById(candidato.usuario)
      .select("email estadoCuenta role")
      .lean();

    if (!usuario) {
      return res.status(404).json({ message: "El postulante no tiene una cuenta creada." });
    }

    if (usuario.estadoCuenta === "ACTIVA") {
      return res.status(409).json({
        message: "Este postulante ya activó su cuenta. Puede iniciar sesión con su correo.",
        codigo: "CUENTA_YA_ACTIVA",
      });
    }

    if (usuario.estadoCuenta === "DESACTIVADA") {
      return res.status(409).json({
        message: "La cuenta del postulante está desactivada.",
        codigo: "CUENTA_DESACTIVADA",
      });
    }

    const { token, enlace, expiraEn } = await renovarInvitacion({
      usuarioId: usuario._id,
      creadaPor: req.user._id,
    });

    let correoEnviado = true;

    try {
      await enviarCorreoActivacion({
        correo: usuario.email,
        nombre: candidato.nombre,
        token,
      });
    } catch (emailError) {
      console.error("Error al reenviar la invitación:", emailError);
      correoEnviado = false;
    }

    return res.status(200).json({
      message: correoEnviado
        ? "Enviamos un enlace nuevo al correo del postulante."
        : "No se pudo enviar el correo. Copia el enlace y envíaselo al postulante.",
      data: {
        enlaceActivacion: enlace,
        expiraEn,
        correoEnviado,
      },
    });
  } catch (error) {
    console.error("Error al reenviar la invitación:", error);
    return res.status(500).json({
      message: "No se pudo generar un enlace nuevo.",
    });
  }
};

// PUT /api/candidatos/:id
export const updateCandidato = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        message: "ID de postulante inválido.",
      });
    }

    const actual = await Candidato.findOne({
      _id: req.params.id,
      ...filtroEmpresa(req),
    })
      .select("empresa")
      .lean();

    if (!actual) {
      return res.status(404).json({
        message: "Postulante no encontrado.",
      });
    }

    // Solo se permiten campos del perfil.
    const cambios = {};

    if (req.body.nombre !== undefined) {
      if (typeof req.body.nombre !== "string" || !req.body.nombre.trim()) {
        return res.status(400).json({ message: "El nombre no puede quedar vacío." });
      }
      cambios.nombre = req.body.nombre.trim();
    }

    if (req.body.telefono !== undefined) {
      cambios.telefono = req.body.telefono;
    }

    if (req.body.habilidades !== undefined) {
      if (!Array.isArray(req.body.habilidades)) {
        return res.status(400).json({
          message: "Las habilidades deben ser un arreglo.",
        });
      }
      cambios.habilidades = req.body.habilidades;
    }

    if (req.body.puestosAplicados !== undefined) {
      const puestos = req.body.puestosAplicados;

      if (!Array.isArray(puestos) || puestos.some((id) => !isValidId(id))) {
        return res.status(400).json({
          message: "Puestos aplicados inválidos.",
        });
      }

      const cantidad = await Puesto.countDocuments({
        _id: { $in: puestos },
        empresa: actual.empresa,
      });

      if (cantidad !== new Set(puestos.map(String)).size) {
        return res.status(400).json({
          message: "Uno o más puestos no pertenecen a la empresa.",
        });
      }

      cambios.puestosAplicados = puestos;
    }

    const candidato = await Candidato.findOneAndUpdate(
      { _id: actual._id },
      { $set: cambios },
      { new: true, runValidators: true },
    ).select("-password");

    return res.status(200).json({
      message: "Postulante actualizado correctamente.",
      candidato,
    });
  } catch (error) {
    console.error("Error al actualizar el postulante:", error);
    return res.status(500).json({
      message: "Error al actualizar el postulante.",
    });
  }
};

// DELETE /api/candidatos/:id
export const deleteCandidato = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({
      message: "ID de postulante inválido.",
    });
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const candidato = await Candidato.findOne({
        _id: req.params.id,
        ...filtroEmpresa(req),
      }).session(session);

      if (!candidato) {
        throw errorConEstado(404, "Postulante no encontrado.");
      }

      await Candidato.deleteOne({ _id: candidato._id }).session(session);

      if (candidato.usuario) {
        await Invitacion.deleteMany({ usuario: candidato.usuario }).session(session);

        await User.deleteOne({
          _id: candidato.usuario,
          role: ROL_POSTULANTE,
        }).session(session);
      }
    });

    return res.status(200).json({
      message: "Postulante eliminado correctamente.",
    });
  } catch (error) {
    if (error.status === 404) {
      return res.status(404).json({ message: error.message });
    }

    console.error("Error al eliminar el postulante:", error);
    return res.status(500).json({
      message: "Error al eliminar el postulante.",
    });
  } finally {
    await session.endSession();
  }
};
