// BD-7 · Datos de demostración en un solo comando.
//
//   npm run seed:demo
//
// En una base limpia crea (y si ya existen, los reutiliza sin duplicar):
//   - el ADMIN general
//   - el catálogo de competencias (BD-6)
//   - una empresa y su usuario de RR. HH.
//   - 2 puestos con competencias
//   - 6 cursos publicados con unidades y competencias
//   - 1 ruta plantilla
//   - 1 postulante SIN activar, con su proceso de formación y un enlace de activación
//   - el banco de preguntas por competencia (respaldo de la IA, IA-4)
//
// Variables opcionales en el .env:
//   ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_USERNAME -> datos del ADMIN (si no, admin@luwi.demo)
//   DEMO_PASSWORD -> contraseña del ADMIN demo y de RR. HH. (por defecto LuwiDemo2026)
//   FRONTEND_URL  -> para armar el enlace de activación (por defecto http://localhost:5173)
import crypto from "node:crypto";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import conectarDB from "../src/config/db.js";
import User from "../src/models/user.model.js";
import Empresa from "../src/models/Empresa.js";
import Puesto from "../src/models/Puesto.js";
import Curso from "../src/models/Curso.js";
import RutaAprendizaje from "../src/models/RutaAprendizaje.js";
import Candidato from "../src/models/Candidato.js";
import ProcesoFormacion from "../src/models/ProcesoFormacion.js";
import Invitacion from "../src/models/Invitacion.js";
import BancoPregunta from "../src/models/BancoPregunta.js";
import { cargarCatalogo } from "./datos/catalogoCompetencias.js";
import {
  EMPRESA,
  ADMIN_DEMO,
  RRHH_DEMO,
  POSTULANTE_DEMO,
  PUESTOS,
  CURSOS,
  RUTA_PLANTILLA,
  BANCO_PREGUNTAS,
} from "./datos/demo.js";

dotenv.config();

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "LuwiDemo2026";
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
const HORAS_INVITACION = 48;

const passwordValida = (p) =>
  p.length >= 8 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /[0-9]/.test(p);

const hashAleatorio = () => bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);

// Busca por filtro; si no existe, lo crea con filtro + datos
const obtenerOCrear = async (Modelo, filtro, datos = {}) => {
  const existente = await Modelo.findOne(filtro);
  if (existente) return { doc: existente, nuevo: false };
  return { doc: await Modelo.create({ ...filtro, ...datos }), nuevo: true };
};

const resumen = [];
const anotar = (texto, nuevo) => resumen.push(`${nuevo ? "+ creado   " : "= existía  "} ${texto}`);

async function crearAdmin() {
  const email = (process.env.ADMIN_EMAIL || ADMIN_DEMO.email).trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || DEMO_PASSWORD;
  if (!passwordValida(password)) {
    throw new Error("La contraseña del ADMIN no cumple las reglas (8+ caracteres, mayúscula, minúscula y número).");
  }

  const existente = await User.findOne({ email });
  if (existente) {
    if (existente.role !== "ADMIN") {
      throw new Error(`El correo ${email} ya existe con rol ${existente.role}, no como ADMIN.`);
    }
    anotar(`ADMIN ${email}`, false);
    return { usuario: existente, email, password: null };
  }

  const usuario = await User.create({
    username: process.env.ADMIN_USERNAME || ADMIN_DEMO.username,
    nombreCompleto: process.env.ADMIN_USERNAME || ADMIN_DEMO.username,
    email,
    password: await bcrypt.hash(password, 10),
    role: "ADMIN",
    estadoCuenta: "ACTIVA",
  });
  anotar(`ADMIN ${email}`, true);
  return { usuario, email, password };
}

async function crearEmpresaYRrhh() {
  const { doc: empresa, nuevo } = await obtenerOCrear(
    Empresa,
    { correo: EMPRESA.correo },
    { nombre: EMPRESA.nombre, sector: EMPRESA.sector, password: await hashAleatorio() }
  );
  anotar(`Empresa "${empresa.nombre}"`, nuevo);

  const { doc: rrhh, nuevo: rrhhNuevo } = await obtenerOCrear(
    User,
    { email: RRHH_DEMO.email },
    {
      username: RRHH_DEMO.username,
      nombreCompleto: RRHH_DEMO.username,
      password: await bcrypt.hash(DEMO_PASSWORD, 10),
      role: "RRHH",
      empresa: empresa._id,
      estadoCuenta: "ACTIVA",
    }
  );
  if (String(rrhh.empresa) !== String(empresa._id)) {
    throw new Error(`El correo ${RRHH_DEMO.email} ya existe en otra empresa.`);
  }
  anotar(`RR. HH. ${rrhh.email}`, rrhhNuevo);
  return { empresa, rrhh };
}

async function crearPuestos(empresa, competencias) {
  const porClave = {};
  for (const datos of PUESTOS) {
    const ids = datos.competencias.map((n) => competencias.get(n)._id);
    const { doc, nuevo } = await obtenerOCrear(
      Puesto,
      { titulo: datos.titulo, empresa: empresa._id },
      { descripcion: datos.descripcion, requisitos: datos.requisitos, competencias: ids }
    );
    // Si existía sin competencias, se completan
    if (!nuevo && (!doc.competencias || doc.competencias.length === 0)) {
      doc.competencias = ids;
      await doc.save();
    }
    await Empresa.updateOne({ _id: empresa._id }, { $addToSet: { puestos: doc._id } });
    anotar(`Puesto "${doc.titulo}" (${datos.competencias.join(", ")})`, nuevo);
    porClave[datos.clave] = doc;
  }
  return porClave;
}

async function crearCursos(empresa, competencias) {
  const porClave = {};
  for (const datos of CURSOS) {
    const ids = datos.competencias.map((n) => competencias.get(n)._id);
    const { doc, nuevo } = await obtenerOCrear(
      Curso,
      { titulo: datos.titulo, empresa: empresa._id },
      {
        descripcion: datos.descripcion,
        competencia: datos.competencias[0], // texto antiguo, por compatibilidad
        competencias: ids,
        duracionHoras: datos.duracionHoras,
        nivel: datos.nivel,
        estado: "PUBLICADO",
        fechaPublicacion: new Date(),
        unidades: datos.unidades,
      }
    );
    if (!nuevo && (!doc.competencias || doc.competencias.length === 0)) {
      doc.competencias = ids;
      await doc.save();
    }
    anotar(`Curso "${doc.titulo}" [${datos.nivel}] (${datos.competencias.join(", ")})`, nuevo);
    porClave[datos.clave] = doc;
  }
  return porClave;
}

async function crearRuta(puestos, cursos) {
  const { doc, nuevo } = await obtenerOCrear(
    RutaAprendizaje,
    { nombre: RUTA_PLANTILLA.nombre, puesto: puestos[RUTA_PLANTILLA.puesto]._id },
    {
      descripcion: RUTA_PLANTILLA.descripcion,
      cursos: RUTA_PLANTILLA.cursos.map((c) => cursos[c]._id),
    }
  );
  anotar(`Ruta plantilla "${doc.nombre}"`, nuevo);
  return doc;
}

// Postulante sin activar: cuenta PENDIENTE + invitación + proceso de formación.
// En cada corrida, si la cuenta sigue pendiente, se genera un enlace nuevo
// (el anterior se invalida, porque el token original no se guarda).
async function crearPostulante(empresa, puesto, rrhh) {
  const correo = POSTULANTE_DEMO.correo;

  let usuario = await User.findOne({ email: correo });
  const usuarioNuevo = !usuario;
  if (!usuario) {
    usuario = await User.create({
      username: POSTULANTE_DEMO.nombre,
      nombreCompleto: POSTULANTE_DEMO.nombre,
      email: correo,
      password: await hashAleatorio(),
      role: "POSTULANTE",
      empresa: empresa._id,
      estadoCuenta: "PENDIENTE",
    });
  }

  const { doc: candidato } = await obtenerOCrear(
    Candidato,
    { correo },
    {
      nombre: POSTULANTE_DEMO.nombre,
      usuario: usuario._id,
      empresa: empresa._id,
      telefono: POSTULANTE_DEMO.telefono,
      habilidades: POSTULANTE_DEMO.habilidades,
      puestosAplicados: [puesto._id],
    }
  );
  if (!usuario.candidato) {
    usuario.candidato = candidato._id;
    await usuario.save();
  }
  anotar(`Postulante ${correo} (cuenta ${usuario.estadoCuenta})`, usuarioNuevo);

  const { doc: proceso, nuevo: procesoNuevo } = await obtenerOCrear(
    ProcesoFormacion,
    { candidato: candidato._id, puesto: puesto._id, estado: { $in: ["ACTIVO", "SUSPENDIDO"] } },
    { estado: "ACTIVO", empresa: empresa._id, creadoPor: rrhh._id }
  );
  anotar(`Proceso de formación para "${puesto.titulo}"`, procesoNuevo);

  let enlace = null;
  if (usuario.estadoCuenta === "PENDIENTE") {
    await Invitacion.updateMany(
      { usuario: usuario._id, estado: "PENDIENTE" },
      { $set: { estado: "INVALIDADA", invalidadaEn: new Date() } }
    );
    const token = crypto.randomBytes(32).toString("hex");
    await Invitacion.create({
      usuario: usuario._id,
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      expiraEn: new Date(Date.now() + HORAS_INVITACION * 60 * 60 * 1000),
      estado: "PENDIENTE",
      creadaPor: rrhh._id,
    });
    const url = new URL("/activar-cuenta", FRONTEND_URL);
    url.searchParams.set("token", token);
    enlace = url.toString();
  }

  return { candidato, proceso, enlace };
}

async function cargarBanco(competencias) {
  let creadas = 0;
  let existentes = 0;
  for (const [nombre, preguntas] of Object.entries(BANCO_PREGUNTAS)) {
    const competencia = competencias.get(nombre);
    if (!competencia) throw new Error(`La competencia "${nombre}" del banco no está en el catálogo.`);
    for (const pregunta of preguntas) {
      const { nuevo } = await obtenerOCrear(
        BancoPregunta,
        { competencia: competencia._id, enunciado: pregunta.enunciado },
        { opciones: pregunta.opciones, respuestaCorrecta: pregunta.respuestaCorrecta, nivel: pregunta.nivel }
      );
      if (nuevo) creadas++;
      else existentes++;
    }
  }
  resumen.push(`+ banco de preguntas: ${creadas} nuevas, ${existentes} ya existían`);
}

const seed = async () => {
  try {
    if (!passwordValida(DEMO_PASSWORD)) {
      throw new Error("DEMO_PASSWORD no cumple las reglas (8+ caracteres, mayúscula, minúscula y número).");
    }
    await conectarDB();

    const competencias = await cargarCatalogo();
    const admin = await crearAdmin();
    const { empresa, rrhh } = await crearEmpresaYRrhh();
    const puestos = await crearPuestos(empresa, competencias);
    const cursos = await crearCursos(empresa, competencias);
    await crearRuta(puestos, cursos);
    const { proceso, enlace } = await crearPostulante(empresa, puestos.web, rrhh);
    await cargarBanco(competencias);

    console.log("\n=== DATOS DE DEMOSTRACIÓN LISTOS ===");
    for (const linea of resumen) console.log(linea);

    console.log("\nAccesos:");
    console.log(`  ADMIN:   ${admin.email}${admin.password ? ` / ${admin.password}` : " (contraseña sin cambios)"}`);
    console.log(`  RR. HH.: ${RRHH_DEMO.email} / ${DEMO_PASSWORD}`);
    console.log(`  Postulante: ${POSTULANTE_DEMO.correo} (sin activar)`);
    console.log(`\nprocesoId del postulante: ${proceso._id}`);
    console.log(`Ficha: ${new URL(`/dashboard/postulantes/${proceso._id}`, FRONTEND_URL)}`);
    if (enlace) {
      console.log(`\nEnlace de activación (vence en ${HORAS_INVITACION} h):\n  ${enlace}`);
    } else {
      console.log("\nEl postulante ya activó su cuenta: no se generó enlace.");
    }
  } catch (error) {
    console.error("Error al cargar los datos de demostración:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seed();
