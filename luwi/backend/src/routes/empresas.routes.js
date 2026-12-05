import { Router } from "express";
import {
  getEmpresas,
  getEmpresa,
  createEmpresa,
  updateEmpresa,
  deleteEmpresa,
} from "../controllers/empresa.Controller.js";
import { validateSchema } from "../middlewares/validate.middleware.js";
import { empresaSchema } from "../validators/empresa.validator.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { invitarUsuarioValidator } from "../validators/email.validator.js";
import { invitarRRHHEnEmpresa } from "../controllers/email.controller.js";
import { getUsuariosEmpresa, reenviarInvitacionUsuario } from "../controllers/usuariosEmpresa.controller.js";
import { permitir } from "../middlewares/permisos.middleware.js";

const router = Router();
/**
 * @swaggergit
 * tags:
 *   name: Empresas
 *   description: Gestión de empresas registradas en LUWI
 */
router.use(requireAuth); // Todas las rutas requieren autenticación
/**
 * @swagger
 * /api/empresas:
 *   get:
 *     summary: Obtener todas las empresas
 *     description: Retorna todas las empresas registradas, incluyendo sus puestos asociados. No devuelve contraseñas.
 *     tags: [Empresas]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Lista de empresas obtenida correctamente
 *       401:
 *         description: No autorizado
 *       500:
 *         description: Error al consultar las empresas
 */
router.get("/", permitir("empresas", "ver"), getEmpresas);
/**
 * @swagger
 * /api/empresas/{id}:
 *   get:
 *     summary: Obtener una empresa por ID
 *     description: Busca una empresa por su identificador e incluye sus puestos asociados.
 *     tags: [Empresas]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Identificador de MongoDB de la empresa
 *     responses:
 *       200:
 *         description: Empresa encontrada correctamente
 *       400:
 *         description: ID de empresa inválido
 *       401:
 *         description: No autorizado
 *       404:
 *         description: Empresa no encontrada
 *       500:
 *         description: Error al consultar la empresa
 */
router.get("/:id", permitir("empresas", "ver"), getEmpresa);
/**
 * @swagger
 * /api/empresas:
 *   post:
 *     summary: Registrar una empresa
 *     description: Crea una empresa y cifra su contraseña antes de almacenarla.
 *     tags: [Empresas]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - nombre
 *               - correo
 *               - password
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Tecnología LUWI
 *               sector:
 *                 type: string
 *                 example: Tecnología
 *               correo:
 *                 type: string
 *                 format: email
 *                 example: contacto@luwi.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: Empresa123*
 *     responses:
 *       201:
 *         description: Empresa creada correctamente
 *       400:
 *         description: Datos obligatorios faltantes o inválidos
 *       401:
 *         description: No autorizado
 *       409:
 *         description: Ya existe una empresa con ese correo
 *       500:
 *         description: Error al crear la empresa
 */
router.post("/", permitir("empresas", "gestionar"), validateSchema(empresaSchema), createEmpresa);
/**
 * @swagger
 * /api/empresas/{id}:
 *   put:
 *     summary: Actualizar una empresa
 *     description: Actualiza los datos de una empresa. Si se envía una contraseña, se cifra antes de guardarla.
 *     tags: [Empresas]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Identificador de MongoDB de la empresa
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Tecnología LUWI
 *               sector:
 *                 type: string
 *                 example: Desarrollo de software
 *               correo:
 *                 type: string
 *                 format: email
 *                 example: nuevo@luwi.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: NuevaClave123*
 *     responses:
 *       200:
 *         description: Empresa actualizada correctamente
 *       400:
 *         description: ID inválido o datos incorrectos
 *       401:
 *         description: No autorizado
 *       404:
 *         description: Empresa no encontrada
 *       409:
 *         description: El correo ya está registrado
 *       500:
 *         description: Error al actualizar la empresa
 */
router.put("/:id", permitir("empresas", "gestionar"), validateSchema(empresaSchema), updateEmpresa);
/**
 * @swagger
 * /api/empresas/{id}:
 *   delete:
 *     summary: Eliminar una empresa
 *     description: Elimina una empresa siempre que no tenga puestos asociados.
 *     tags: [Empresas]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Identificador de MongoDB de la empresa
 *     responses:
 *       200:
 *         description: Empresa eliminada correctamente
 *       400:
 *         description: ID de empresa inválido
 *       401:
 *         description: No autorizado
 *       404:
 *         description: Empresa no encontrada
 *       409:
 *         description: No se puede eliminar porque tiene puestos asociados
 *       500:
 *         description: Error al eliminar la empresa
 */
router.delete("/:id", permitir("empresas", "gestionar"), deleteEmpresa);

// Las invitaciones de ADMIN-EMPRESA se quitaron (BD-9): solo quedan tres accesos
// (ADMIN, RRHH y POSTULANTE). El ADMIN invita a RR. HH. con POST /:id/invitaciones/rrhh.

/**
 * @swagger
 * /api/empresas/{id}/usuarios:
 *   get:
 *     summary: Usuarios de RR. HH. de una empresa (solo ADMIN)
 *     description: >
 *       Solo el ADMIN (equipo LUWI) ve los usuarios de cada empresa.
 *       Incluye si ya activaron su cuenta y cuándo vence su invitación.
 *     tags: [Empresas]
 *     security: [{ cookieAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses:
 *       200: { description: "{ data: { empresa, usuarios: [{ id, nombre, email, role, estadoCuenta, invitacionVence, invitacionVencida }] } }" }
 *       403: { description: "La empresa no es la del usuario" }
 */
router.get("/:id/usuarios", permitir("usuarios", "ver"), getUsuariosEmpresa);

/**
 * @swagger
 * /api/empresas/{id}/invitaciones/rrhh:
 *   post:
 *     summary: Invitar a un usuario de RR. HH. a una empresa
 *     description: >
 *       Crea la cuenta pendiente y envía el enlace de activación. Si el correo falla,
 *       la respuesta trae enlaceActivacion para copiarlo.
 *     tags: [Empresas]
 *     security: [{ cookieAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [correo]
 *             properties:
 *               correo: { type: string }
 *     responses:
 *       201: { description: "{ message, correoEnviado, enlaceActivacion? }" }
 *       409: { description: "El correo ya está registrado" }
 */
router.post(
  "/:id/invitaciones/rrhh",
  permitir("usuarios", "invitar"),
  validateSchema(invitarUsuarioValidator),
  invitarRRHHEnEmpresa,
);

/**
 * @swagger
 * /api/empresas/{id}/usuarios/{usuarioId}/reenviar-invitacion:
 *   post:
 *     summary: Generar un enlace de activación nuevo para un usuario de RR. HH.
 *     description: >
 *       Invalida el enlace anterior, intenta enviar el nuevo por correo y lo devuelve
 *       para copiarlo. Solo para cuentas pendientes de activar.
 *     tags: [Empresas]
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: path, name: usuarioId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: "{ message, data: { enlaceActivacion, expiraEn, correoEnviado } }" }
 *       404: { description: "Usuario no encontrado en la empresa" }
 *       409: { description: "La cuenta ya está activa o desactivada" }
 */
router.post(
  "/:id/usuarios/:usuarioId/reenviar-invitacion",
  permitir("usuarios", "invitar"),
  reenviarInvitacionUsuario,
);

export default router;
