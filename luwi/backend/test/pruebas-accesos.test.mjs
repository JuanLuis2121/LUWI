// Accesos por rol: el ADMIN gestiona puestos de cualquier empresa; RR. HH., solo los de la suya.
//   node --test test/pruebas-accesos.test.mjs
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

const { default: Puesto } = await import("../src/models/Puesto.js");
const { default: Empresa } = await import("../src/models/Empresa.js");
const { createPuesto, updatePuesto, deletePuesto } = await import("../src/controllers/puesto.Controller.js");
const { puestoSchema } = await import("../src/validators/puesto.validator.js");
const { MATRIZ_PERMISOS } = await import("../src/middlewares/permisos.middleware.js");

const id = () => new mongoose.Types.ObjectId();
const originales = [];
const simular = (obj, metodo, fn) => { originales.push([obj, metodo, obj[metodo]]); obj[metodo] = fn; };
afterEach(() => { while (originales.length) { const [o, m, f] = originales.pop(); o[m] = f; } });
const consulta = (valor) => { const q = { select: () => q, lean: () => q, populate: () => q, then: (a, b) => Promise.resolve(valor).then(a, b) }; return q; };
const respuesta = () => ({ code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });

const admin = { _id: id(), role: "ADMIN" };
const empresaRRHH = id();
const rrhh = { _id: id(), role: "RRHH", empresa: { _id: empresaRRHH } };
const datos = { titulo: "Analista", descripcion: "Analiza datos", requisitos: "Excel" };

test("ADMIN-EMPRESA ya no aparece en ningún permiso", () => {
  for (const acciones of Object.values(MATRIZ_PERMISOS)) {
    for (const roles of Object.values(acciones)) assert.ok(!roles.includes("ADMIN-EMPRESA"));
  }
});

test("la empresa del puesto es opcional en el validador (RR. HH. usa la de su sesión)", () => {
  assert.equal(puestoSchema.safeParse(datos).success, true);
  assert.equal(puestoSchema.safeParse({ ...datos, empresa: "x" }).success, false);
});

test("ADMIN crea un puesto en la empresa que elige", async () => {
  const empresa = id();
  simular(Empresa, "exists", async () => true);
  simular(Empresa, "updateOne", async () => ({ matchedCount: 1 }));
  let creado;
  simular(mongoose.connection, "transaction", async (fn) => fn(null));
  simular(Puesto, "create", async ([doc]) => { creado = doc; return [{ ...doc, _id: id(), populate: async () => {} }]; });

  const res = respuesta();
  await createPuesto({ user: admin, body: { ...datos, empresa: String(empresa) } }, res);
  assert.equal(res.code, 201, JSON.stringify(res.body));
  assert.equal(String(creado.empresa), String(empresa));

  const sinEmpresa = respuesta();
  await createPuesto({ user: admin, body: datos }, sinEmpresa);
  assert.equal(sinEmpresa.code, 400);
  assert.match(sinEmpresa.body.message, /Selecciona la empresa/);

  simular(Empresa, "exists", async () => false);
  const inexistente = respuesta();
  await createPuesto({ user: admin, body: { ...datos, empresa: String(id()) } }, inexistente);
  assert.equal(inexistente.code, 404);
});

test("RR. HH. crea en su empresa sin enviarla y no puede usar otra", async () => {
  simular(Empresa, "updateOne", async () => ({ matchedCount: 1 }));
  simular(mongoose.connection, "transaction", async (fn) => fn(null));
  let creado;
  simular(Puesto, "create", async ([doc]) => { creado = doc; return [{ ...doc, _id: id(), populate: async () => {} }]; });

  const res = respuesta();
  await createPuesto({ user: rrhh, body: datos }, res);
  assert.equal(res.code, 201, JSON.stringify(res.body));
  assert.equal(String(creado.empresa), String(empresaRRHH));

  const otra = respuesta();
  await createPuesto({ user: rrhh, body: { ...datos, empresa: String(id()) } }, otra);
  assert.equal(otra.code, 403);
});

test("ADMIN edita y elimina puestos de cualquier empresa, pero no cambia su empresa", async () => {
  const empresaPuesto = id();
  simular(Puesto, "findOne", () => consulta({ _id: id(), empresa: empresaPuesto }));
  let filtroUsado;
  simular(Puesto, "findOneAndUpdate", (filtro) => { filtroUsado = filtro; return consulta({ _id: filtro._id, titulo: "Nuevo" }); });

  const res = respuesta();
  await updatePuesto({ user: admin, params: { id: String(id()) }, body: { titulo: "Nuevo" } }, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.equal(filtroUsado.empresa, undefined, "el ADMIN no se limita a una empresa");

  const cambio = respuesta();
  await updatePuesto({ user: admin, params: { id: String(id()) }, body: { titulo: "X", empresa: String(id()) } }, cambio);
  assert.equal(cambio.code, 403);

  let pullDe;
  simular(mongoose.connection, "transaction", async (fn) => fn(null));
  simular(Puesto, "findOneAndDelete", async () => ({ _id: id(), empresa: empresaPuesto }));
  simular(Empresa, "updateOne", async (filtro) => { pullDe = filtro._id; return {}; });
  const borrar = respuesta();
  await deletePuesto({ user: admin, params: { id: String(id()) } }, borrar);
  assert.equal(borrar.code, 200, JSON.stringify(borrar.body));
  assert.equal(String(pullDe), String(empresaPuesto), "se quita de la empresa dueña del puesto");
});

test("RR. HH. no puede editar puestos de otra empresa (no los encuentra)", async () => {
  simular(Puesto, "findOne", (filtro) => consulta(String(filtro.empresa) === String(empresaRRHH) ? null : { _id: id() }));
  const res = respuesta();
  await updatePuesto({ user: rrhh, params: { id: String(id()) }, body: { titulo: "X" } }, res);
  assert.equal(res.code, 404);
});
