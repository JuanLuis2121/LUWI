const API_URL = import.meta.env.VITE_API_URL;

// Convierte los roles del backend a los valores usados por la interfaz.
const ROLES_API = {
  ADMIN: "admin",
  "ADMIN-EMPRESA": "empresa",
  RRHH: "rrhh",
  POSTULANTE: "postulante",
};

// El backend puede enviar el rol como "rol" o como "role": se aceptan ambos.
function normalizarUsuario(user) {
  if (!user) return null;

  const rolApi = user.rol ?? user.role;

  const rol = Object.prototype.hasOwnProperty.call(ROLES_API, rolApi)
    ? ROLES_API[rolApi]
    : typeof rolApi === "string"
      ? rolApi.toLowerCase()
      : rolApi;

  return {
    ...user,
    rol,
  };
}

const getErrorMessage = (data, fallback) => {
  if (typeof data?.message === "string") return data.message;
  if (typeof data?.error === "string") return data.error;

  if (Array.isArray(data?.error) && data.error.length > 0) {
    const first = data.error[0];

    if (typeof first === "string") return first;
    if (typeof first?.message === "string") return first.message;
  }

  return fallback;
};

async function post(path, body, fallback) {
  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(getErrorMessage(data, fallback));
  }

  return data;
}

export const registerUser = (payload) =>
  post("/auth/register", payload, "Error al registrar usuario");

// La API devuelve { message, user: { id, nombre, email, rol, empresa } }.
// Se adapta el rol para su uso en las rutas y pantallas del frontend.
export async function loginUser(payload) {
  const data = await post(
    "/auth/login",
    payload,
    "Error al iniciar sesión"
  );

  return normalizarUsuario(data.user);
}

// Recupera la sesión mediante la cookie y aplica la misma adaptación.
export async function getSessionUser() {
  try {
    const response = await fetch(`${API_URL}/auth/me`, {
      credentials: "include",
    });

    if (!response.ok) return null;

    const data = await response.json();

    return normalizarUsuario(data.user);
  } catch {
    return null;
  }
}

export const logoutUser = () =>
  post("/auth/logout", {}, "Error al cerrar sesión");
// Activa la cuenta con el enlace de la invitación (POST /auth/activar-cuenta).
// nombreCompleto solo lo pide el backend a las cuentas de RR. HH.
export const activarCuenta = ({ token, password, nombreCompleto }) =>
  post(
    "/auth/activar-cuenta",
    nombreCompleto ? { token, password, nombreCompleto } : { token, password },
    "No se pudo activar la cuenta"
  );
