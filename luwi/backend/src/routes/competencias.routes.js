import { Router } from "express";
import {
  getCompetencias,
  crearCompetencia,
  editarCompetencia,
  desactivarCompetencia,
  reactivarCompetencia,
} from "../controllers/competencias.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { permitir } from "../middlewares/permisos.middleware.js";
import { validateSchema } from "../middlewares/validate.middleware.js";
import {
  crearCompetenciaValidator,
  editarCompetenciaValidator,
} from "../validators/competencia.validator.js";

const router = Router();

router.use(requireAuth);

/**
 * @swagger
 * /api/competencias:
 *   get:
 *     summary: Catálogo de competencias
 *     description: >
 *       Devuelve las competencias activas, ordenadas por categoría y nombre.
 *       El ADMIN puede pedir también las desactivadas con incluirInactivas=true.
 *     tags: [Competencias]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: query, name: categoria, schema: { type: string, enum: [TECNICA, BLANDA, OTRA] } }
 *       - { in: query, name: incluirInactivas, schema: { type: boolean } }
 *     responses:
 *       200: { description: "Lista de competencias" }
 *   post:
 *     summary: Crear una competencia (solo ADMIN)
 *     tags: [Competencias]
 *     security: [{ cookieAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre]
 *             properties:
 *               nombre: { type: string }
 *               descripcion: { type: string }
 *               categoria: { type: string, enum: [TECNICA, BLANDA, OTRA] }
 *     responses:
 *       201: { description: "Competencia creada" }
 *       409: { description: "Ya existe una competencia con ese nombre" }
 */
router.get("/", getCompetencias);
router.post(
  "/",
  permitir("competencias", "gestionar"),
  validateSchema(crearCompetenciaValidator),
  crearCompetencia,
);

/**
 * @swagger
 * /api/competencias/{id}:
 *   put:
 *     summary: Editar una competencia (solo ADMIN)
 *     tags: [Competencias]
 *     security: [{ cookieAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses:
 *       200: { description: "Competencia actualizada" }
 * /api/competencias/{id}/desactivar:
 *   patch:
 *     summary: Desactivar una competencia (solo ADMIN)
 *     description: Los puestos y cursos que ya la tienen la conservan.
 *     tags: [Competencias]
 *     security: [{ cookieAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses:
 *       200: { description: "Competencia desactivada" }
 * /api/competencias/{id}/reactivar:
 *   patch:
 *     summary: Reactivar una competencia (solo ADMIN)
 *     tags: [Competencias]
 *     security: [{ cookieAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses:
 *       200: { description: "Competencia reactivada" }
 */
router.put(
  "/:id",
  permitir("competencias", "gestionar"),
  validateSchema(editarCompetenciaValidator),
  editarCompetencia,
);
router.patch("/:id/desactivar", permitir("competencias", "gestionar"), desactivarCompetencia);
router.patch("/:id/reactivar", permitir("competencias", "gestionar"), reactivarCompetencia);

export default router;
