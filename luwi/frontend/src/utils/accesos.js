import { ROLES } from "./roles";

// ============================================================================
// QUÉ VE CADA ACCESO EN EL PANEL
// ----------------------------------------------------------------------------
// Único lugar donde se decide qué módulos ve cada rol. El menú lateral, el botón
// "Crear", el buscador (Ctrl + K) y las rutas protegidas leen de aquí.
// Debe coincidir con la matriz de permisos del backend
// (backend/src/middlewares/permisos.middleware.js).
//
//   ADMIN       -> nosotros, el equipo LUWI: todo, en todas las empresas.
//   RRHH        -> solo lo de su empresa (sin Empresas ni el catálogo de competencias).
//   POSTULANTE  -> tiene su propio espacio (/inicio), no entra al panel.
//
// "empresa" (ADMIN-EMPRESA) se retiró; si queda algún usuario sin migrar,
// se trata como RR. HH. para que no se quede sin pantalla.
// ============================================================================

export const MODULOS = {
  INICIO: "inicio",
  EMPRESAS: "empresas",
  COMPETENCIAS: "competencias",
  PUESTOS: "puestos",
  POSTULANTES: "postulantes",
  CURSOS: "cursos",
  EVALUACIONES: "evaluaciones",
  RUTAS: "rutas",
};

const TODOS = Object.values(MODULOS);

const ACCESOS = {
  [ROLES.ADMIN]: {
    ver: TODOS,
    crear: [MODULOS.EMPRESAS, MODULOS.PUESTOS, MODULOS.CURSOS, MODULOS.EVALUACIONES, MODULOS.RUTAS],
  },
  // Empresas y el catálogo de competencias son del equipo LUWI (backend: empresas.gestionar
  // y competencias.gestionar solo ADMIN). RR. HH. consulta competencias desde el formulario de puesto.
  [ROLES.RRHH]: {
    ver: TODOS.filter((m) => m !== MODULOS.EMPRESAS && m !== MODULOS.COMPETENCIAS),
    crear: [MODULOS.PUESTOS, MODULOS.CURSOS, MODULOS.EVALUACIONES, MODULOS.RUTAS],
  },
};

const SIN_ACCESO = { ver: [], crear: [] };

const accesosDe = (rol) => {
  if (rol === ROLES.EMPRESA) return ACCESOS[ROLES.RRHH];
  return ACCESOS[rol] ?? SIN_ACCESO;
};

export const esAdmin = (rol) => rol === ROLES.ADMIN;

/** ¿El rol ve este módulo en el menú y puede entrar a sus pantallas? */
export const puedeVer = (rol, modulo) => accesosDe(rol).ver.includes(modulo);

/** ¿El rol puede crear registros de este módulo desde "Crear" y el buscador? */
export const puedeCrear = (rol, modulo) => accesosDe(rol).crear.includes(modulo);

/** Deja solo los elementos ({ modulo }) que el rol puede ver. */
export const filtrarPorVer = (rol, items) =>
  items.filter((i) => !i.modulo || puedeVer(rol, i.modulo));

/** Deja solo los elementos ({ modulo }) que el rol puede crear. */
export const filtrarPorCrear = (rol, items) =>
  items.filter((i) => !i.modulo || puedeCrear(rol, i.modulo));

/** Puede inscribir postulantes (RR. HH. en su empresa; ADMIN eligiendo el puesto). */
export const puedeRegistrarPostulantes = (rol) =>
  rol === ROLES.ADMIN || rol === ROLES.RRHH || rol === ROLES.EMPRESA;
