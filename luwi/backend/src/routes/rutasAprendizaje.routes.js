import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import {
  listarRutas,
  obtenerRuta,
  crearRuta,
  actualizarRuta,
  eliminarRuta,
  obtenerOpciones,
  sugerirCursos,
} from "../controllers/rutasAprendizaje.controller.js";
import { permitir } from "../middlewares/permisos.middleware.js";

const router = Router();

router.use(requireAuth);

router.get("/opciones", permitir("rutas", "ver"), obtenerOpciones);
router.get("/", permitir("rutas", "ver"), listarRutas);
router.get("/:id", permitir("rutas", "ver"), obtenerRuta);
router.post(
  "/puestos/:puestoId/sugerencias",
  permitir("rutas", "gestionar"),
  sugerirCursos,
);

router.post("/", permitir("rutas", "gestionar"), crearRuta);
router.put("/:id", permitir("rutas", "gestionar"), actualizarRuta);
router.delete("/:id", permitir("rutas", "gestionar"), eliminarRuta);

export default router;
