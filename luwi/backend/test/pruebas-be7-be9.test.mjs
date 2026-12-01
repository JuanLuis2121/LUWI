// Pruebas de BE-7, BE-9, BE-10 e IA-4 (sin base de datos: las consultas se simulan).
//   node --test test/pruebas-be7-be9.test.mjs
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";

const reglas = await import("../src/services/respaldoReglas.service.js");
const ia = await import("../src/services/iaFormacion.service.js");
const { default: Evaluacion } = await import("../src/models/Evaluacion.js");
const { default: IntentoEvaluacion } = await import("../src/models/IntentoEvaluacion.js");
const { default: BancoPregunta } = await import("../src/models/BancoPregunta.js");
const { default: PropuestaCapacitacion } = await import("../src/models/PropuestaCapacitacion.js");
const { default: AsignacionRuta } = await import("../src/models/AsignacionRuta.js");
const { default: ProcesoFormacion } = await import("../src/models/ProcesoFormacion.js");
const { default: Competencia } = await import("../src/models/Competencia.js");
const { default: Curso } = await import("../src/models/Curso.js");
const ctrlPrevia = await import("../src/controllers/evaluacionPreviaRRHH.controller.js");
const ctrlPropuesta = await import("../src/controllers/propuesta.controller.js");
const { editarPropuestaValidator } = await import("../src/validators/propuesta.validator.js");
const { default: app } = await import("../src/server.js");

const id = () => new mongoose.Types.ObjectId();

// ---- utilidades para simular consultas de Mongoose ----
const originales = [];
function simular(obj, metodo, fn) {
  originales.push([obj, metodo, obj[metodo]]);
  obj[metodo] = fn;
}
afterEach(() => {
  while (originales.length) {
    const [obj, metodo, original] = originales.pop();
    obj[metodo] = original;
  }
});
// Cadena tipo query: .select().sort().lean().populate() y await devuelven el valor
const consulta = (valor) => {
  const q = {
    select: () => q,
    sort: () => q,
    lean: () => q,
    populate: () => q,
    then: (ok, mal) => Promise.resolve(valor).then(ok, mal),
  };
  return q;
};
const respuesta = () => ({
  code: 200,
  body: null,
  status(c) { this.code = c; return this; },
  json(b) { this.body = b; return this; },
});
const silenciar = async (fn) => {
  const e = console.error;
  console.error = () => {};
  try { return await fn(); } finally { console.error = e; }
};

// Datos de ejemplo
const excel = { _id: id(), nombre: "Excel", categoria: "TECNICA" };
const sql = { _id: id(), nombre: "SQL", categoria: "TECNICA" };
const comunicacion = { _id: id(), nombre: "Comunicación", categoria: "BLANDA" };
const bancoDe = (comp, n) =>
  Array.from({ length: n }, (_, i) => ({
    _id: id(),
    competencia: comp._id,
    enunciado: `¿Pregunta ${i + 1} de ${comp.nombre}?`,
    opciones: ["A", "B", "C", "D"],
    respuestaCorrecta: "B",
  }));

// ===================== IA-4: respaldo por reglas =====================

test("preguntas del banco: formato del modelo e intercaladas por competencia", () => {
  const r = reglas.preguntasDelBanco([
    { competencia: excel._id, preguntas: bancoDe(excel, 3) },
    { competencia: sql._id, preguntas: bancoDe(sql, 2) },
  ]);
  assert.equal(r.length, 5);
  assert.deepEqual(
    r.map((p) => String(p.competencia)),
    [excel, sql, excel, sql, excel].map((c) => String(c._id)),
  );
  assert.deepEqual(r.map((p) => p.orden), [1, 2, 3, 4, 5]);
  assert.equal(r[0].pregunta, "¿Pregunta 1 de Excel?");
  assert.equal(r[0].tipo, "SELECCION_MULTIPLE");
});

test("examen desde el banco: avisa qué competencias no tienen preguntas", async () => {
  simular(BancoPregunta, "aggregate", async ([match]) =>
    String(match.$match.competencia) === String(excel._id) ? bancoDe(excel, 3) : [],
  );
  const r = await reglas.examenDesdeBanco([excel, sql]);
  assert.equal(r.preguntas.length, 3);
  assert.deepEqual(r.sinPreguntas, ["SQL"]);
});

const brechas = [
  { competencia: comunicacion._id, nombre: "Comunicación", nivel: "BRECHA", porcentaje: 0 },
  { competencia: sql._id, nombre: "SQL", nivel: "BRECHA", porcentaje: 33.33 },
  { competencia: excel._id, nombre: "Excel", nivel: "PARCIAL", porcentaje: 66.67 },
];

test("propuesta por reglas: de la brecha más débil a la más fuerte, sin cursos de sobra", () => {
  const cursos = [
    { _id: id(), titulo: "Excel avanzado", nivel: "avanzado", duracionHoras: 10, competencias: [excel._id] },
    { _id: id(), titulo: "Excel básico", nivel: "básico", duracionHoras: 6, competencias: [excel._id] },
    { _id: id(), titulo: "SQL y Excel para datos", nivel: "intermedio", duracionHoras: 12, competencias: [sql._id, excel._id] },
    { _id: id(), titulo: "SQL desde cero", nivel: "básico", duracionHoras: 8, competencias: [sql._id] },
    { _id: id(), titulo: "Liderazgo", nivel: "básico", duracionHoras: 4, competencias: [id()] },
  ];
  const r = reglas.propuestaPorReglas(brechas, cursos);

  // Comunicación no tiene curso; SQL se cubre con el curso que también cubre Excel
  assert.deepEqual(r.sinCurso, ["Comunicación"]);
  assert.equal(r.cursos.length, 1);
  assert.equal(String(r.cursos[0].curso), String(cursos[2]._id));
  assert.deepEqual(r.cursos[0].competencias.map(String), [sql._id, excel._id].map(String));
  assert.match(r.cursos[0].motivo, /Cubre SQL, donde obtuvo 33 %/);
  assert.match(r.cursos[0].motivo, /refuerza Excel/);
});

test("propuesta por reglas: a igualdad, prefiere el curso básico y luego el más corto", () => {
  const cursos = [
    { _id: id(), titulo: "SQL avanzado", nivel: "avanzado", duracionHoras: 5, competencias: [sql._id] },
    { _id: id(), titulo: "SQL largo", nivel: "básico", duracionHoras: 20, competencias: [sql._id] },
    { _id: id(), titulo: "SQL corto", nivel: "básico", duracionHoras: 8, competencias: [sql._id] },
  ];
  const r = reglas.propuestaPorReglas([brechas[1]], cursos);
  assert.equal(String(r.cursos[0].curso), String(cursos[2]._id));
});

test("propuesta por reglas respeta el máximo de cursos", () => {
  const muchas = Array.from({ length: 12 }, (_, i) => ({ competencia: id(), nombre: `C${i}`, nivel: "BRECHA", porcentaje: i }));
  const cursos = muchas.map((b) => ({ _id: id(), nivel: "básico", duracionHoras: 1, competencias: [b.competencia] }));
  assert.equal(reglas.propuestaPorReglas(muchas, cursos).cursos.length, reglas.MAXIMO_CURSOS_PROPUESTA);
});

// ===================== Validación de lo que devuelve la IA =====================

test("preguntas de la IA: se aceptan por id o por nombre y se descartan las inválidas", () => {
  const r = ia.validarPreguntasIA(
    [
      { enunciado: "¿Qué hace BUSCARV?", opciones: ["Busca", "Suma", "Borra", "Copia"], respuestaCorrecta: "Busca", competencia: "excel" },
      { enunciado: "¿Qué es un JOIN?", opciones: ["Une tablas", "Borra", "Crea", "Nada"], respuestaCorrecta: "Une tablas", competencia: String(sql._id) },
      { enunciado: "Sin respuesta válida", opciones: ["A", "B"], respuestaCorrecta: "C", competencia: "Excel" },
      { enunciado: "Competencia inventada", opciones: ["A", "B"], respuestaCorrecta: "A", competencia: "Cocina" },
      { enunciado: "Opciones repetidas", opciones: ["A", "a"], respuestaCorrecta: "A", competencia: "Excel" },
      { enunciado: "¿qué hace buscarv?", opciones: ["X", "Y"], respuestaCorrecta: "X", competencia: "Excel" },
      null,
    ],
    [excel, sql],
  );
  assert.equal(r.length, 2);
  assert.equal(String(r[0].competencia), String(excel._id));
  assert.equal(String(r[1].competencia), String(sql._id));
  assert.deepEqual(ia.validarPreguntasIA("texto suelto", [excel]), []);
});

test("propuesta de la IA: solo cursos existentes, sin repetir, que cubran alguna brecha", () => {
  const c1 = { _id: id(), competencias: [sql._id] };
  const c2 = { _id: id(), competencias: [id()] };
  const r = ia.validarPropuestaIA(
    [
      { curso: String(c1._id), motivo: "Porque falla en consultas." },
      { curso: String(c1._id), motivo: "repetido" },
      { curso: String(c2._id), motivo: "no cubre brechas" },
      { curso: String(id()), motivo: "inventado" },
      { id: String(c1._id) },
    ],
    [c1, c2],
    brechas,
  );
  assert.equal(r.length, 1);
  assert.equal(r[0].motivo, "Porque falla en consultas.");
  assert.equal(r[0].orden, 1);
});

test("si la IA tarda más del límite se usa el respaldo", async () => {
  const lenta = new Promise((ok) => setTimeout(() => ok("tarde"), 200));
  assert.equal(await ia.conTiempoLimite(lenta, 20), null);
  assert.equal(await ia.conTiempoLimite(Promise.reject(new Error("x")), 50), null);
  assert.equal(await ia.conTiempoLimite(Promise.resolve("ok"), 50), "ok");
});

test("sin funciones de IA todavía: examen y propuesta salen por REGLAS", async () => {
  simular(BancoPregunta, "aggregate", async ([m]) =>
    bancoDe([excel, sql].find((c) => String(c._id) === String(m.$match.competencia)), 3),
  );
  const ex = await ia.generarPreguntasPrevia({ puesto: { titulo: "Analista" }, competencias: [excel, sql] });
  assert.equal(ex.origen, "REGLAS");
  assert.equal(ex.preguntas.length, 6);

  const cursos = [{ _id: id(), nivel: "básico", duracionHoras: 4, competencias: [sql._id] }];
  const pr = await ia.generarCursosPropuesta({ puesto: { titulo: "Analista" }, brechas, cursos, nombresCompetencias: new Map() });
  assert.equal(pr.origen, "REGLAS");
  assert.equal(pr.cursos.length, 1);
});

// ===================== Lo que se guarda cumple los modelos de BD =====================

test("la evaluación previa generada con el banco cumple el modelo (BORRADOR y HABILITADA)", async () => {
  const ev = new Evaluacion({
    tipo: "PREVIA", titulo: "Evaluación previa · Analista", puesto: id(), proceso: id(), empresa: id(),
    origen: "REGLAS", estado: "BORRADOR",
    preguntas: reglas.preguntasDelBanco([{ competencia: excel._id, preguntas: bancoDe(excel, 3) }]),
  });
  await ev.validate();
  ev.estado = "HABILITADA";
  await ev.validate();
});

test("la propuesta por reglas y la asignación personalizada cumplen los modelos", async () => {
  const curso = { _id: id(), nivel: "básico", duracionHoras: 8, competencias: [sql._id] };
  const { cursos } = reglas.propuestaPorReglas(brechas, [curso]);
  const propuesta = new PropuestaCapacitacion({ proceso: id(), empresa: id(), cursos, origen: "REGLAS" });
  await propuesta.validate();

  const asignacion = new AsignacionRuta({
    proceso: id(), empresa: id(), origen: "PERSONALIZADA", propuesta: propuesta._id,
    estructura: { nombre: "Plan personalizado · Analista", puesto: id() },
    cursos: cursos.map((c, i) => ({
      curso: c.curso, titulo: "SQL desde cero", duracionHoras: 8, orden: i + 1,
      competencias: c.competencias, motivo: c.motivo, acceso: i === 0 ? "HABILITADO" : "BLOQUEADO",
    })),
  });
  await asignacion.validate();
});

test("validador de edición de propuesta", () => {
  const c = String(id());
  assert.equal(editarPropuestaValidator.safeParse({ cursos: [{ curso: c }] }).success, true);
  assert.equal(editarPropuestaValidator.safeParse({ cursos: [] }).success, false);
  assert.equal(editarPropuestaValidator.safeParse({ cursos: [{ curso: c }, { curso: c }] }).success, false);
  assert.equal(editarPropuestaValidator.safeParse({ cursos: [{ curso: "abc" }] }).success, false);
});

// ===================== Controladores (consultas simuladas) =====================

const empresa = id();
const rrhh = { _id: id(), role: "RRHH", empresa: { _id: empresa } };
const procesoDe = (extra = {}) => ({
  _id: id(), empresa, estado: "ACTIVO",
  puesto: { _id: id(), titulo: "Analista de datos", competencias: [excel._id, sql._id] },
  ...extra,
});
const simularProceso = (proceso) => simular(ProcesoFormacion, "findById", () => ({ populate: async () => proceso }));

test("BE-7: generar la evaluación sin IA crea un BORRADOR con preguntas del banco", async () => {
  const proceso = procesoDe();
  simularProceso(proceso);
  simular(Evaluacion, "findOne", () => consulta(null));
  simular(Competencia, "find", () => consulta([excel, sql]));
  simular(BancoPregunta, "aggregate", async ([m]) =>
    String(m.$match.competencia) === String(excel._id) ? bancoDe(excel, 3) : [],
  );
  let creada;
  simular(Evaluacion, "create", async (doc) => {
    creada = new Evaluacion(doc);
    await creada.validate();
    creada.populate = async () => creada;
    return creada;
  });

  const res = respuesta();
  await ctrlPrevia.generarEvaluacionPrevia({ params: { procesoId: String(proceso._id) }, body: {}, user: rrhh }, res);
  assert.equal(res.code, 201, JSON.stringify(res.body));
  assert.equal(creada.estado, "BORRADOR");
  assert.equal(creada.origen, "REGLAS");
  assert.equal(res.body.data.totalPreguntas, 3);
  assert.match(res.body.avisos[0], /Sin preguntas para: SQL/);
  assert.match(res.body.message, /banco de preguntas/);
});

test("BE-7: reglas de negocio al generar", async () => {
  const req = (proceso, body = {}) => ({ params: { procesoId: String(proceso._id) }, body, user: rrhh });

  // De otra empresa
  let p = procesoDe({ empresa: id() });
  simularProceso(p);
  let res = respuesta();
  await ctrlPrevia.generarEvaluacionPrevia(req(p), res);
  assert.equal(res.body.codigo, "OTRA_EMPRESA");

  // Proceso suspendido
  p = procesoDe({ estado: "SUSPENDIDO" });
  simularProceso(p);
  res = respuesta();
  await ctrlPrevia.generarEvaluacionPrevia(req(p), res);
  assert.equal(res.body.codigo, "PROCESO_NO_ACTIVO");

  // Ya hay un borrador
  p = procesoDe();
  simularProceso(p);
  simular(Evaluacion, "findOne", () => consulta({ estado: "BORRADOR" }));
  res = respuesta();
  await ctrlPrevia.generarEvaluacionPrevia(req(p), res);
  assert.equal(res.body.codigo, "YA_EXISTE_BORRADOR");

  // Ya habilitada
  simular(Evaluacion, "findOne", () => consulta({ estado: "HABILITADA" }));
  res = respuesta();
  await ctrlPrevia.generarEvaluacionPrevia(req(p), res);
  assert.equal(res.body.codigo, "YA_HABILITADA");

  // Ya respondida
  simular(Evaluacion, "findOne", () => consulta({ _id: id(), estado: "CERRADA" }));
  simular(IntentoEvaluacion, "findOne", () => consulta({ estado: "FINALIZADO" }));
  res = respuesta();
  await ctrlPrevia.generarEvaluacionPrevia(req(p), res);
  assert.equal(res.body.codigo, "YA_RESPONDIDA");

  // Puesto sin competencias
  simular(Evaluacion, "findOne", () => consulta(null));
  simularProceso(procesoDe({ puesto: { _id: id(), titulo: "X", competencias: [] } }));
  res = respuesta();
  await ctrlPrevia.generarEvaluacionPrevia(req(p), res);
  assert.equal(res.body.codigo, "PUESTO_SIN_COMPETENCIAS");

  // Ni IA ni banco
  simularProceso(procesoDe());
  simular(Competencia, "find", () => consulta([excel]));
  simular(BancoPregunta, "aggregate", async () => []);
  res = respuesta();
  await ctrlPrevia.generarEvaluacionPrevia(req(p), res);
  assert.equal(res.code, 422);
  assert.equal(res.body.codigo, "SIN_PREGUNTAS");
});

test("BE-7: editar, agregar y habilitar", async () => {
  const proceso = procesoDe();
  simularProceso(proceso);
  simular(Competencia, "find", () => consulta([excel, sql]));
  const ev = new Evaluacion({
    tipo: "PREVIA", titulo: "Evaluación previa", puesto: proceso.puesto._id, proceso: proceso._id,
    empresa, estado: "BORRADOR",
    preguntas: reglas.preguntasDelBanco([{ competencia: excel._id, preguntas: bancoDe(excel, 2) }]),
  });
  ev.save = async () => { await ev.validate(); return ev; };
  ev.populate = async () => ev;
  simular(Evaluacion, "findOne", () => consulta(ev));
  const base = { params: { procesoId: String(proceso._id) }, user: rrhh };

  // Editar solo el enunciado
  const preguntaId = String(ev.preguntas[0]._id);
  let res = respuesta();
  await ctrlPrevia.editarPreguntaPrevia({ ...base, params: { ...base.params, preguntaId }, body: { pregunta: "¿Enunciado nuevo?" } }, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.equal(ev.preguntas[0].pregunta, "¿Enunciado nuevo?");
  assert.equal(ev.preguntas[0].respuestaCorrecta, "B");

  // Respuesta que no está en las opciones
  res = respuesta();
  await ctrlPrevia.editarPreguntaPrevia({ ...base, params: { ...base.params, preguntaId }, body: { respuestaCorrecta: "Z" } }, res);
  assert.equal(res.body.codigo, "PREGUNTA_INVALIDA");

  // Agregar con una competencia que no es del puesto
  res = respuesta();
  await ctrlPrevia.agregarPreguntaPrevia({ ...base, body: { pregunta: "¿Otra?", opciones: ["Sí", "No"], respuestaCorrecta: "Sí", competencia: String(comunicacion._id) } }, res);
  assert.equal(res.body.codigo, "COMPETENCIA_INVALIDA");

  // Agregar bien
  res = respuesta();
  await ctrlPrevia.agregarPreguntaPrevia({ ...base, body: { pregunta: "¿Qué es SELECT?", opciones: ["Consulta", "Borra"], respuestaCorrecta: "Consulta", competencia: String(sql._id) } }, res);
  assert.equal(res.code, 201, JSON.stringify(res.body));
  assert.equal(ev.preguntas.length, 3);

  // Habilitar
  res = respuesta();
  await ctrlPrevia.habilitarEvaluacionPrevia({ ...base, body: {} }, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.equal(ev.estado, "HABILITADA");
  assert.ok(ev.fechaHabilitacion);

  // Ya no se puede editar
  res = respuesta();
  await ctrlPrevia.agregarPreguntaPrevia({ ...base, body: {} }, res);
  assert.equal(res.body.codigo, "YA_HABILITADA");
});

test("BE-9: generar la propuesta por reglas desde el resultado de la evaluación", async () => {
  const proceso = procesoDe();
  simularProceso(proceso);
  simular(IntentoEvaluacion, "findOne", () =>
    consulta({
      _id: id(), evaluacion: id(), calificacion: 33.33, estado: "FINALIZADO",
      resultadoPorCompetencia: [
        { competencia: sql._id, nombre: "SQL", correctas: 0, total: 3, porcentaje: 0, nivel: "BRECHA" },
        { competencia: excel._id, nombre: "Excel", correctas: 3, total: 3, porcentaje: 100, nivel: "DOMINA" },
      ],
      resumenIA: "x",
    }),
  );
  simular(PropuestaCapacitacion, "findOne", () => consulta(null));
  const cursoSQL = { _id: id(), titulo: "SQL desde cero", nivel: "básico", duracionHoras: 8, competencias: [sql._id] };
  simular(Curso, "find", () => consulta([cursoSQL]));
  simular(Competencia, "find", () => consulta([sql]));
  let creada;
  simular(PropuestaCapacitacion, "create", async (doc) => {
    creada = new PropuestaCapacitacion(doc);
    await creada.validate();
    creada.populate = async () => creada;
    return creada;
  });

  const res = respuesta();
  await ctrlPropuesta.generarPropuesta({ params: { procesoId: String(proceso._id) }, body: {}, user: rrhh }, res);
  assert.equal(res.code, 201, JSON.stringify(res.body));
  assert.equal(creada.origen, "REGLAS");
  assert.equal(creada.estado, "PROPUESTA");
  assert.equal(creada.cursos.length, 1);
  assert.match(creada.cursos[0].motivo, /Cubre SQL, donde obtuvo 0 %/);
});

test("BE-9: sin evaluación enviada o sin brechas no se genera propuesta", async () => {
  const proceso = procesoDe();
  simularProceso(proceso);
  simular(IntentoEvaluacion, "findOne", () => consulta(null));
  let res = respuesta();
  await ctrlPropuesta.generarPropuesta({ params: { procesoId: String(proceso._id) }, body: {}, user: rrhh }, res);
  assert.equal(res.body.codigo, "SIN_RESULTADO_PREVIO");

  simular(IntentoEvaluacion, "findOne", () =>
    consulta({ _id: id(), evaluacion: id(), resultadoPorCompetencia: [{ competencia: excel._id, nombre: "Excel", porcentaje: 100, nivel: "DOMINA" }] }),
  );
  res = respuesta();
  await ctrlPropuesta.generarPropuesta({ params: { procesoId: String(proceso._id) }, body: {}, user: rrhh }, res);
  assert.equal(res.body.codigo, "SIN_BRECHAS");
});

// ===================== BE-10 y rutas =====================

test("BE-10: mi-formación devuelve el motivo de cada curso y el origen del plan", async () => {
  const fuente = await import("node:fs/promises").then((fs) =>
    fs.readFile(new URL("../src/controllers/miFormacion.controller.js", import.meta.url), "utf8"),
  );
  assert.match(fuente, /motivo: ca\.motivo \?\? null/);
  assert.match(fuente, /origen: asignacion\.origen \?\? "PLANTILLA"/);
});

test("la evaluación previa no se cuenta como nota de curso en resultados ni en el dashboard", async () => {
  const fs = await import("node:fs/promises");
  const leer = (f) => fs.readFile(new URL(`../src/controllers/${f}`, import.meta.url), "utf8");
  assert.match(await leer("resultados.controller.js"), /tipo: \{ \$ne: "PREVIA" \}/);
  assert.match(await leer("dashboard.resumen.controller.js"), /tipo: \{ \$ne: "PREVIA" \}/);
});

test("rutas nuevas montadas y protegidas (401 sin sesión)", async () => {
  const servidor = http.createServer(app).listen(0);
  const puerto = servidor.address().port;
  const pedir = (metodo, ruta) =>
    new Promise((ok) => {
      const req = http.request({ port: puerto, path: ruta, method: metodo }, (r) => { r.resume(); r.on("end", () => ok(r.statusCode)); });
      req.end();
    });
  const p = "/api/procesos-formacion/507f1f77bcf86cd799439011";
  const casos = [
    ["GET", `${p}/evaluacion-previa`], ["POST", `${p}/evaluacion-previa`],
    ["POST", `${p}/evaluacion-previa/preguntas`], ["PUT", `${p}/evaluacion-previa/preguntas/507f1f77bcf86cd799439012`],
    ["DELETE", `${p}/evaluacion-previa/preguntas/507f1f77bcf86cd799439012`],
    ["PATCH", `${p}/evaluacion-previa/habilitar`], ["PATCH", `${p}/evaluacion-previa/cerrar`],
    ["GET", `${p}/propuesta`], ["POST", `${p}/propuesta`], ["PUT", `${p}/propuesta`],
    ["PATCH", `${p}/propuesta/aprobar`], ["PATCH", `${p}/propuesta/descartar`],
  ];
  const log = console.log; console.log = () => {};
  for (const [m, r] of casos) assert.equal(await pedir(m, r), 401, `${m} ${r}`);
  console.log = log;
  servidor.close();
});
