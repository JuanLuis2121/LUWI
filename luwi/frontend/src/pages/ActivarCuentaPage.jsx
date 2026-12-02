import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "../layouts/AuthLayout";
import useTituloPagina from "../hooks/useTituloPagina";
import Input from "../components/Input";
import Button from "../components/Button";
import FormMessage from "../components/FormMessage";
import { activarCuenta } from "../services/authService";

// El token de la invitación son 64 caracteres hexadecimales (backend: invitacion.service.js)
const TOKEN_VALIDO = /^[a-f0-9]{64}$/;

// Mismas reglas que el backend (auth.validator.js)
const REGLAS = [
  { id: "largo", texto: "Mínimo 8 caracteres", cumple: (p) => p.length >= 8 && p.length <= 64 },
  { id: "mayuscula", texto: "Una mayúscula", cumple: (p) => /[A-Z]/.test(p) },
  { id: "minuscula", texto: "Una minúscula", cumple: (p) => /[a-z]/.test(p) },
  { id: "numero", texto: "Un número", cumple: (p) => /[0-9]/.test(p) },
];

function Check({ ok }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition ${
        ok ? "bg-luwi-medio text-white" : "border border-luwi-linea bg-white"
      }`}
    >
      {ok && (
        <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l5 5L20 7" />
        </svg>
      )}
    </span>
  );
}

/**
 * FE-1 · Activar cuenta.
 * Abre el enlace del correo de invitación (/activar-cuenta?token=...), pide la
 * contraseña dos veces y lleva al login. Las cuentas de RR. HH. también deben
 * indicar su nombre completo: el campo aparece solo si el backend lo pide.
 */
export default function ActivarCuentaPage() {
  useTituloPagina("Activar cuenta");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = (params.get("token") ?? "").trim().toLowerCase();
  const tokenValido = TOKEN_VALIDO.test(token);

  const [form, setForm] = useState({ password: "", confirmar: "", nombreCompleto: "" });
  const [pedirNombre, setPedirNombre] = useState(false);
  const [enlaceVencido, setEnlaceVencido] = useState(false);
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [cargando, setCargando] = useState(false);

  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrores((x) => ({ ...x, [name]: undefined }));
  };

  const validar = () => {
    const e = {};
    if (!REGLAS.every((r) => r.cumple(form.password))) {
      e.password = "La contraseña no cumple los requisitos.";
    }
    if (form.confirmar !== form.password) {
      e.confirmar = "Las contraseñas no coinciden.";
    }
    if (pedirNombre && form.nombreCompleto.trim().length < 2) {
      e.nombreCompleto = "Escribe tu nombre completo.";
    }
    return e;
  };

  const enviar = async (ev) => {
    ev.preventDefault();
    setErrorServidor("");
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length) return;

    setCargando(true);
    try {
      await activarCuenta({
        token,
        password: form.password,
        nombreCompleto: pedirNombre ? form.nombreCompleto.trim() : undefined,
      });
      navigate("/login", {
        replace: true,
        state: { message: "Tu cuenta está activa, ya puedes iniciar sesión." },
      });
    } catch (err) {
      const msg = err.message || "No se pudo activar la cuenta.";
      // Las cuentas de RR. HH. deben indicar su nombre: se muestra el campo y se vuelve a enviar
      if (/nombre completo/i.test(msg) && !pedirNombre) {
        setPedirNombre(true);
        setErrorServidor("Escribe tu nombre completo para terminar de activar tu cuenta.");
      } else {
        if (/expir|venci|inv[aá]lid|utilizad|ya est[aá] activ/i.test(msg)) {
          setEnlaceVencido(true);
        }
        setErrorServidor(msg);
      }
    } finally {
      setCargando(false);
    }
  };

  if (!tokenValido) {
    return (
      <AuthLayout
        title="Enlace no válido"
        subtitle="Este enlace de activación está incompleto o no es correcto."
        footer={
          <Link to="/login" className="font-semibold text-luwi-medio hover:text-luwi-profundo hover:underline">
            Ir al inicio de sesión
          </Link>
        }
      >
        <p className="rounded-2xl border border-luwi-linea bg-luwi-panel px-5 py-4 text-sm leading-relaxed text-luwi-texto">
          Abre de nuevo el enlace que te llegó por correo. Si ya pasaron más de 48 horas o no lo encuentras,
          pide a Recursos Humanos que te reenvíe la invitación.
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Activa tu cuenta"
      subtitle="Crea tu contraseña para empezar tu ruta en LUWI."
      footer={
        <>
          ¿Ya la activaste?{" "}
          <Link to="/login" className="font-semibold text-luwi-medio hover:text-luwi-profundo hover:underline">
            Inicia sesión
          </Link>
        </>
      }
    >
      <form onSubmit={enviar} noValidate className="space-y-4">
        {pedirNombre && (
          <Input
            icon="user"
            name="nombreCompleto"
            placeholder="Nombre completo"
            autoComplete="name"
            value={form.nombreCompleto}
            onChange={cambiar}
            error={errores.nombreCompleto}
            autoFocus
          />
        )}

        <Input
          icon="lock"
          type="password"
          name="password"
          placeholder="Nueva contraseña"
          autoComplete="new-password"
          value={form.password}
          onChange={cambiar}
          error={errores.password}
        />

        <ul aria-label="Requisitos de la contraseña" className="grid grid-cols-2 gap-x-4 gap-y-1.5 px-1">
          {REGLAS.map((r) => {
            const ok = r.cumple(form.password);
            return (
              <li key={r.id} className={`flex items-center gap-2 text-xs ${ok ? "text-luwi-profundo" : "text-luwi-texto/75"}`}>
                <Check ok={ok} />
                {r.texto}
              </li>
            );
          })}
        </ul>

        <Input
          icon="lock"
          type="password"
          name="confirmar"
          placeholder="Repite la contraseña"
          autoComplete="new-password"
          value={form.confirmar}
          onChange={cambiar}
          error={errores.confirmar}
        />

        <FormMessage type="error">{errorServidor}</FormMessage>

        {enlaceVencido && (
          <div className="rounded-2xl border border-luwi-fawn/45 bg-luwi-antique/60 px-4 py-3 text-xs leading-relaxed text-luwi-profundo">
            <p className="font-semibold">¿Tu enlace venció o ya fue usado?</p>
            <p className="mt-1 text-luwi-texto">
              Solicita a Recursos Humanos que genere un nuevo enlace de activación desde tu ficha, o{" "}
              <Link to="/login" className="font-semibold text-luwi-medio underline">
                intenta iniciar sesión
              </Link>{" "}
              si ya activaste tu cuenta.
            </p>
          </div>
        )}

        <div className="pt-1">
          <Button type="submit" loading={cargando} loadingText="Activando…">
            Activar cuenta
          </Button>
        </div>
      </form>

      <p className="mt-6 text-center text-[13px] leading-relaxed text-luwi-texto/80">
        El enlace vence a las 48 horas. Si venció, pide a Recursos Humanos que te lo reenvíe.
      </p>
    </AuthLayout>
  );
}
