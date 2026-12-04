import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { permitir } from "../middlewares/permisos.middleware.js";
import { validateSchema } from "../middlewares/validate.middleware.js";
import { enviarRespuestasValidator } from "../validators/evaluacion.validator.js";
import {
  obtenerMiEvaluacionPrevia,
  revisionMiEvaluacionPrevia,
  iniciarMiEvaluacionPrevia,
  enviarMiEvaluacionPrevia,
} from "../controllers/miEvaluacionPrevia.controller.js";

// Evaluación previa al puesto, lado del postulante (BE-8).
// Se monta en /api/mi-formacion/evaluacion-previa (antes que el router de mi-formación).
const router = Router();

router.use(requireAuth, permitir("miFormacion", "ver"));

/**
 * @swagger
 * /api/mi-formacion/evaluacion-previa:
 *   get:
 *     summary: Estado de mi evaluación previa al puesto
 *     description: >
 *       estado puede ser SIN_PROCESO, NO_HABILITADA, PENDIENTE, EN_CURSO, COMPLETADA o CERRADA.
 *       Nunca incluye las respuestas correctas ni los resultados por competencia.
 *     tags: [Mi formación]
 *     security: [{ cookieAuth: [] }]
 *     responses:
 *       200: { description: "{ data: { estado, puesto, procesoSuspendido, evaluacion?, intento?, mensaje? } }" }
 */
router.get("/", obtenerMiEvaluacionPrevia);

/**
 * @swagger
 * /api/mi-formacion/evaluacion-previa/revision:
 *   get:
 *     summary: Ver las respuestas correctas e incorrectas de la evaluación previa
 *     description: Solo disponible cuando RR. HH. habilita la revisión.
 *     tags: [Mi formación]
 *     security: [{ cookieAuth: [] }]
 *     responses:
 *       200: { description: "{ data: { titulo, resultado, preguntas[] } }" }
 *       403: { description: "REVISION_NO_HABILITADA" }
 */
router.get("/revision", revisionMiEvaluacionPrevia);

/**
 * @swagger
 * /api/mi-formacion/evaluacion-previa/intento:
 *   post:
 *     summary: Empezar (o continuar) mi evaluación previa
 *     description: Hay un solo intento. Devuelve las preguntas sin las respuestas correctas.
 *     tags: [Mi formación]
 *     security: [{ cookieAuth: [] }]
 *     responses:
 *       201: { description: "{ data: { intento, evaluacion: { titulo, preguntas: [{ _id, pregunta, tipo, opciones }] } } }" }
 *       200: { description: "Ya había un intento en curso: se devuelve el mismo" }
 *       403: { description: "PROCESO_SUSPENDIDO" }
 *       409: { description: "EVALUACION_NO_HABILITADA, YA_RESPONDIDA o EVALUACION_SIN_PREGUNTAS" }
 */
router.post("/intento", iniciarMiEvaluacionPrevia);

/**
 * @swagger
 * /api/mi-formacion/evaluacion-previa/intento/{intentoId}:
 *   put:
 *     summary: Enviar las respuestas de mi evaluación previa
 *     description: >
 *       El servidor califica, calcula el nivel por competencia (DOMINA 80 % o más, PARCIAL 50 % a 79 %,
 *       BRECHA menos de 50 %) y guarda el resumen de la IA (o por reglas si la IA no responde).
 *       Hay que responder todas las preguntas.
 *     tags: [Mi formación]
 *     security: [{ cookieAuth: [] }]
 *     parameters: [{ in: path, name: intentoId, required: true, schema: { type: string } }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               respuestas:
 *                 type: array
 *                 items: { type: object, properties: { pregunta: { type: string }, respuesta: { type: string } } }
 *     responses:
 *       200: { description: "{ message, data: { intento, totalRespondidas } }" }
 *       400: { description: "FALTAN_RESPUESTAS, PREGUNTA_INVALIDA, RESPUESTA_INVALIDA o RESPUESTA_DUPLICADA" }
 *       409: { description: "YA_RESPONDIDA" }
 */
router.put(
  "/intento/:intentoId",
  validateSchema(enviarRespuestasValidator),
  enviarMiEvaluacionPrevia,
);

export default router;
