import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { permitir } from "../middlewares/permisos.middleware.js";
import { validateSchema } from "../middlewares/validate.middleware.js";
import { editarPropuestaValidator } from "../validators/propuesta.validator.js";
import {
  verPropuesta,
  generarPropuesta,
  editarPropuesta,
  aprobarPropuesta,
  descartarPropuesta,
} from "../controllers/propuesta.controller.js";

// BE-9 · Propuesta de capacitación.
// Se monta en /api/procesos-formacion (junto a los otros routers de procesos).
const router = Router();

router.use(requireAuth);

const puedeVer = permitir("procesos", "ver");
const puedeGestionar = permitir("procesos", "gestionar");

/**
 * @swagger
 * /api/procesos-formacion/{procesoId}/propuesta:
 *   get:
 *     summary: Ver la propuesta de capacitación más reciente y las brechas del postulante
 *     tags: [Propuesta de capacitación]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: "{ data: { propuesta | null, brechas, evaluacionEnviada } }" }
 *   post:
 *     summary: Generar la propuesta (IA o, si falla, reglas) a partir de las brechas
 *     description: Envía { regenerar true } para rehacer una propuesta pendiente.
 *     tags: [Propuesta de capacitación]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     responses:
 *       201: { description: Propuesta generada (estado PROPUESTA, origen IA o REGLAS) }
 *       409: { description: "SIN_RESULTADO_PREVIO, SIN_BRECHAS, YA_EXISTE_PROPUESTA o YA_APROBADA" }
 *       422: { description: "SIN_CURSOS_PARA_BRECHAS" }
 *   put:
 *     summary: Editar la propuesta (lista final de cursos en orden; se puede quitar, agregar o reordenar)
 *     tags: [Propuesta de capacitación]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               cursos:
 *                 type: array
 *                 items: { type: object, properties: { curso: { type: string }, motivo: { type: string } } }
 *     responses:
 *       200: { description: Propuesta actualizada }
 */
router.get("/:procesoId/propuesta", puedeVer, verPropuesta);
router.post("/:procesoId/propuesta", puedeGestionar, generarPropuesta);
router.put(
  "/:procesoId/propuesta",
  puedeGestionar,
  validateSchema(editarPropuestaValidator),
  editarPropuesta,
);

/**
 * @swagger
 * /api/procesos-formacion/{procesoId}/propuesta/aprobar:
 *   patch:
 *     summary: Aprobar la propuesta y crear la asignación personalizada del postulante
 *     description: Por defecto habilita el primer curso. Envía { habilitarPrimero false } para dejarlos bloqueados.
 *     tags: [Propuesta de capacitación]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Aprobada; data.asignacion es la nueva ruta del postulante }
 *       409: { description: "ASIGNACION_CON_AVANCE, CURSOS_NO_DISPONIBLES, YA_APROBADA" }
 * /api/procesos-formacion/{procesoId}/propuesta/descartar:
 *   patch:
 *     summary: Descartar la propuesta pendiente
 *     tags: [Propuesta de capacitación]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: procesoId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Descartada }
 */
router.patch("/:procesoId/propuesta/aprobar", puedeGestionar, aprobarPropuesta);
router.patch("/:procesoId/propuesta/descartar", puedeGestionar, descartarPropuesta);

export default router;
