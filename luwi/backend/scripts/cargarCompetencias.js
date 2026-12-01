// Carga el catálogo de competencias (BD-6).
//   npm run seed:competencias
// Crea las que faltan y corrige la categoría (TECNICA o BLANDA) de las que ya
// existen. Se puede correr varias veces sin duplicar nada.
import dotenv from "dotenv";
import mongoose from "mongoose";
import conectarDB from "../src/config/db.js";
import { cargarCatalogo } from "./datos/catalogoCompetencias.js";

dotenv.config();

const cargar = async () => {
  try {
    await conectarDB();
    await cargarCatalogo();
  } catch (error) {
    console.error("Error al cargar competencias:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

cargar();
