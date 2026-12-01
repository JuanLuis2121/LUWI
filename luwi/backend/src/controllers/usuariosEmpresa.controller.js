import mongoose from "mongoose";
import User from "../models/user.model.js";
import Empresa from "../models/Empresa.js";
import Invitacion from "../models/Invitacion.js";
import { perteneceAEmpresa } from "../middlewares/auth.middleware.js";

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
