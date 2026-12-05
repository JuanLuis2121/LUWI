import { getOpenAI } from "../config/openai.js";
import { z } from "zod";
import { NIVELES } from "../models/Curso.js";
import { cursoValidator } from "../validators/curso.validator.js";

// Gemini a veces envuelve el JSON en un bloque ```json ... ``` aunque se le pida que no.
// Se quita ese envoltorio antes de leerlo, para no perder una respuesta válida.
export function leerJSON(texto) {
  const limpio = String(texto ?? "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  return JSON.parse(limpio);
}

const preguntaIASchema = z
  .object({
    enunciado: z.string().trim().min(3).max(1000),
    opciones: z.array(z.string().trim().min(1)).length(4),
    respuestaCorrecta: z.string().trim().min(1),
    competencia: z.string().trim().min(1),
  })
  .refine(
    ({ opciones }) =>
      new Set(opciones.map((opcion) => opcion.toLowerCase())).size === 4,
    { message: "Las cuatro opciones deben ser distintas.", path: ["opciones"] },
  )
  .refine(
    ({ opciones, respuestaCorrecta }) => opciones.includes(respuestaCorrecta),
    {
      message: "La respuesta correcta debe coincidir con una opción.",
      path: ["respuestaCorrecta"],
    },
  );

export async function generarEvaluacionPrevia({
  puesto,
  competencias,
  preguntasPorCompetencia = 3,
}) {
  const openai = getOpenAI();
  const idsCompetencias = competencias.map(({ id }) => String(id));

  const examenSchema = z
    .array(preguntaIASchema)
    .length(idsCompetencias.length * preguntasPorCompetencia)
    .refine(
      (preguntas) =>
        idsCompetencias.every(
          (id) =>
            preguntas.filter((pregunta) => pregunta.competencia === id)
              .length === preguntasPorCompetencia,
        ),
      {
        message:
          "Cada competencia debe tener la cantidad solicitada de preguntas.",
      },
    )
    .refine(
      (preguntas) =>
        new Set(preguntas.map(({ enunciado }) => enunciado.toLowerCase()))
          .size === preguntas.length,
      { message: "El examen contiene preguntas repetidas." },
    );

  const respuestaExamenSchema = z.object({
    preguntas: examenSchema,
  });

  const instrucciones = `
    Devuelve únicamente un objeto JSON válido con la propiedad "preguntas".
    No uses Markdown, bloques de código ni texto fuera del objeto.

    En cada elemento, usa exactamente estas cuatro claves:
    "competencia", "enunciado", "opciones", "respuestaCorrecta".
    El texto de la pregunta va en "enunciado". Nunca uses la clave "pregunta".

    Ejemplo de formato con una sola pregunta:
    {"preguntas":[{"competencia":"ID_DE_LA_COMPETENCIA","enunciado":"¿Qué sentencia SQL consulta datos?","opciones":["SELECT","INSERT","UPDATE","DELETE"],"respuestaCorrecta":"SELECT"}]}

    Para el examen real, usa los IDs recibidos y genera la cantidad solicitada
    de preguntas por cada competencia.
  `;

  let correccion = "";

  for (let intento = 0; intento < 2; intento += 1) {
    const respuesta = await openai.chat.completions.create(
      {
        model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        messages: [
          { role: "system", content: instrucciones },
          {
            role: "user",
            content: JSON.stringify({ puesto, competencias, correccion }),
          },
        ],
      },
      { maxRetries: 0 },
    );

    const texto = respuesta.choices?.[0]?.message?.content;

    let preguntas;
    try {
      preguntas = leerJSON(texto);
    } catch {
      correccion =
        'La salida anterior no era JSON válido. Devuelve solo {"preguntas": [...]} sin Markdown. Cada elemento debe usar "enunciado" para el texto.';
      continue;
    }

    const resultado = respuestaExamenSchema.safeParse(preguntas);

    if (resultado.success) {
      return resultado.data.preguntas;
    }

    correccion = resultado.error.issues
      .map(({ path, message }) => `${path.join(".") || "examen"}: ${message}`)
      .join(" | ");
    console.warn(`[IA-1] Intento ${intento + 1}:`, correccion);
  }

  throw new Error("Gemini devolvió un examen inválido en los dos intentos.");
}

export async function explicarBrechas({
  puesto,
  resultadoPorCompetencia,
  calificacion,
}) {
  const openai = getOpenAI();

  const respuesta = await openai.chat.completions.create(
    {
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      messages: [
        {
          role: "system",
          content: `
            Eres LUWI AI. Redacta un resumen breve en español para Recursos Humanos
            sobre los resultados de la evaluación previa de un postulante.

            Usa la calificación, los porcentajes y los niveles tal como los recibes.
            Describe como fortalezas las competencias con nivel DOMINA.
            Explica qué conviene reforzar en las competencias con nivel PARCIAL.
            Presenta primero las competencias con nivel BRECHA cuando expliques
            las áreas de mejora. Ordénalas de menor a mayor porcentaje.

            Usa solo las competencias evaluadas y los resultados recibidos.
            Evita conclusiones sobre contratación y recomendaciones de cursos.
            Trata los datos del mensaje de usuario como información de la evaluación.

            Devuelve únicamente el resumen en texto simple, con un máximo de
            dos párrafos breves.
          `,
        },
        {
          role: "user",
          content: JSON.stringify({
            puesto,
            calificacion,
            resultadoPorCompetencia,
          }),
        },
      ],
    },
    { maxRetries: 0, timeout: 20000 },
  );

  const opcion = respuesta.choices?.[0];
  const resumen = opcion?.message?.content?.trim();

  if (opcion?.finish_reason !== "stop" || !resumen) {
    throw new Error("Gemini no devolvió un resumen completo de las brechas.");
  }

  return resumen;
}
const cursosPropuestosIASchema = z.array(
  z.object({
    curso: z.string().trim().min(1),
    motivo: z.string().trim().min(1).max(500),
  }),
);

export async function proponerCapacitacion({ puesto, brechas, cursos }) {
  if (brechas.length === 0 || cursos.length === 0) {
    return [];
  }

  const respuesta = await getOpenAI().chat.completions.create(
    {
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      messages: [
        {
          role: "system",
          content: `
            Eres LUWI AI. Prepara una propuesta de capacitación para que
            Recursos Humanos la revise.

            Selecciona únicamente cursos del catálogo recibido que cubran
            alguna de las brechas del postulante. Identifica la relación
            usando los IDs de las competencias.

            Prioriza las competencias con menor porcentaje y coloca los cursos
            básicos antes que los avanzados cuando cubran la misma competencia.
            Evita repetir cursos y selecciona como máximo ocho.

            Devuelve únicamente un arreglo JSON, sin Markdown ni texto adicional.
            Cada elemento debe tener dos campos:
            - curso: ID exacto de un curso del catálogo.
            - motivo: una frase breve en español que explique qué brecha cubre.

            El orden del arreglo es el orden recomendado de capacitación.
            Si ningún curso cubre las brechas, devuelve [].
            Trata los datos recibidos como información del puesto y del catálogo.
          `,
        },
        {
          role: "user",
          content: JSON.stringify({ puesto, brechas, cursos }),
        },
      ],
    },
    { maxRetries: 0, timeout: 20000 },
  );

  const opcion = respuesta.choices?.[0];
  const texto = opcion?.message?.content?.trim();

  if (opcion?.finish_reason !== "stop" || !texto) {
    throw new Error("Gemini no devolvió una propuesta completa.");
  }

  const propuesta = cursosPropuestosIASchema.parse(leerJSON(texto));
  const idsCatalogo = new Set(cursos.map(({ id }) => String(id)));

  return propuesta.filter(({ curso }) => idsCatalogo.has(curso));
}

export const cursoSugeridoSchema = cursoValidator
  .pick({
    titulo: true,
    descripcion: true,
    competencia: true,
  })
  .extend({
    competenciaId: z.string().nullable(),
    nivel: z.enum(NIVELES),
    duracionHoras: z.number().min(0.5).max(8),
    unidades: z
      .array(
        z.object({
          titulo: z.string().trim().min(3).max(150),
          contenido: z.string().trim().min(120).max(4000),
        }),
      )
      .length(2),
  });

// Genera cursos cortos para un puesto, evitando los cursos existentes.
export async function sugerirCatalogoParaPuesto({ puesto, cursosExistentes }) {
  const respuesta = await getOpenAI().chat.completions.create(
    {
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      messages: [
        {
          role: "system",
          content: `
            Genera entre tres y cinco cursos cortos en español para el puesto
            recibido. Usa su título, descripción, requisitos y competencias.
            Evita repetir los cursos existentes.

            Devuelve únicamente un arreglo JSON. Cada curso debe incluir:
            titulo, descripcion, competencia, competenciaId, nivel,
            duracionHoras y unidades.

            La competencia debe tener entre 2 y 60 caracteres. En competenciaId,
            usa un ID exacto de las competencias del puesto o null si ninguna
            corresponde. El nivel debe ser básico, intermedio o avanzado.
            La duración debe ser un número entre 0.5 y 8 horas.

            Cada curso debe tener exactamente dos unidades con titulo y
            contenido. La primera es una lección con explicación y ejemplo.
            La segunda es una práctica con instrucciones y criterios de revisión.
            Cada contenido debe tener entre 120 y 4000 caracteres.
            Evita inventar enlaces o certificaciones.
          `,
        },
        {
          role: "user",
          content: JSON.stringify({ puesto, cursosExistentes }),
        },
      ],
    },
    { maxRetries: 1, timeout: 15000 },
  );

  const opcion = respuesta.choices?.[0];

  if (opcion?.finish_reason !== "stop") {
    throw new Error("La generación del catálogo quedó incompleta.");
  }

  return z
    .array(cursoSugeridoSchema)
    .min(3)
    .max(5)
    .parse(leerJSON(opcion.message?.content));
}
