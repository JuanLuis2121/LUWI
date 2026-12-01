import { Router } from "express";
import {
  getCandidatos,
  getCandidato,
  createCandidato,
  updateCandidato,
  deleteCandidato,
  reenviarInvitacion,
} from "../controllers/candidato.Controller.js";

import { requireAuth } from "../middlewares/auth.middleware.js";
import { permitir } from "../middlewares/permisos.middleware.js";

// Postulantes. ADMIN, ADMIN-EMPRESA y RR. HH. pueden gestionarlos;
// el controlador limita los datos a la empresa del usuario (el ADMIN ve todos).
const router = Router();

router.use(requireAuth);

/**
 * @swagger
 * /api/candidatos:
 *   get:
 *     summary: Listar postulantes de la empresa
 *     tags: [Candidatos]
 *     security: [{ cookieAuth: [] }]
 *     responses:
 *       200: { description: "Lista de postulantes" }
 *   post:
 *     summary: Registrar un postulante y, si se indica el puesto, enrolarlo en un solo paso
 *     description: >
 *       Crea la cuenta pendiente, el perfil, la invitación y, si viene puestoId, el proceso de formación.
 *       Si el correo no se puede enviar, la respuesta trae enlaceActivacion para copiarlo.
 *       El ADMIN general debe enviar puestoId (la empresa se toma del puesto).
 *     tags: [Candidatos]
 *     security: [{ cookieAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre, correo]
 *             properties:
 *               nombre: { type: string }
 *               correo: { type: string }
 *               telefono: { type: string }
 *               habilidades: { type: array, items: { type: string } }
 *               puestosAplicados: { type: array, items: { type: string } }
 *               puestoId: { type: string, description: "Puesto del proceso de formación" }
 *     responses:
 *       201: { description: "{ message, candidato, proceso, correoEnviado, enlaceActivacion? }" }
 *       409: { description: "El correo ya está registrado" }
 */
router.get("/", permitir("candidatos", "ver"), getCandidatos);
router.post("/", permitir("candidatos", "gestionar"), createCandidato);

/**
 * @swagger
 * /api/candidatos/{id}/reenviar-invitacion:
 *   post:
 *     summary: Generar un enlace de activación nuevo
 *     description: >
 *       Invalida el enlace anterior, crea uno nuevo, intenta enviarlo por correo y lo devuelve
 *       para copiarlo. Responde 409 si el postulante ya activó su cuenta.
 *     tags: [Candidatos]
 *     security: [{ cookieAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses:
 *       200: { description: "{ message, data: { enlaceActivacion, expiraEn, correoEnviado } }" }
 *       409: { description: "CUENTA_YA_ACTIVA o CUENTA_DESACTIVADA" }
 */
router.post(
  "/:id/reenviar-invitacion",
  permitir("candidatos", "gestionar"),
  reenviarInvitacion,
);

router.get("/:id", permitir("candidatos", "ver"), getCandidato);
router.put("/:id", permitir("candidatos", "gestionar"), updateCandidato);
router.delete("/:id", permitir("candidatos", "gestionar"), deleteCandidato);

export default router;
