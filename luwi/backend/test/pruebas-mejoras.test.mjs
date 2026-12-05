// Pruebas de las mejoras 2, 3 y 4 (backend).
//   node --test test/pruebas-mejoras.test.mjs
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

delete process.env.EMAIL_USER; // sin correo configurado: se prueba el enlace para copiar

const { segundosMinimos } = await import("../src/services/tiempoUnidad.service.js");
const { reenviarInvitacionUsuario } = await import("../src/controllers/usuariosEmpresa.controller.js");
const { revisionEvaluacionPrevia } = await import("../src/controllers/evaluacionPreviaRRHH.controller.js");
const { marcarRevisada } = await import("../src/controllers/miFormacion.controller.js");
const { default: User } = await import("../src/models/user.model.js");
const { default: Invitacion } = await import("../src/models/Invitacion.js");
const { default: Evaluacion } = await import("../src/models/Evaluacion.js");
const { default: IntentoEvaluacion } = await import("../src/models/IntentoEvaluacion.js");
const { default: ProcesoFormacion } = await import("../src/models/ProcesoFormacion.js");
const { default: AsignacionRuta } = await import("../src/models/AsignacionRuta.js");
const { default: Curso } = await import("../src/models/Curso.js");
const { default: ProgresoUnidad } = await import("../src/models/ProgresoUnidad.js");
const { default: UltimaConsulta } = await import("../src/models/UltimaConsulta.js");

const originales = [];
const simular = (o, m, f) => { originales.push([o, m, o[m]]); o[m] = f; };
afterEach(() => {
  while (originales.length) { const [o, m, f] = originales.pop(); o[m] = f; }
  delete process.env.UNIDAD_FACTOR_TIEMPO;
});
const id = () => new mongoose.Types.ObjectId();
const respuesta = () => ({ code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
const cadena = (valor) => { const q = { select: () => q, sort: () => q, populate: () => q, lean: async () => valor }; return q; };

// ---------------------------------------------------------------- Mejora 4
test("Mejora 4: tiempo mínimo por tipo de unidad", () => {
  assert.equal(segundosMinimos({ tipo: "TEXTO", contenido: "Hola mundo" }), 15, "texto corto: mínimo 15 s");
  const largo = Array(1000).fill("palabra").join(" ");
  assert.equal(segundosMinimos({ tipo: "TEXTO", contenido: largo }), 150, "1000 palabras: la mitad de 5 minutos");
  assert.equal(segundosMinimos({ tipo: "VIDEO", contenido: "" }), 60);
  assert.equal(segundosMinimos({ tipo: "ENLACE", contenido: "" }), 30);
  assert.equal(segundosMinimos({ tipo: "TEXTO", contenido: Array(9000).fill("x").join(" ") }), 300, "tope de 5 minutos");
  process.env.UNIDAD_FACTOR_TIEMPO = "0";
  assert.equal(segundosMinimos({ tipo: "VIDEO" }), 0, "el factor 0 lo desactiva");
});

function escenarioUnidad({ abiertaHaceSeg, abiertaEnOtra = false, yaRevisada = false }) {
  const candidato = id(), unidad = id(), otraUnidad = id(), curso = id(), cursoAsignado = id();
  const proceso = { _id: id(), estado: "ACTIVO" };
  const asignacion = { _id: id(), proceso: proceso._id, cursos: [{ _id: cursoAsignado, curso, acceso: "HABILITADO", orden: 1 }] };
  const unidades = [{ _id: unidad, tipo: "VIDEO", titulo: "Video", contenido: "", obligatoria: true, orden: 1 }];
  let guardada = false;
  simular(User, "findById", () => cadena({ _id: id(), role: "POSTULANTE", candidato, estadoCuenta: "ACTIVA" }));
  simular(ProcesoFormacion, "findOne", () => cadena(proceso));
  simular(AsignacionRuta, "findOne", () => cadena(asignacion));
  simular(Curso, "find", () => cadena([{ _id: curso, unidades }]));
  simular(ProgresoUnidad, "exists", async () => (yaRevisada ? { _id: id() } : null));
  simular(UltimaConsulta, "findOne", () =>
    cadena({ unidad: abiertaEnOtra ? otraUnidad : unidad, fecha: new Date(Date.now() - abiertaHaceSeg * 1000) }),
  );
  simular(ProgresoUnidad, "updateOne", async () => { guardada = true; return { upsertedCount: yaRevisada ? 0 : 1 }; });
  simular(ProgresoUnidad, "find", () => cadena(guardada ? [{ unidad }] : []));
  const req = { user: { _id: id() }, params: { asignacionId: String(asignacion._id), unidadId: String(unidad) } };
  return { req, fueGuardada: () => guardada };
}

test("Mejora 4: no se puede marcar una unidad recién abierta", async () => {
  const { req, fueGuardada } = escenarioUnidad({ abiertaHaceSeg: 5 });
  const res = respuesta();
  await marcarRevisada(req, res);
  assert.equal(res.code, 409, JSON.stringify(res.body));
  assert.equal(res.body.codigo, "CONTENIDO_SIN_VER");
  assert.ok(res.body.segundosRestantes > 50 && res.body.segundosRestantes <= 55);
  assert.equal(fueGuardada(), false);
});

test("Mejora 4: tampoco si la unidad abierta es otra", async () => {
  const { req } = escenarioUnidad({ abiertaHaceSeg: 600, abiertaEnOtra: true });
  const res = respuesta();
  await marcarRevisada(req, res);
  assert.equal(res.code, 409);
  assert.equal(res.body.codigo, "CONTENIDO_SIN_VER");
});

test("Mejora 4: después del tiempo mínimo sí se marca", async () => {
  const { req, fueGuardada } = escenarioUnidad({ abiertaHaceSeg: 61 });
  const res = respuesta();
  await marcarRevisada(req, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.equal(fueGuardada(), true);
  assert.equal(res.body.data.nuevaRevision, true);
});

test("Mejora 4: una unidad ya revisada no vuelve a pedir tiempo", async () => {
  const { req } = escenarioUnidad({ abiertaHaceSeg: 1, yaRevisada: true });
  const res = respuesta();
  await marcarRevisada(req, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
});

// ---------------------------------------------------------------- Mejora 2
function escenarioUsuario(estadoCuenta) {
  const empresa = id(), usuarioId = id();
  let invalidadas = 0, creada = null;
  simular(User, "findOne", (filtro) => {
    assert.equal(String(filtro.empresa), String(empresa), "busca el usuario dentro de la empresa");
    return cadena({ _id: usuarioId, email: "rrhh@andino.com", estadoCuenta });
  });
  simular(mongoose, "startSession", async () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} }));
  simular(Invitacion, "updateMany", async () => { invalidadas += 1; });
  simular(Invitacion, "create", async ([doc]) => { creada = doc; return [doc]; });
  const req = { user: { _id: id(), role: "ADMIN" }, params: { id: String(empresa), usuarioId: String(usuarioId) } };
  return { req, info: () => ({ invalidadas, creada }) };
}

test("Mejora 2: un usuario de RR. HH. pendiente recibe un enlace nuevo", async () => {
  const { req, info } = escenarioUsuario("PENDIENTE");
  const res = respuesta();
  await reenviarInvitacionUsuario(req, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.match(res.body.data.enlaceActivacion, /\/activar-cuenta\?token=[a-f0-9]{64}$/);
  assert.equal(res.body.data.correoEnviado, false, "sin correo configurado se devuelve para copiar");
  assert.equal(info().invalidadas, 1, "el enlace anterior queda inválido");
  assert.ok(info().creada.tokenHash && !res.body.data.enlaceActivacion.includes(info().creada.tokenHash), "solo se guarda el hash");
});

test("Mejora 2: si la cuenta ya está activa no se genera enlace", async () => {
  const { req, info } = escenarioUsuario("ACTIVA");
  const res = respuesta();
  await reenviarInvitacionUsuario(req, res);
  assert.equal(res.code, 409);
  assert.equal(res.body.codigo, "CUENTA_YA_ACTIVA");
  assert.equal(info().creada, null);
});

test("Mejora 2: RR. HH. no puede generar enlaces en otra empresa", async () => {
  const { req } = escenarioUsuario("PENDIENTE");
  req.user = { _id: id(), role: "RRHH", empresa: id() };
  const res = respuesta();
  await reenviarInvitacionUsuario(req, res);
  assert.equal(res.code, 403);
});

// ---------------------------------------------------------------- Mejora 3
test("Mejora 3: la revisión está cerrada por defecto", () => {
  const ev = new Evaluacion({ tipo: "PREVIA", titulo: "Previa", proceso: id(), puesto: id(), estado: "BORRADOR" });
  assert.equal(ev.revisionHabilitada, false);
});

function escenarioRevision(estadoIntento) {
  const empresa = id();
  const proceso = { _id: id(), empresa, estado: "ACTIVO", puesto: { _id: id(), titulo: "Dev" } };
  let guardada = false;
  const evaluacion = { _id: id(), estado: "CERRADA", revisionHabilitada: false, save: async () => { guardada = true; } };
  simular(ProcesoFormacion, "findById", () => ({ populate: async () => proceso }));
  simular(Evaluacion, "findOne", () => ({ sort: async () => evaluacion }));
  simular(IntentoEvaluacion, "findOne", () => cadena(estadoIntento ? { estado: estadoIntento } : null));
  const req = { user: { _id: id(), role: "RRHH", empresa }, params: { procesoId: String(proceso._id) }, body: { habilitada: true } };
  return { req, evaluacion, guardada: () => guardada };
}

test("Mejora 3: RR. HH. habilita la revisión cuando el postulante ya envió", async () => {
  const { req, evaluacion, guardada } = escenarioRevision("FINALIZADO");
  const res = respuesta();
  await revisionEvaluacionPrevia(req, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.equal(evaluacion.revisionHabilitada, true);
  assert.equal(guardada(), true);
  assert.equal(res.body.data.revisionHabilitada, true);
});

test("Mejora 3: no se habilita si el postulante no ha enviado la evaluación", async () => {
  const { req, guardada } = escenarioRevision("EN_CURSO");
  const res = respuesta();
  await revisionEvaluacionPrevia(req, res);
  assert.equal(res.code, 409);
  assert.equal(res.body.codigo, "SIN_RESPUESTAS");
  assert.equal(guardada(), false);
});

test("Mejora 3: exige un valor verdadero o falso", async () => {
  const { req } = escenarioRevision("FINALIZADO");
  req.body = { habilitada: "si" };
  const res = respuesta();
  await revisionEvaluacionPrevia(req, res);
  assert.equal(res.code, 400);
});

const { revisionMiEvaluacionPrevia, obtenerMiEvaluacionPrevia } = await import("../src/controllers/miEvaluacionPrevia.controller.js");

function escenarioPostulante(revisionHabilitada) {
  const candidato = id(), p1 = id(), p2 = id();
  const proceso = { _id: id(), estado: "ACTIVO", puesto: { _id: id(), titulo: "Dev" } };
  const ev = {
    _id: id(), titulo: "Previa", descripcion: "", estado: "CERRADA", revisionHabilitada,
    preguntas: [
      { _id: p1, pregunta: "¿2+2?", opciones: ["3", "4"], respuestaCorrecta: "4", competencia: { nombre: "Lógica" }, orden: 1 },
      { _id: p2, pregunta: "¿Capital?", opciones: ["Santo Domingo", "Santiago"], respuestaCorrecta: "Santo Domingo", competencia: { nombre: "Cultura" }, orden: 2 },
    ],
    populate: async () => {},
  };
  const intento = {
    _id: id(), estado: "FINALIZADO", calificacion: 50, fechaInicio: new Date(), fechaFinalizacion: new Date(),
    respuestas: [{ pregunta: p1, respuesta: "4", esCorrecta: true }, { pregunta: p2, respuesta: "Santiago", esCorrecta: false }],
    resultadoPorCompetencia: [{ nombre: "Lógica", porcentaje: 100, nivel: "DOMINA" }, { nombre: "Cultura", porcentaje: 0, nivel: "BRECHA" }],
  };
  simular(User, "findById", () => cadena({ _id: id(), role: "POSTULANTE", candidato, estadoCuenta: "ACTIVA" }));
  simular(ProcesoFormacion, "findOne", () => cadena(proceso));
  simular(AsignacionRuta, "findOne", () => cadena(null));
  simular(Evaluacion, "findOne", () => ({ sort: async () => ev }));
  simular(IntentoEvaluacion, "findOne", () => ({ sort: async () => intento }));
  return { req: { user: { _id: id() } } };
}

test("Mejora 3: el postulante ve su calificación al terminar", async () => {
  const { req } = escenarioPostulante(false);
  const res = respuesta();
  await obtenerMiEvaluacionPrevia(req, res);
  assert.equal(res.body.data.estado, "COMPLETADA");
  assert.deepEqual(
    { c: res.body.data.resultado.calificacion, ok: res.body.data.resultado.correctas, t: res.body.data.resultado.total, r: res.body.data.resultado.revisionHabilitada },
    { c: 50, ok: 1, t: 2, r: false },
  );
  assert.equal(res.body.data.resultado.porCompetencia[1].nivel, "BRECHA");
});

test("Mejora 3: sin permiso de RR. HH. no ve las respuestas correctas", async () => {
  const { req } = escenarioPostulante(false);
  const res = respuesta();
  await revisionMiEvaluacionPrevia(req, res);
  assert.equal(res.code, 403);
  assert.equal(res.body.codigo, "REVISION_NO_HABILITADA");
});

test("Mejora 3: con la revisión habilitada ve cuáles acertó y cuáles no", async () => {
  const { req } = escenarioPostulante(true);
  const res = respuesta();
  await revisionMiEvaluacionPrevia(req, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  const [a, b] = res.body.data.preguntas;
  assert.deepEqual([a.esCorrecta, a.tuRespuesta, a.respuestaCorrecta], [true, "4", "4"]);
  assert.deepEqual([b.esCorrecta, b.tuRespuesta, b.respuestaCorrecta], [false, "Santiago", "Santo Domingo"]);
});
