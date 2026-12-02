// Pruebas de los ajustes de la limpieza visual (backend).
//   node --test test/pruebas-limpieza.test.mjs
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

const { leerJSON } = await import("../src/services/ia.service.js");
const { empresaSchema } = await import("../src/validators/empresa.validator.js");
const { default: Empresa } = await import("../src/models/Empresa.js");
const { default: ProcesoFormacion } = await import("../src/models/ProcesoFormacion.js");
const { default: User } = await import("../src/models/user.model.js");
const { default: AsignacionRuta } = await import("../src/models/AsignacionRuta.js");
const { obtenerProgresoProceso } = await import("../src/controllers/progresoProceso.controller.js");

const originales = [];
const simular = (o, m, f) => { originales.push([o, m, o[m]]); o[m] = f; };
afterEach(() => { while (originales.length) { const [o, m, f] = originales.pop(); o[m] = f; } });

test("la IA se lee aunque Gemini envuelva el JSON en un bloque ```json", () => {
  assert.deepEqual(leerJSON('```json\n[{"a":1}]\n```'), [{ a: 1 }]);
  assert.deepEqual(leerJSON("```\n{\"a\":1}\n```"), { a: 1 });
  assert.deepEqual(leerJSON('  [{"a":1}]  '), [{ a: 1 }]);
  assert.throws(() => leerJSON("no es json"));
});

test("la empresa ya no exige contraseña (ni al crear ni al editar)", async () => {
  const datos = { nombre: "Grupo Andino", sector: "Tecnología", correo: "rrhh@andino.com" };
  assert.equal(empresaSchema.safeParse(datos).success, true);
  assert.equal(empresaSchema.safeParse({ ...datos, password: "corta" }).success, false, "si se envía, se sigue validando");
  await new Empresa(datos).validate();
});

test("la ficha recibe el estado de la cuenta del postulante", async () => {
  const empresa = new mongoose.Types.ObjectId();
  const proceso = {
    _id: new mongoose.Types.ObjectId(), estado: "ACTIVO", fechaInicio: new Date(), empresa: { _id: empresa, nombre: "Andino" },
    puesto: { _id: new mongoose.Types.ObjectId(), titulo: "Dev" },
    candidato: { _id: new mongoose.Types.ObjectId(), nombre: "Diego", correo: "d@x.com", usuario: { estadoCuenta: "ACTIVA" } },
  };
  let poblado;
  const q = { populate(arg) { if (arg?.path === "candidato") poblado = arg; return q; }, lean: async () => proceso };
  simular(ProcesoFormacion, "findById", () => q);
  simular(User, "findById", () => ({ select: () => ({ lean: async () => ({ role: "ADMIN", estadoCuenta: "ACTIVA" }) }) }));
  simular(AsignacionRuta, "findOne", () => ({ lean: async () => null }));
  const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await obtenerProgresoProceso({ params: { procesoId: String(proceso._id) }, user: { role: "ADMIN", _id: new mongoose.Types.ObjectId() } }, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.equal(poblado.populate.path, "usuario");
  assert.equal(res.body.data.proceso.postulante.estadoCuenta, "ACTIVA");
});
