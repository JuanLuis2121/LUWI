import { Routes, Route, Navigate } from "react-router-dom";
import Landing from "../components/landingPage";
import LoginPage from "../pages/LoginPage";
import ActivarCuentaPage from "../pages/ActivarCuentaPage";
import DashboardLayout from "../layouts/DashboardLayout";
import DashboardHome from "../pages/dashboard/DashboardHome";
import ModuleListPage from "../components/ModuleListPage";
import ModuleFormPage from "../components/ModuleFormPage";
import { empresasConfig } from "../pages/empresas/empresasConfig";
import { puestosConfigPara } from "../pages/puestos/puestosConfig";
import CursosListPage from "../pages/cursos/CursosListPage";
import CursoFormPage from "../pages/cursos/CursoFormPage";
import CursoUnidadesPage from "../pages/cursos/CursoUnidadesPage";
import EvaluacionesListPage from "../pages/evaluaciones/EvaluacionesListPage";
import EvaluacionPreguntasPage from "../pages/evaluaciones/EvaluacionPreguntasPage";
import FichaPostulantePage from "../pages/postulantes/FichaPostulantePage";
import PipelinePage from "../pages/candidatos/PipelinePage";
import CompetenciasPage from "../pages/competencias/CompetenciasPage";
import RutasListPage from "../pages/rutas/RutasListPage";
import RutaFormPage from "../pages/rutas/RutaFormPage";
import PostulanteLayout from "../layouts/PostulanteLayout";
import PostulanteInicio from "../pages/postulante/PostulanteInicio";
import MiFormacion from "../pages/postulante/MiFormacion";
import CursoPostulante from "../pages/postulante/CursoPostulante";
import MiPerfil from "../pages/postulante/MiPerfil";
import EvaluacionPreviaPostulante from "../pages/postulante/EvaluacionPreviaPostulante";
import RequireAuth from "./RequireAuth";
import { ROLES, ROLES_ADMINISTRATIVOS } from "../utils/roles";
import useAuth from "../hooks/useAuth";

// Rutas absolutas (/dashboard/empresas, /dashboard/empresas/nuevo, ...)
function crudRoutes(c) {
  const p = c.basePath;
  return [
    <Route key={p} path={p} element={<ModuleListPage config={c} />} />,
    <Route key={`${p}-nuevo`} path={`${p}/nuevo`} element={<ModuleFormPage config={c} mode="create" />} />,
    <Route key={`${p}-ver`} path={`${p}/:id`} element={<ModuleFormPage config={c} mode="view" />} />,
    <Route key={`${p}-editar`} path={`${p}/:id/editar`} element={<ModuleFormPage config={c} mode="edit" />} />,
  ];
}

export default function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<LoginPage />} />
      {/* Enlace de la invitación por correo. No hay registro público: RR. HH. inscribe al postulante. */}
      <Route path="/activar-cuenta" element={<ActivarCuentaPage />} />
      <Route path="/register" element={<Navigate to="/login" replace />} />

      {/* Panel administrativo (ADMIN y RRHH). Qué ve cada uno: utils/accesos.js */}
      <Route element={<RequireAuth roles={ROLES_ADMINISTRATIVOS} />}>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardHome />} />
          {/* Empresas: solo el ADMIN (equipo LUWI) */}
          <Route element={<RequireAuth roles={[ROLES.ADMIN]} />}>
            {crudRoutes(empresasConfig)}
            {/* Catálogo de competencias (FE-15): solo el ADMIN */}
            <Route path="/dashboard/competencias" element={<CompetenciasPage />} />
          </Route>
          {crudRoutes(puestosConfigPara(user?.rol))}
          <Route path="/dashboard/cursos" element={<CursosListPage />} />
          <Route path="/dashboard/cursos/nuevo" element={<CursoFormPage mode="create" />} />
          <Route path="/dashboard/cursos/:id/editar" element={<CursoFormPage mode="edit" />} />
          <Route path="/dashboard/cursos/:id/unidades" element={<CursoUnidadesPage />} />
          <Route path="/dashboard/cursos/:id" element={<CursoUnidadesPage />} />
          <Route path="/dashboard/evaluaciones" element={<EvaluacionesListPage />} />
          <Route path="/dashboard/evaluaciones/nuevo" element={<EvaluacionesListPage abrirNuevo />} />
          <Route path="/dashboard/evaluaciones/:id/editar" element={<EvaluacionesListPage />} />
          <Route path="/dashboard/evaluaciones/:id/preguntas" element={<EvaluacionPreguntasPage />} />
          <Route path="/dashboard/postulantes" element={<PipelinePage />} />
          <Route path="/dashboard/postulantes/:procesoId" element={<FichaPostulantePage />} />
          {/* "Recomendaciones IA" se retiró: la IA ahora está en la ficha del postulante */}
          <Route path="/dashboard/recomendaciones-ia" element={<Navigate to="/dashboard/postulantes" replace />} />
          <Route path="/dashboard/rutas" element={<RutasListPage />} />
          <Route path="/dashboard/rutas/nuevo" element={<RutaFormPage mode="create" />} />
          <Route path="/dashboard/rutas/:id" element={<RutaFormPage mode="view" />} />
          <Route path="/dashboard/rutas/:id/editar" element={<RutaFormPage mode="edit" />} />
        </Route>
      </Route>

      {/* Pantallas del postulante */}
      <Route element={<RequireAuth roles={[ROLES.POSTULANTE]} />}>
        <Route element={<PostulanteLayout />}>
          <Route path="/inicio" element={<PostulanteInicio />} />
          <Route path="/mi-formacion" element={<MiFormacion />} />
          <Route
            path="/mi-formacion/:asignacionId/cursos/:cursoAsignadoId"
            element={<CursoPostulante />}
          />
          <Route path="/mi-perfil" element={<MiPerfil />} />
          <Route path="/evaluacion-previa" element={<EvaluacionPreviaPostulante />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
} 