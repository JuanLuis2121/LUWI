// BD-9 · Quitar el rol ADMIN-EMPRESA (solo si el equipo lo decide).
//
//   npm run migrar:rol-admin-empresa                       -> lista los usuarios afectados
//   npm run migrar:rol-admin-empresa -- --aplicar          -> los cambia a RRHH
//   npm run migrar:rol-admin-empresa -- --aplicar --a=ADMIN -> los cambia a ADMIN
//
// Después de correrlo con --aplicar, hay que quitar "ADMIN-EMPRESA" de ROLES en
// src/models/user.model.js y de los permisos del backend (BE-4, Juan). Mientras
// el backend siga usando ese rol, NO lo quiten del enum.
import dotenv from "dotenv";
import mongoose from "mongoose";
import conectarDB from "../src/config/db.js";
import User from "../src/models/user.model.js";
import Invitacion from "../src/models/Invitacion.js";

dotenv.config();

const APLICAR = process.argv.includes("--aplicar");
const destinoArg = process.argv.find((a) => a.startsWith("--a="));
const DESTINO = destinoArg ? destinoArg.slice(4).toUpperCase() : "RRHH";

const migrar = async () => {
  try {
    if (!["RRHH", "ADMIN"].includes(DESTINO)) {
      throw new Error("El rol destino debe ser RRHH o ADMIN.");
    }
    await conectarDB();

    // Se consulta sin pasar por el enum del modelo
    const usuarios = await User.collection
      .find({ role: "ADMIN-EMPRESA" })
      .project({ email: 1, username: 1, empresa: 1, estadoCuenta: 1 })
      .toArray();

    console.log(`Usuarios con rol ADMIN-EMPRESA: ${usuarios.length}`);
    for (const u of usuarios) {
      console.log(`  - ${u.email} (${u.username ?? "sin nombre"}) · cuenta ${u.estadoCuenta ?? "?"}`);
    }

    if (!APLICAR) {
      console.log(`\nSimulación: usa --aplicar para cambiarlos a ${DESTINO}.`);
      return;
    }

    const cambio =
      DESTINO === "ADMIN"
        ? { $set: { role: "ADMIN" }, $unset: { empresa: "" } }
        : { $set: { role: "RRHH" } };
    const r = await User.collection.updateMany({ role: "ADMIN-EMPRESA" }, cambio);
    console.log(`\nUsuarios cambiados a ${DESTINO}: ${r.modifiedCount}`);

    // Las invitaciones pendientes siguen siendo válidas: la cuenta cambió de rol,
    // no de dueño. Solo se informa cuántas hay.
    const pendientes = await Invitacion.countDocuments({
      usuario: { $in: usuarios.map((u) => u._id) },
      estado: "PENDIENTE",
    });
    if (pendientes > 0) console.log(`Invitaciones pendientes de esos usuarios: ${pendientes}`);
  } catch (error) {
    console.error("Error en la migración:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

migrar();
