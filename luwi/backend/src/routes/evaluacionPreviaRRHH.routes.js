import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { permitir } from "../middlewares/permisos.middleware.js";
import {
  verEvaluacionPrevia,
  generarEvaluacionPrevia,
  agregarPreguntaPrevia,
  editarPreguntaPrevia,
  eliminarPreguntaPrevia,
  habilitarEvaluacionPrevia,
  cerrarEvaluacionPrevia,
  revisionEvaluacionPrevia,
} from "../controllers/evaluacionPreviaRRHH.controller.js";

// BE-7 · Evaluación previa, lado de RR. HH.
// Se monta en /api/procesos-formacion (junto a los otros routers de procesos).
const router = Router();

router.use(requireAuth);

const puedeVer = permitir("procesos", "ver");
const puedeGestionar = permitir("procesos", "gestionar");

/**
 * @swagger
 * /api/procesos-formacion/{procesoId}/evaluacion-previa:
 *   get:
 *     summary: Ver la evaluación previa del proceso (con respuestas correctas) y su resultado
 *     description: >
 *       estado es SIN_EVALUACION, BORRADOR, HABILITADA o CERRADA.
 *       Si el postulante ya la envió, incluye resultado (por competencia, brechas y resumen).
 *     tags: [Evaluación previa]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: "{ data: { estado, puesto, evaluacion, intento, resultado } }" }
 *   post:
 *     summary: Generar la evaluación previa (IA o, si falla, banco de preguntas)
 *     description: Queda en BORRADOR para que RR. HH. la revise. Envía { regenerar true } para rehacer un borrador.
 *     tags: [Evaluación previa]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: { type: object, properties: { regenerar: { type: boolean } } }
 *     responses:
 *       201: { description: Evaluación generada (origen IA o REGLAS) }
 *       409: { description: "YA_EXISTE_BORRADOR, YA_HABILITADA, YA_RESPONDIDA, PUESTO_SIN_COMPETENCIAS o PROCESO_NO_ACTIVO" }
 *       422: { description: "SIN_PREGUNTAS: ni la IA ni el banco tienen preguntas" }
 */
router.get("/:procesoId/evaluacion-previa", puedeVer, verEvaluacionPrevia);
router.post("/:procesoId/evaluacion-previa", puedeGestionar, generarEvaluacionPrevia);

/**
 * @swagger
 * /api/procesos-formacion/{procesoId}/evaluacion-previa/preguntas:
 *   post:
 *     summary: Agregar una pregunta (solo en BORRADOR)
 *     tags: [Evaluación previa]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pregunta, opciones, respuestaCorrecta, competencia]
 *             properties:
 *               pregunta: { type: string }
 *               opciones: { type: array, items: { type: string } }
 *               respuestaCorrecta: { type: string }
 *               competencia: { type: string, description: Una de las competencias del puesto }
 *     responses:
 *       201: { description: Pregunta agregada }
 */
router.post("/:procesoId/evaluacion-previa/preguntas", puedeGestionar, agregarPreguntaPrevia);

/**
 * @swagger
 * /api/procesos-formacion/{procesoId}/evaluacion-previa/preguntas/{preguntaId}:
 *   put:
 *     summary: Editar una pregunta (solo en BORRADOR; se envía solo lo que cambia)
 *     tags: [Evaluación previa]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *       - { in: path, name: preguntaId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Pregunta actualizada }
 *   delete:
 *     summary: Eliminar una pregunta (solo en BORRADOR)
 *     tags: [Evaluación previa]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *       - { in: path, name: preguntaId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Pregunta eliminada }
 */
router.put("/:procesoId/evaluacion-previa/preguntas/:preguntaId", puedeGestionar, editarPreguntaPrevia);
router.delete("/:procesoId/evaluacion-previa/preguntas/:preguntaId", puedeGestionar, eliminarPreguntaPrevia);

/**
 * @swagger
 * /api/procesos-formacion/{procesoId}/evaluacion-previa/habilitar:
 *   patch:
 *     summary: Habilitar la evaluación para el postulante (BORRADOR -> HABILITADA)
 *     tags: [Evaluación previa]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Habilitada; avisos indica competencias sin preguntas }
 * /api/procesos-formacion/{procesoId}/evaluacion-previa/cerrar:
 *   patch:
 *     summary: Cerrar una evaluación habilitada (o descartar un borrador)
 *     tags: [Evaluación previa]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Cerrada o descartada }
 *       409: { description: "INTENTO_EN_CURSO: el postulante la está respondiendo" }
 */
router.patch("/:procesoId/evaluacion-previa/habilitar", puedeGestionar, habilitarEvaluacionPrevia);
router.patch("/:procesoId/evaluacion-previa/cerrar", puedeGestionar, cerrarEvaluacionPrevia);

/**
 * @swagger
 * /api/procesos-formacion/{procesoId}/evaluacion-previa/revision:
 *   patch:
 *     summary: Permitir o retirar que el postulante vea sus respuestas correctas e incorrectas
 *     tags: [Evaluación previa]
 *     security: [{ cookieAuth: [] }]
 *     parameters: [{ in: path, name: procesoId, required: true, schema: { type: string } }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, required: [habilitada], properties: { habilitada: { type: boolean } } }
 *     responses:
 *       200: { description: "{ message, data: { revisionHabilitada } }" }
 *       409: { description: "El postulante todavía no envió la evaluación" }
 */
router.patch("/:procesoId/evaluacion-previa/revision", puedeGestionar, revisionEvaluacionPrevia);

export default router;
