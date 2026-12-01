// BD-5 · Pasa el campo de texto antiguo `competencia` de cada curso a la
// lista `competencias[]` (referencias al catálogo).
//
//   npm run migrar:competencias-cursos                 -> solo muestra lo que haría
//   npm run migrar:competencias-cursos -- --aplicar    -> guarda los cambios
//   ... -- --aplicar --crear-faltantes                 -> además crea en el catálogo
//                                                         (categoría OTRA) las que no existan
//
// No borra el texto `competencia`: otros archivos todavía lo leen.
// Al final lista los cursos que quedaron sin competencias para revisarlos a mano.
import dotenv from "dotenv";
import mongoose from "mongoose";
import conectarDB from "../src/config/db.js";
import Curso from "../src/models/Curso.js";
import Competencia from "../src/models/Competencia.js";
import { buscarCompetencia } from "./datos/catalogoCompetencias.js";

dotenv.config();

const APLICAR = process.argv.includes("--aplicar");
const CREAR_FALTANTES = process.argv.includes("--crear-faltantes");

// "React, SQL / Trabajo en equipo" -> ["React", "SQL", "Trabajo en equipo"]
// Si el texto completo ya es una competencia del catálogo ("Excel y ofimática"),
// no se separa.
const separar = async (texto) => {
  const limpio = String(texto || "").trim();
  if (!limpio) return [];
  if (await buscarCompetencia(limpio)) return [limpio];
  return limpio
    .split(/[,;/|]/)
    .map((t) => t.trim())
    .filter(Boolean);
};

const migrar = async () => {
  try {
    await conectarDB();
    console.log(APLICAR ? "Modo: APLICAR cambios\n" : "Modo: SIMULACIÓN (usa --aplicar para guardar)\n");

    const cursos = await Curso.find().select("titulo competencia competencias estado");
    const noEncontradas = new Map(); // nombre -> cursos
    let actualizados = 0;

    for (const curso of cursos) {
      const actuales = new Set((curso.competencias || []).map(String));
      const nuevas = [];

      for (const nombre of await separar(curso.competencia)) {
        let comp = await buscarCompetencia(nombre);

        if (!comp && CREAR_FALTANTES && APLICAR) {
          comp = await Competencia.create({ nombre, categoria: "OTRA" });
          console.log(`  + Competencia creada en el catálogo: "${nombre}" (revisa su categoría)`);
        }
        if (!comp) {
          if (!noEncontradas.has(nombre)) noEncontradas.set(nombre, []);
          noEncontradas.get(nombre).push(curso.titulo);
          continue;
        }
        if (!actuales.has(String(comp._id))) {
          actuales.add(String(comp._id));
          nuevas.push(comp);
        }
      }

      if (nuevas.length > 0) {
        console.log(`- ${curso.titulo}: + ${nuevas.map((c) => c.nombre).join(", ")}`);
        if (APLICAR) {
          await Curso.updateOne(
            { _id: curso._id },
            { $addToSet: { competencias: { $each: nuevas.map((c) => c._id) } } }
          );
        }
        actualizados++;
      }
    }

    console.log(`\nCursos revisados: ${cursos.length}`);
    console.log(`Cursos ${APLICAR ? "actualizados" : "por actualizar"}: ${actualizados}`);

    if (noEncontradas.size > 0) {
      console.log("\nCompetencias que no están en el catálogo (agrégalas o corrige el texto):");
      for (const [nombre, titulos] of noEncontradas) {
        console.log(`  "${nombre}" -> ${titulos.join(" | ")}`);
      }
    }

    // Revisión manual: cursos que siguen sin competencias
    const sinCompetencias = await Curso.find({
      $or: [{ competencias: { $exists: false } }, { competencias: { $size: 0 } }],
    }).select("titulo estado");
    if (sinCompetencias.length > 0) {
      console.log("\nCursos que siguen SIN competencias (revisar a mano):");
      for (const c of sinCompetencias) console.log(`  - ${c.titulo} [${c.estado}]`);
    } else {
      console.log("\nTodos los cursos tienen al menos una competencia.");
    }
  } catch (error) {
    console.error("Error en la migración:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

migrar();
