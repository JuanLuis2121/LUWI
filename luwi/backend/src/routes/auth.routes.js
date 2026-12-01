import { Router } from "express";

import {
  login,
  logout,
  getSession,
  activarCuenta,
  misPermisos,
} from "../controllers/auth.controller.js";

import { requireAuth } from "../middlewares/auth.middleware.js";
import { validateSchema } from "../middlewares/validate.middleware.js";

import {
  loginValidator,
  activarCuentaValidator,
} from "../validators/auth.validator.js";

const router = Router();

// No existe /register: nadie se registra solo. Los postulantes los enrola
// RR. HH. y activan su cuenta con el enlace de invitación (/activar-cuenta).

// INICIAR SESIÓN
router.post("/login", validateSchema(loginValidator), login);

// ACTIVAR CUENTA: El enlace de invitación trae el token de activación.
router.post(
  "/activar-cuenta",
  validateSchema(activarCuentaValidator),
  activarCuenta,
);

// CONSULTAR SESIÓN: Cualquier usuario con una sesión válida puede consultar su sesión.
router.get("/me", requireAuth, getSession);

// PERMISOS DEL ROL: qué módulos y acciones puede usar el usuario de la sesión.
router.get("/permisos", requireAuth, misPermisos);

// CERRAR SESIÓN: Cualquier usuario con una sesión válida puede cerrarla.
router.post("/logout", requireAuth, logout);

export default router;
