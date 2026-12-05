import { useCallback, useEffect, useState } from "react";
import { ActionButton, Bubble } from "../AdminUI";
import { ErrorBanner, FieldError, Label, inputCls } from "../FormControls";
import ModalLuwi from "../pipeline/ModalLuwi";
import { UsersIcon } from "../pipeline/Piezas";
import { useToast } from "../ui/toast";
import { empresasService } from "../../services/empresasService";

// Sección "Usuarios" en el detalle de una empresa (FE-3).
// El ADMIN ve quién de RR. HH. tiene acceso y puede invitar a uno nuevo.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatoFecha(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("es-DO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function EstadoCuenta({ usuario }) {
  if (usuario.estadoCuenta !== "PENDIENTE") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-luwi-cristal px-2.5 py-1 text-xs font-semibold text-luwi-medio ring-1 ring-inset ring-luwi-medio/25">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-luwi-medio"
        />
        Cuenta activa
      </span>
    );
  }
  if (usuario.invitacionVencida) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-red-500"
        />
        Invitación vencida
      </span>
    );
  }
  const vence = formatoFecha(usuario.invitacionVence);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-luwi-antique px-2.5 py-1 text-xs font-semibold text-luwi-fawn-deep ring-1 ring-inset ring-luwi-fawn/45">
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-luwi-fawn-deep"
      />
      Pendiente de activar{vence ? ` · vence ${vence}` : ""}
    </span>
  );
}

function InvitarModal({ open, empresa, onClose, onInvitado }) {
  const toast = useToast();
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enlace, setEnlace] = useState("");
  const [correoEnviado, setCorreoEnviado] = useState(false);

  useEffect(() => {
    if (open) {
      setCorreo("");
      setError("");
      setEnlace("");
    }
  }, [open]);

  async function enviar(e) {
    e.preventDefault();
    const valor = correo.trim().toLowerCase();
    if (!EMAIL.test(valor)) {
      setError("Escribe un correo válido.");
      return;
    }
    setError("");
    setEnviando(true);
    try {
      const res = await empresasService.invitarRRHH(empresa.id, valor);

      setCorreoEnviado(res.correoEnviado === true);
      setEnlace(res.enlaceActivacion);
      onInvitado();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      toast({
        variant: "success",
        title: "Enlace copiado",
        description: "Compártelo por un medio privado.",
      });
    } catch {
      toast({
        variant: "error",
        title: "No se pudo copiar",
        description: "Selecciona el enlace y cópialo a mano.",
      });
    }
  }

  return (
    <ModalLuwi
      open={open}
      onClose={onClose}
      bloqueado={enviando}
      icon={UsersIcon}
      title="Invitar a Recursos Humanos"
      subtitle={empresa?.nombre}
      footer={
        enlace ? (
          <ActionButton variant="primary" onClick={onClose}>
            Listo
          </ActionButton>
        ) : (
          <>
            <ActionButton onClick={onClose} disabled={enviando}>
              Cancelar
            </ActionButton>
            <ActionButton
              variant="primary"
              type="submit"
              form="form-invitar-rrhh"
              disabled={enviando}
            >
              {enviando ? "Enviando…" : "Enviar invitación"}
            </ActionButton>
          </>
        )
      }
    >
      {enlace ? (
        <div className="space-y-3 text-sm text-luwi-texto">
          <p>
            {correoEnviado ? (
              <>
                El servidor de correo aceptó la invitación para{" "}
                <strong className="text-luwi-profundo">
                  {correo.trim().toLowerCase()}
                </strong>
                . Si la persona no la recibe, comparte este enlace de activación
                por un medio privado.
              </>
            ) : (
              <>
                La cuenta quedó creada, pero{" "}
                <strong className="text-luwi-profundo">
                  el correo no se pudo enviar a {correo.trim().toLowerCase()}
                </strong>
                . Copia este enlace de activación y hazlo llegar a la persona
                por un medio privado.
              </>
            )}
          </p>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={enlace}
              className={inputCls(false)}
              aria-label="Enlace de activación"
              onFocus={(e) => e.target.select()}
            />
            <ActionButton variant="fawn" onClick={copiar}>
              Copiar
            </ActionButton>
          </div>
        </div>
      ) : (
        <form
          id="form-invitar-rrhh"
          onSubmit={enviar}
          noValidate
          className="space-y-3"
        >
          <p className="text-sm text-luwi-texto">
            Le llegará un correo con un enlace para crear su contraseña. Su
            nombre lo completa al activar la cuenta.
          </p>
          <div>
            <Label htmlFor="correo-rrhh" required>
              Correo electrónico
            </Label>
            <input
              id="correo-rrhh"
              type="email"
              autoFocus
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="rrhh@empresa.com"
              className={inputCls(!!error)}
              aria-invalid={!!error}
            />
            <FieldError>{error}</FieldError>
          </div>
        </form>
      )}
    </ModalLuwi>
  );
}

// Muestra el enlace nuevo de un usuario pendiente (Mejora 2).
function EnlaceModal({ datos, empresa, onClose }) {
  const toast = useToast();
  const abierto = !!datos;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(datos.enlaceActivacion);
      toast({
        variant: "success",
        title: "Enlace copiado",
        description: "Compártelo por un medio privado.",
      });
    } catch {
      toast({
        variant: "error",
        title: "No se pudo copiar",
        description: "Selecciona el enlace y cópialo a mano.",
      });
    }
  }

  const vence = formatoFecha(datos?.expiraEn);

  return (
    <ModalLuwi
      open={abierto}
      onClose={onClose}
      icon={UsersIcon}
      title="Enlace de activación"
      subtitle={empresa?.nombre}
      footer={
        <ActionButton variant="primary" onClick={onClose}>
          Listo
        </ActionButton>
      }
    >
      {datos && (
        <div className="space-y-3 text-sm text-luwi-texto">
          <p>
            {datos.correoEnviado ? (
              <>
                Enviamos un enlace nuevo a{" "}
                <strong className="text-luwi-profundo">{datos.email}</strong>.
                También puedes copiarlo aquí.
              </>
            ) : (
              <>
                No se pudo enviar el correo a{" "}
                <strong className="text-luwi-profundo">{datos.email}</strong>.
                Copia el enlace y hazlo llegar por un medio privado.
              </>
            )}
          </p>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={datos.enlaceActivacion}
              className={inputCls(false)}
              aria-label="Enlace de activación"
              onFocus={(e) => e.target.select()}
            />
            <ActionButton variant="fawn" onClick={copiar}>
              Copiar
            </ActionButton>
          </div>
          <p className="text-xs">
            El enlace anterior ya no funciona.
            {vence ? ` Este vence el ${vence}.` : ""}
          </p>
        </div>
      )}
    </ModalLuwi>
  );
}

export default function UsuariosEmpresa({ empresa }) {
  const [usuarios, setUsuarios] = useState(null);
  const [error, setError] = useState("");
  const [invitando, setInvitando] = useState(false);
  const [renovando, setRenovando] = useState(null);
  const [enlaceNuevo, setEnlaceNuevo] = useState(null);
  const toast = useToast();

  async function nuevoEnlace(u) {
    setRenovando(u.id);
    try {
      const res = await empresasService.reenviarInvitacion(empresa.id, u.id);
      setEnlaceNuevo({ ...res, email: u.email });
      cargar();
    } catch (e) {
      toast({
        variant: "error",
        title: "No se pudo generar el enlace",
        description: e.message,
      });
    } finally {
      setRenovando(null);
    }
  }

  const cargar = useCallback(async () => {
    setError("");
    try {
      setUsuarios(await empresasService.usuarios(empresa.id));
    } catch (e) {
      setError(e.message);
      setUsuarios([]);
    }
  }, [empresa.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <section
      aria-labelledby="titulo-usuarios-empresa"
      className="mt-6 rounded-[28px] border border-white bg-white/90 p-6 shadow-[0_14px_40px_-28px_rgba(17,22,82,0.6)] sm:p-8"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="titulo-usuarios-empresa"
            className="text-lg font-bold text-luwi-profundo"
          >
            Usuarios
          </h2>
          <p className="text-sm text-luwi-texto">
            Personal de Recursos Humanos con acceso a LUWI.
          </p>
        </div>
        <ActionButton variant="primary" onClick={() => setInvitando(true)}>
          <UsersIcon className="h-4 w-4" />
          Invitar a RR. HH.
        </ActionButton>
      </div>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {usuarios === null ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-2xl bg-luwi-cristal-fondo"
            />
          ))}
        </div>
      ) : usuarios.length === 0 && !error ? (
        <p className="rounded-2xl bg-luwi-panel px-4 py-6 text-center text-sm text-luwi-texto">
          Esta empresa todavía no tiene usuarios de Recursos Humanos. Invita al
          primero para que pueda inscribir postulantes.
        </p>
      ) : (
        <ul className="divide-y divide-luwi-linea/70 overflow-hidden rounded-2xl border border-luwi-linea">
          {usuarios.map((u) => (
            <li
              key={u.id}
              className="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <Bubble>
                {(u.nombre || u.email || "?").charAt(0).toUpperCase()}
              </Bubble>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-luwi-profundo">
                  {u.nombre || (
                    <span className="italic text-luwi-texto">
                      Sin nombre aún
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-luwi-texto">{u.email}</p>
              </div>

              <span className="rounded-lg bg-luwi-panel px-2.5 py-1 text-xs font-medium text-luwi-texto">
                {u.role === "RRHH" ? "Recursos Humanos" : u.role}
              </span>

              <EstadoCuenta usuario={u} />

              {u.estadoCuenta === "PENDIENTE" && (
                <ActionButton
                  size="sm"
                  onClick={() => nuevoEnlace(u)}
                  disabled={renovando === u.id}
                >
                  {renovando === u.id ? "Generando…" : "Enlace de activación"}
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      )}

      <InvitarModal
        open={invitando}
        empresa={empresa}
        onClose={() => setInvitando(false)}
        onInvitado={cargar}
      />
      <EnlaceModal
        datos={enlaceNuevo}
        empresa={empresa}
        onClose={() => setEnlaceNuevo(null)}
      />
      <InvitarModal
        open={invitando}
        empresa={empresa}
        onClose={() => setInvitando(false)}
        onInvitado={cargar}
      />
    </section>
  );
}
