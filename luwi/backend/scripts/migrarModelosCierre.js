// Completa los campos nuevos (BD-1, BD-2 y BD-4) en los documentos que ya
// existían, para que las consultas por tipo/origen los encuentren:
//   - Evaluacion:        tipo = CURSO y origen = MANUAL
//   - IntentoEvaluacion: tipo = CURSO
//   - AsignacionRuta:    origen = PLANTILLA
// Además crea los índices nuevos (una evaluación previa vigente por proceso,
// una propuesta pendiente por proceso, banco de preguntas).
//
//   npm run migrar:cierre
//
// Solo toca documentos que no tienen el campo; se puede correr varias veces.
import dotenv from "dotenv";
import mongoose from "mongoose";
import conectarDB from "../src/config/db.js";
import Evaluacion from "../src/models/Evaluacion.js";
import IntentoEvaluacion from "../src/models/IntentoEvaluacion.js";
import AsignacionRuta from "../src/models/AsignacionRuta.js";
import PropuestaCapacitacion from "../src/models/PropuestaCapacitacion.js";
import BancoPregunta from "../src/models/BancoPregunta.js";

dotenv.config();

const migrar = async () => {
  try {
    await conectarDB();

    const ev = await Evaluacion.updateMany(
      { tipo: { $exists: false } },
      { $set: { tipo: "CURSO" } }
    );
    const evOrigen = await Evaluacion.updateMany(
      { origen: { $exists: false } },
      { $set: { origen: "MANUAL" } }
    );
    const intentos = await IntentoEvaluacion.updateMany(
      { tipo: { $exists: false } },
      { $set: { tipo: "CURSO" } }
    );
    const asignaciones = await AsignacionRuta.updateMany(
      { origen: { $exists: false } },
      { $set: { origen: "PLANTILLA" } }
    );

    console.log(`Evaluaciones con tipo CURSO:     ${ev.modifiedCount}`);
    console.log(`Evaluaciones con origen MANUAL:  ${evOrigen.modifiedCount}`);
    console.log(`Intentos con tipo CURSO:         ${intentos.modifiedCount}`);
    console.log(`Asignaciones con origen PLANTILLA: ${asignaciones.modifiedCount}`);

    // createIndexes solo agrega los que faltan; no borra los existentes
    for (const Modelo of [Evaluacion, IntentoEvaluacion, AsignacionRuta, PropuestaCapacitacion, BancoPregunta]) {
      await Modelo.createIndexes();
    }
    console.log("Índices creados/verificados.");
  } catch (error) {
    console.error("Error en la migración:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

migrar();
