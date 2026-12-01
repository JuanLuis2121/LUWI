import express from "express";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./config/swagger.js";

import candidatosRoutes from "./routes/candidatos.routes.js";
import cursosRoutes from "./routes/cursos.routes.js";
import evaluacionesRoutes from "./routes/evaluaciones.routes.js";
import resultadosRoutes from "./routes/resultados.routes.js";
import progresoRoutes from "./routes/progreso.routes.js";
import authRoutes from "./routes/auth.routes.js";
import rutasAprendizajeRoutes from "./routes/rutasAprendizaje.routes.js";
import empresaRoutes from "./routes/empresas.routes.js";
import puestoRoutes from "./routes/puesto.routes.js";
import iaRoutes from "./routes/ia.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import competenciasRoutes from "./routes/competencias.routes.js";
import miFormacionRoutes from "./routes/miFormacion.routes.js";
import miEvaluacionPreviaRoutes from "./routes/miEvaluacionPrevia.routes.js";
import progresoProcesoRoutes from "./routes/progresoProceso.routes.js";
import evaluacionPreviaRRHHRoutes from "./routes/evaluacionPreviaRRHH.routes.js";
import propuestaRoutes from "./routes/propuesta.routes.js";
import asignacionesRoutes from "./routes/asignaciones.routes.js";
import procesosRoutes from "./routes/procesos.routes.js";

const app = express();

// Registro de solicitudes HTTP
app.use(morgan("dev"));

// Configuración CORS (BE-11): orígenes permitidos desde el .env, separados por coma.
// Ejemplo: CORS_ORIGINS=http://localhost:5173,https://luwi.vercel.app
// Se lee en cada solicitud porque este archivo se carga antes de dotenv.config() (index.js).
const origenesPermitidos = () =>
  (process.env.CORS_ORIGINS || "http://localhost:5173,http://localhost:5174")
    .split(",")
    .map((origen) => origen.trim())
    .filter(Boolean);

app.use(
  cors({
    origin: (origen, responder) => {
      // Sin origen = Postman, Swagger o el mismo servidor.
      responder(null, !origen || origenesPermitidos().includes(origen));
    },
    credentials: true,
  }),
);

// Middleware para procesar JSON
app.use(express.json());

// Middleware para procesar cookies
app.use(cookieParser());

// Configuración de Swagger UI
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Ruta principal de prueba
app.get("/", (req, res) => {
  res.json({
    message: "API de LUWI funcionando correctamente",
  });
});

// Rutas de autenticación
app.use("/api/auth", authRoutes);

// Rutas de los módulos
app.use("/api/ia", iaRoutes);
app.use("/api/empresas", empresaRoutes);
app.use("/api/candidatos", candidatosRoutes);
app.use("/api/cursos", cursosRoutes);
app.use("/api/evaluaciones", evaluacionesRoutes);
app.use("/api/resultados", resultadosRoutes);
app.use("/api/progreso", progresoRoutes);
app.use("/api/rutas-aprendizaje", rutasAprendizajeRoutes);
app.use("/api/puestos", puestoRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/competencias", competenciasRoutes);
// La evaluación previa va antes que el resto de mi-formación
app.use("/api/mi-formacion/evaluacion-previa", miEvaluacionPreviaRoutes);
app.use("/api/mi-formacion", miFormacionRoutes);
app.use("/api/procesos-formacion", procesosRoutes);
app.use("/api/procesos-formacion", progresoProcesoRoutes);
app.use("/api/procesos-formacion", evaluacionPreviaRRHHRoutes); // BE-7
app.use("/api/procesos-formacion", propuestaRoutes); // BE-9
app.use("/api", asignacionesRoutes);

export default app;
