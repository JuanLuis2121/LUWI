import crypto from "node:crypto";
import mongoose from "mongoose";
import Invitacion from "../models/Invitacion.js";

// Utilidades de invitación de cuentas (BE-1).
// El token original solo viaja en el enlace; en la base de datos se guarda su hash.

export const HORAS_VIGENCIA_INVITACION = 48;

export function generarTokenInvitacion() {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const expiraEn = new Date(
    Date.now() + HORAS_VIGENCIA_INVITACION * 60 * 60 * 1000,
  );

  return { token, tokenHash, expiraEn };
}

// Enlace que abre la pantalla /activar-cuenta del frontend.
export function enlaceDeActivacion(token) {
  const base = process.env.FRONTEND_URL || "http://localhost:5173";
  const enlace = new URL("/activar-cuenta", base);
  enlace.searchParams.set("token", token);
  return enlace.toString();
}

/**
 * Invalida las invitaciones pendientes del usuario y crea una nueva.
 * Se usa cuando el correo no llegó o el enlace venció.
 * Devuelve { token, enlace, expiraEn }.
 */
export async function renovarInvitacion({ usuarioId, creadaPor }) {
  const { token, tokenHash, expiraEn } = generarTokenInvitacion();
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Primero se invalidan las anteriores: solo puede haber una PENDIENTE por usuario.
      await Invitacion.updateMany(
        { usuario: usuarioId, estado: "PENDIENTE" },
        { $set: { estado: "INVALIDADA", invalidadaEn: new Date() } },
        { session },
      );

      await Invitacion.create(
        [
          {
            usuario: usuarioId,
            tokenHash,
            expiraEn,
            estado: "PENDIENTE",
            creadaPor: creadaPor ?? null,
          },
        ],
        { session },
      );
    });
  } finally {
    await session.endSession();
  }

  return { token, enlace: enlaceDeActivacion(token), expiraEn };
}
