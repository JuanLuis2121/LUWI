import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";

const {
  nivelDePorcentaje,
  resultadoPorCompetencia,
  resumenPorReglas,
  resumirBrechas,
} = await import("../src/services/evaluacionPrevia.service.js");
const { MATRIZ_PERMISOS, permisosDeRol, permitir } = await import("../src/middlewares/permisos.middleware.js");
const { default: Evaluacion } = await import("../src/models/Evaluacion.js");
const { default: IntentoEvaluacion } = await import("../src/models/IntentoEvaluacion.js");
const { puestoSchema } = await import("../src/validators/puesto.validator.js");
const { crearCompetenciaValidator, editarCompetenciaValidator } = await import("../src/validators/competencia.validator.js");
const { generarTokenInvitacion, enlaceDeActivacion } = await import("../src/services/invitacion.service.js");
const { createCandidato } = await import("../src/controllers/candidato.Controller.js");
const { default: app } = await import("../src/server.js");

const id = () => new mongoose.Types.ObjectId();

// ---------- BE-8: cálculo por competencia ----------
test("el servicio usa los mismos umbrales que el modelo de Dominic y Naomy", async () => {
  const modelo = await import("../src/models/IntentoEvaluacion.js");
  assert.equal(nivelDePorcentaje, modelo.nivelPorPorcentaje);
});

test("niveles por competencia según los umbrales acordados", () => {
  assert.equal(nivelDePorcentaje(100), "DOMINA");
  assert.equal(nivelDePorcentaje(80), "DOMINA");
  assert.equal(nivelDePorcentaje(79.99), "PARCIAL");
  assert.equal(nivelDePorcentaje(50), "PARCIAL");
  assert.equal(nivelDePorcentaje(49), "BRECHA");
  assert.equal(nivelDePorcentaje(0), "BRECHA");
});

test("agrupa por competencia y ordena de la más débil a la más fuerte", () => {
  const excel = id(), sql = id(), com = id();
  const preguntas = [
    { _id: id(), competencia: excel }, { _id: id(), competencia: excel }, { _id: id(), competencia: excel },
    { _id: id(), competencia: sql }, { _id: id(), competencia: sql },
    { _id: id(), competencia: com },
  ];
  const correctas = new Set([0, 1, 2, 3].map((i) => String(preguntas[i]._id)));
  const calificadas = preguntas.map((p) => ({ pregunta: p._id, esCorrecta: correctas.has(String(p._id)) }));
  const nombres = new Map([[String(excel), "Excel"], [String(sql), "SQL"], [String(com), "Comunicación"]]);

  const r = resultadoPorCompetencia(preguntas, calificadas, nombres);
  assert.deepEqual(r.map((x) => [x.nombre, x.correctas, x.total, x.porcentaje, x.nivel]), [
    ["Comunicación", 0, 1, 0, "BRECHA"],
    ["SQL", 1, 2, 50, "PARCIAL"],
    ["Excel", 3, 3, 100, "DOMINA"],
  ]);
});

test("resumen por reglas menciona fortalezas, parciales y brechas", () => {
  const texto = resumenPorReglas({
    puesto: "Analista de datos",
    calificacion: 58.33,
    resultado: [
      { nombre: "Comunicación", nivel: "BRECHA" },
      { nombre: "SQL", nivel: "PARCIAL" },
      { nombre: "Excel", nivel: "DOMINA" },
    ],
  });
  assert.match(texto, /Analista de datos: 58.33%/);
  assert.match(texto, /Domina Excel/);
  assert.match(texto, /parcial de SQL/);
  assert.match(texto, /brechas principales están en Comunicación/);
  assert.match(texto, /decisión final corresponde a la empresa/);
});

test("si la IA no tiene explicarBrechas, el resumen sale por reglas y no falla", async () => {
  const r = await resumirBrechas({ puesto: "X", calificacion: 100, resultado: [{ nombre: "Excel", nivel: "DOMINA" }] });
  assert.equal(r.origen, "REGLAS");
  assert.match(r.texto, /No se detectaron brechas/);
});

// ---------- BD-1 / BD-2: modelos ----------
test("evaluación PREVIA no exige curso pero sí puesto, proceso y competencia por pregunta", async () => {
  const sinCompetencia = new Evaluacion({
    tipo: "PREVIA", titulo: "Evaluación previa", puesto: id(), proceso: id(),
    preguntas: [{ pregunta: "¿Qué es BUSCARV?", opciones: ["Función", "Tabla"], respuestaCorrecta: "Función" }],
  });
  const e1 = await sinCompetencia.validate().catch((e) => e);
  assert.ok(e1?.errors?.preguntas, "debe exigir competencia en cada pregunta");
  assert.ok(!e1.errors.curso, "no debe exigir curso");

  const ok = new Evaluacion({
    tipo: "PREVIA", titulo: "Evaluación previa", puesto: id(), proceso: id(), origen: "IA",
    preguntas: [{ pregunta: "¿Qué es BUSCARV?", opciones: ["Función", "Tabla"], respuestaCorrecta: "Función", competencia: id() }],
  });
  await ok.validate();

  // Estados propios de la previa (BD-1): HABILITADA / CERRADA, no PUBLICADA
  ok.estado = "HABILITADA";
  await ok.validate();
  assert.ok(ok.fechaHabilitacion, "al habilitarla se guarda la fecha");
  ok.estado = "PUBLICADA";
  assert.ok((await ok.validate().catch((e) => e))?.errors?.estado);

  const sinPuesto = new Evaluacion({ tipo: "PREVIA", titulo: "Evaluación previa" });
  const e2 = await sinPuesto.validate().catch((e) => e);
  assert.ok(e2.errors.puesto && e2.errors.proceso);
});

test("evaluación de CURSO sigue exigiendo curso (no se rompe lo que ya existía)", async () => {
  const e = await new Evaluacion({ titulo: "Examen final" }).validate().catch((x) => x);
  assert.ok(e.errors.curso);
});

test("intento PREVIA no exige curso ni asignación y guarda el resultado por competencia", async () => {
  const intento = new IntentoEvaluacion({
    tipo: "PREVIA", evaluacion: id(), proceso: id(), postulante: id(), empresa: id(), numeroIntento: 1,
    estado: "FINALIZADO", puntajeObtenido: 3, puntajeTotal: 4,
    resultadoPorCompetencia: [{ competencia: id(), nombre: "Excel", correctas: 3, total: 4, porcentaje: 75, nivel: "PARCIAL" }],
    resumenIA: "Resumen",
  });
  await intento.validate();
  assert.equal(intento.calificacion, 75);

  const deCurso = await new IntentoEvaluacion({
    evaluacion: id(), proceso: id(), postulante: id(), empresa: id(), numeroIntento: 1,
  }).validate().catch((e) => e);
  assert.ok(deCurso.errors.curso && deCurso.errors.asignacion && deCurso.errors.cursoAsignadoId);
});

// ---------- BE-4: matriz de permisos ----------
test("matriz de permisos: cada rol ve lo que le toca", () => {
  const admin = permisosDeRol("ADMIN");
  const rrhh = permisosDeRol("RRHH");
  const post = permisosDeRol("POSTULANTE");
  assert.equal(admin.empresas.gestionar, true);
  assert.equal(rrhh.empresas.gestionar, false);
  assert.equal(rrhh.candidatos.ver, true, "RR. HH. ahora puede listar candidatos");
  assert.equal(admin.competencias.gestionar, true);
  assert.equal(rrhh.competencias.gestionar, false);
  assert.equal(post.miFormacion.ver, true);
  assert.equal(post.candidatos.ver, false);
  assert.equal(admin.puestos.gestionar, true, "el ADMIN (equipo LUWI) gestiona puestos de cualquier empresa");
  assert.equal(rrhh.usuarios.invitar, false, "solo el ADMIN invita usuarios de RR. HH.");
  assert.equal(permisosDeRol("ADMIN-EMPRESA").candidatos.ver, false, "ADMIN-EMPRESA ya no existe (BD-9)");
  assert.ok(Object.isFrozen(MATRIZ_PERMISOS));
  assert.throws(() => permitir("inventado", "ver"));
});

test("permitir responde 403 al rol sin permiso y deja pasar al permitido", () => {
  const mw = permitir("competencias", "gestionar");
  const res = { code: 0, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  let paso = false;
  const log = console.log; console.log = () => {};
  mw({ user: { role: "RRHH" }, originalUrl: "/x" }, res, () => { paso = true; });
  assert.equal(res.code, 403); assert.equal(paso, false);
  mw({ user: { role: "ADMIN" }, originalUrl: "/x" }, res, () => { paso = true; });
  console.log = log;
  assert.equal(paso, true);
});

// ---------- BE-6: validadores ----------
test("validador de puesto conserva las competencias y rechaza ids inválidos o repetidos", () => {
  const base = { titulo: "Analista", empresa: String(id()), descripcion: "d", requisitos: "r" };
  const c = String(id());
  const ok = puestoSchema.safeParse({ ...base, competencias: [c] });
  assert.equal(ok.success, true);
  assert.deepEqual(ok.data.competencias, [c]);
  assert.equal(puestoSchema.safeParse({ ...base, competencias: ["abc"] }).success, false);
  assert.equal(puestoSchema.safeParse({ ...base, competencias: [c, c] }).success, false);
  assert.equal(puestoSchema.safeParse(base).success, true, "competencias es opcional");
});

test("validadores de competencia", () => {
  assert.equal(crearCompetenciaValidator.safeParse({ nombre: "Excel", categoria: "tecnica" }).data.categoria, "TECNICA");
  assert.equal(crearCompetenciaValidator.safeParse({ nombre: "E" }).success, false);
  assert.equal(crearCompetenciaValidator.safeParse({ nombre: "Excel", categoria: "X" }).success, false);
  assert.equal(editarCompetenciaValidator.safeParse({}).success, false);
});

// ---------- BE-1: invitación ----------
test("token de invitación y enlace de activación", () => {
  process.env.FRONTEND_URL = "http://localhost:5173";
  const { token, tokenHash, expiraEn } = generarTokenInvitacion();
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(token, tokenHash);
  assert.ok(expiraEn > new Date());
  assert.equal(enlaceDeActivacion(token), `http://localhost:5173/activar-cuenta?token=${token}`);
});

// ---------- BE-5: validaciones de entrada ----------
test("crear postulante valida datos antes de tocar la base de datos", async () => {
  const llamar = async (body, user = { role: "RRHH", empresa: { _id: id() }, _id: id() }) => {
    const res = { code: 0, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    await createCandidato({ body, user }, res);
    return res;
  };
  assert.equal((await llamar({ correo: "a@b.com" })).code, 400);
  assert.equal((await llamar({ nombre: "Ana", correo: "no-es-correo" })).code, 400);
  assert.equal((await llamar({ nombre: "Ana", correo: "a@b.com", puestoId: "123" })).code, 400);
  const admin = await llamar({ nombre: "Ana", correo: "a@b.com" }, { role: "ADMIN", _id: id() });
  assert.equal(admin.code, 403);
  assert.match(admin.body.message, /Indica el puesto/);
});

// ---------- Rutas montadas (sin sesión deben responder 401, no 404) ----------
test("rutas nuevas montadas y protegidas", async () => {
  const servidor = http.createServer(app).listen(0);
  const puerto = servidor.address().port;
  const pedir = (metodo, ruta) =>
    new Promise((ok) => {
      const req = http.request({ port: puerto, path: ruta, method: metodo }, (r) => { r.resume(); r.on("end", () => ok(r.statusCode)); });
      req.end();
    });
  const casos = [
    ["GET", "/api/auth/permisos"],
    ["POST", "/api/candidatos/507f1f77bcf86cd799439011/reenviar-invitacion"],
    ["GET", "/api/empresas/507f1f77bcf86cd799439011/usuarios"],
    ["POST", "/api/empresas/507f1f77bcf86cd799439011/invitaciones/rrhh"],
    ["POST", "/api/competencias"],
    ["PATCH", "/api/competencias/507f1f77bcf86cd799439011/desactivar"],
    ["GET", "/api/mi-formacion/evaluacion-previa"],
    ["POST", "/api/mi-formacion/evaluacion-previa/intento"],
    ["PUT", "/api/mi-formacion/evaluacion-previa/intento/507f1f77bcf86cd799439011"],
    ["GET", "/api/progreso"],
  ];
  for (const [m, r] of casos) assert.equal(await pedir(m, r), 401, `${m} ${r}`);
  assert.equal(await pedir("POST", "/api/auth/register"), 401, "register ya no existe (cae en el router general, que pide sesión)");
  servidor.close();
});
