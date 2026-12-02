import { requireRol } from "./auth.middleware.js";

// ============================================================================
// MATRIZ DE PERMISOS DE LUWI (BE-4)
// ----------------------------------------------------------------------------
// Este es el único lugar donde se decide qué rol puede hacer qué.
// Las rutas usan permitir("modulo", "accion") y el frontend lee la misma
// matriz con GET /api/auth/permisos para armar el menú (FE-4).
//
// Roles (solo tres accesos):
//   ADMIN       -> nosotros, el equipo LUWI. Ve y hace todo en todas las empresas.
//   RRHH        -> Recursos Humanos de una empresa. Solo lo de su empresa.
//   POSTULANTE  -> candidato que se capacita. Solo lo suyo.
//
// ADMIN-EMPRESA se retiró (BD-9). Su script de migración pasa esos usuarios a RRHH.
//
// Los controladores siguen limitando los datos a la empresa del usuario;
// esta matriz solo decide si el rol puede entrar a la ruta.
// ============================================================================

const ADMIN = "ADMIN";
const RRHH = "RRHH";
const POSTULANTE = "POSTULANTE";

const PERSONAL = [ADMIN, RRHH];

export const MATRIZ_PERMISOS = Object.freeze({
  dashboard: { ver: PERSONAL },
  empresas: { ver: PERSONAL, gestionar: [ADMIN] },
  usuarios: { ver: [ADMIN], invitar: [ADMIN] },
  competencias: { ver: PERSONAL, gestionar: [ADMIN] },
  puestos: { ver: PERSONAL, gestionar: PERSONAL },
  cursos: { ver: PERSONAL, gestionar: PERSONAL },
  rutas: { ver: PERSONAL, gestionar: PERSONAL },
  evaluaciones: { ver: PERSONAL, gestionar: PERSONAL },
  candidatos: { ver: PERSONAL, gestionar: PERSONAL },
  procesos: { ver: PERSONAL, gestionar: PERSONAL },
  asignaciones: { ver: PERSONAL, gestionar: PERSONAL },
  progreso: { ver: PERSONAL },
  miFormacion: { ver: [POSTULANTE] },
});

/**
 * Middleware de permisos según la matriz.
 * Ejemplo: router.get("/", permitir("puestos", "ver"), getPuestos);
 */
export const permitir = (modulo, accion) => {
  const roles = MATRIZ_PERMISOS[modulo]?.[accion];

  if (!roles) {
    throw new Error(`Permiso no definido en la matriz: ${modulo}.${accion}`);
  }

  return requireRol(...roles);
};

/**
 * Permisos de un rol, en el formato que usa el frontend:
 * { empresas: { ver: true, gestionar: false }, ... }
 */
export const permisosDeRol = (rol) =>
  Object.fromEntries(
    Object.entries(MATRIZ_PERMISOS).map(([modulo, acciones]) => [
      modulo,
      Object.fromEntries(
        Object.entries(acciones).map(([accion, roles]) => [
          accion,
          roles.includes(rol),
        ]),
      ),
    ]),
  );

// ----------------------------------------------------------------------------
// Atajos anteriores. Se mantienen para no romper rutas que todavía los usan;
// para rutas nuevas usen permitir(modulo, accion).
// ----------------------------------------------------------------------------
export const soloAdmin = requireRol(ADMIN);
export const soloRRHH = requireRol(RRHH);
export const soloPostulante = requireRol(POSTULANTE);

export const adminORRHH = requireRol(ADMIN, RRHH);

// Nombre anterior; ahora equivale a adminORRHH (ADMIN-EMPRESA ya no existe)
export const adminAdminEmpresaORRHH = requireRol(...PERSONAL);
