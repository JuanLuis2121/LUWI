// Catálogo de competencias de LUWI (BD-6).
// Lo usan `npm run seed:competencias` y `npm run seed:demo`.
// Cada competencia tiene su categoría: TECNICA o BLANDA.
import Competencia from "../../src/models/Competencia.js";

export const COMPETENCIAS = [
  // Técnicas
  { nombre: "Programación web", categoria: "TECNICA", descripcion: "Desarrollo de sitios y aplicaciones web (HTML, CSS, JavaScript y frameworks)." },
  { nombre: "Bases de datos", categoria: "TECNICA", descripcion: "Diseño, consulta y administración de bases de datos." },
  { nombre: "Excel y ofimática", categoria: "TECNICA", descripcion: "Uso de hojas de cálculo, procesadores de texto y presentaciones." },
  { nombre: "Contabilidad básica", categoria: "TECNICA", descripcion: "Registro de operaciones, balances y conceptos contables esenciales." },
  { nombre: "Ventas", categoria: "TECNICA", descripcion: "Técnicas de prospección, negociación y cierre de ventas." },
  { nombre: "Inglés", categoria: "TECNICA", descripcion: "Comunicación oral y escrita en inglés para el entorno laboral." },
  // Blandas
  { nombre: "Atención al cliente", categoria: "BLANDA", descripcion: "Trato, escucha y solución de necesidades de clientes." },
  { nombre: "Comunicación efectiva", categoria: "BLANDA", descripcion: "Expresar ideas con claridad y escuchar de forma activa." },
  { nombre: "Trabajo en equipo", categoria: "BLANDA", descripcion: "Colaborar con otros para lograr objetivos comunes." },
  { nombre: "Liderazgo", categoria: "BLANDA", descripcion: "Guiar, motivar y tomar decisiones con un grupo de personas." },
  { nombre: "Resolución de problemas", categoria: "BLANDA", descripcion: "Analizar situaciones y encontrar soluciones prácticas." },
  { nombre: "Gestión del tiempo", categoria: "BLANDA", descripcion: "Organizar tareas y prioridades para cumplir plazos." },
];

// Misma regla que el índice único: ignora mayúsculas y tildes
const COLLATION = { locale: "es", strength: 1 };

// Crea las que faltan y corrige la categoría de las que ya existían.
// Devuelve un Map nombre -> documento, para que los otros scripts las usen.
export async function cargarCatalogo({ log = console.log } = {}) {
  const porNombre = new Map();
  let creadas = 0;
  let actualizadas = 0;
  let sinCambios = 0;

  for (const comp of COMPETENCIAS) {
    let doc = await Competencia.findOne({ nombre: comp.nombre }).collation(COLLATION);

    if (!doc) {
      doc = await Competencia.create(comp);
      creadas++;
    } else if (doc.categoria !== comp.categoria || doc.estado !== "ACTIVA") {
      doc.categoria = comp.categoria;
      doc.estado = "ACTIVA";
      if (!doc.descripcion) doc.descripcion = comp.descripcion;
      await doc.save();
      actualizadas++;
    } else {
      sinCambios++;
    }

    porNombre.set(comp.nombre, doc);
  }

  log(`Competencias creadas: ${creadas} · actualizadas: ${actualizadas} · sin cambios: ${sinCambios}`);
  return porNombre;
}

// Busca una competencia por nombre ignorando mayúsculas y tildes
export const buscarCompetencia = (nombre) =>
  Competencia.findOne({ nombre: nombre.trim() }).collation(COLLATION);
