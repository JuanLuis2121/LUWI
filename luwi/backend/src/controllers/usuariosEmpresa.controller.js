import mongoose from "mongoose";
import User from "../models/user.model.js";
import Empresa from "../models/Empresa.js";
import Invitacion from "../models/Invitacion.js";
import { perteneceAEmpresa } from "../middlewares/auth.middleware.js";
import { renovarInvitacion } from "../services/invitacion.service.js";
import { enviarCorreoActivacion } from "../services/email.service.js";

// Usuarios del personal de una empresa (BE-3).
// No incluye postulantes: esos se gestionan en /api/candidatos.
const ROLES_PERSONAL = ["ADMIN-EMPRESA", "RRHH"];

// GET /api/empresas/:id/usuarios
export const getUsuariosEmpresa = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "ID de empresa inválido." });
    }

    // El ADMIN ve cualquier empresa; el resto, solo la suya.
    if (!perteneceAEmpresa(req.user, id)) {
      return res.status(403).json({
        message: "Solo puedes ver los usuarios de tu empresa.",
      });
    }

    const empresa = await Empresa.findById(id).select("nombre").lean();

    if (!empresa) {
      return res.status(404).json({ message: "Empresa no encontrada." });
    }

    const usuarios = await User.find({
      empresa: id,
      role: { $in: ROLES_PERSONAL },
    })
      .select("nombreCompleto username email role estadoCuenta createdAt")
      .sort({ createdAt: -1 })
      .lean();

    // Vencimiento de la invitación de los que aún no activan su cuenta.
    const pendientes = usuarios.filter((u) => u.estadoCuenta === "PENDIENTE").map((u) => u._id);
    const invitaciones = pendientes.length
      ? await Invitacion.find({ usuario: { $in: pendientes }, estado: "PENDIENTE" })
          .select("usuario expiraEn")
          .lean()
      : [];
    const vencePor = new Map(invitaciones.map((i) => [String(i.usuario), i.expiraEn]));

    return res.status(200).json({
      data: {
        empresa: { id: String(empresa._id), nombre: empresa.nombre },
        usuarios: usuarios.map((u) => {
          const expira = vencePor.get(String(u._id)) ?? null;
          return {
            id: String(u._id),
            // Mientras no activa su cuenta, el nombre aún no existe.
            nombre: u.nombreCompleto || (u.estadoCuenta === "PENDIENTE" ? null : u.username),
            email: u.email,
            role: u.role,
            estadoCuenta: u.estadoCuenta ?? "ACTIVA",
            invitacionVence: expira,
            invitacionVencida: expira ? new Date(expira) <= new Date() : u.estadoCuenta === "PENDIENTE",
            creadoEn: u.createdAt,
          };
        }),
      },
    });
  } catch (error) {
    console.error("Error al consultar los usuarios de la empresa:", error);
    return res.status(500).json({
      message: "No se pudieron consultar los usuarios de la empresa.",
    });
  }
};

// POST /api/empresas/:id/usuarios/:usuarioId/reenviar-invitacion  (Mejora 2)
// El enlace original no se puede recuperar (solo se guarda su hash), así que se
// genera uno nuevo, se invalida el anterior, se intenta enviar por correo y se
// devuelve para que el ADMIN pueda copiarlo si el correo no llega.
export const reenviarInvitacionUsuario = async (req, res) => {
  try {
    const { id, usuarioId } = req.params;

    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(usuarioId)) {
      return res.status(400).json({ message: "ID inválido." });
    }

    if (!perteneceAEmpresa(req.user, id)) {
      return res.status(403).json({ message: "Solo puedes gestionar los usuarios de tu empresa." });
    }

    const usuario = await User.findOne({
      _id: usuarioId,
      empresa: id,
      role: { $in: ROLES_PERSONAL },
    })
      .select("email estadoCuenta nombreCompleto")
      .lean();

    if (!usuario) {
      return res.status(404).json({ message: "Usuario no encontrado en esta empresa." });
    }

    if (usuario.estadoCuenta === "ACTIVA") {
      return res.status(409).json({
        message: "Este usuario ya activó su cuenta. Puede iniciar sesión con su correo.",
        codigo: "CUENTA_YA_ACTIVA",
      });
    }

    if (usuario.estadoCuenta === "DESACTIVADA") {
      return res.status(409).json({
        message: "La cuenta de este usuario está desactivada.",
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
        nombre: usuario.nombreCompleto || "",
        token,
        rol: "RRHH",
      });
    } catch (emailError) {
      console.error("Error al reenviar la invitación de RR. HH.:", emailError);
      correoEnviado = false;
    }

    return res.status(200).json({
      message: correoEnviado
        ? "Enviamos un enlace nuevo a su correo."
        : "No se pudo enviar el correo. Copia el enlace y compártelo por un medio privado.",
      data: { enlaceActivacion: enlace, expiraEn, correoEnviado },
    });
  } catch (error) {
    console.error("Error al reenviar la invitación de RR. HH.:", error);
    return res.status(500).json({ message: "No se pudo generar un enlace nuevo." });
  }
};
