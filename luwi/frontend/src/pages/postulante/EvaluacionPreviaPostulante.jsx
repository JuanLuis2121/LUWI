import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ActionButton } from "../../components/AdminUI";
import { ErrorBanner } from "../../components/FormControls";
import ConfirmModal from "../../components/ConfirmModal";
import ProgressBar from "../../components/postulante/ProgressBar";
import { Aviso, Cargando, ErrorCarga, MENSAJE_SUSPENDIDO } from "../../components/postulante/Avisos";
import { CheckCircleIcon, ClockIcon } from "../../components/dashboard/icons";
import {
  enviarMiEvaluacionPrevia,
  getMiEvaluacionPrevia,
  iniciarMiEvaluacionPrevia,
} from "../../services/miEvaluacionPreviaService";

// Evaluación previa al puesto, lado del postulante (FE-8).
// Una pregunta a la vez, con barra de progreso. Hay un solo intento y nunca se muestran
// las respuestas correctas: al final, "Evaluación enviada".
// Las respuestas se guardan en sessionStorage para no perderlas si recarga la página.

const claveRespuestas = (intentoId) => `luwi-previa-${intentoId}`;

function leerRespuestas(intentoId) {
  try {
    return JSON.parse(sessionStorage.getItem(claveRespuestas(intentoId))) ?? {};
  } catch {
    return {};
  }
}

function Tarjeta({ children }) {
  return (
    <section className="rounded-[28px] border border-luwi-linea bg-white p-6 shadow-[0_14px_40px_-24px_rgba(17,22,82,0.25)] sm:p-8">
      {children}
    </section>
  );
}

function PantallaEnviada() {
  return (
    <Tarjeta>
      <div className="flex flex-col items-center py-6 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-colonial-fawn text-luwi-profundo shadow-[0_12px_24px_-10px_rgba(209,177,124,0.8)]">
          <CheckCircleIcon className="h-8 w-8" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold text-luwi-profundo">Evaluación enviada</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-luwi-texto">
          Gracias por completarla. Recursos Humanos revisará tus resultados y te asignará una capacitación según lo que
          necesites reforzar.
        </p>
        <ActionButton variant="primary" to="/inicio" className="mt-6">
          Volver al inicio
        </ActionButton>
      </div>
    </Tarjeta>
  );
}

function SinEvaluacion({ mensaje }) {
  return (
    <Tarjeta>
      <div className="py-6 text-center">
        <p className="font-semibold text-luwi-profundo">{mensaje}</p>
        <Link to="/inicio" className="mt-4 inline-block text-sm font-semibold text-luwi-medio hover:underline">
          Volver al inicio
        </Link>
      </div>
    </Tarjeta>
  );
}

export default function EvaluacionPreviaPostulante() {
  const [estado, setEstado] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");

  const [sesion, setSesion] = useState(null); // { intento, evaluacion }
  const [respuestas, setRespuestas] = useState({});
  const [indice, setIndice] = useState(0);
  const [iniciando, setIniciando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [enviada, setEnviada] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setErrorCarga("");
    try {
      setEstado(await getMiEvaluacionPrevia());
    } catch (e) {
      setErrorCarga(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Guardar las respuestas mientras avanza
  useEffect(() => {
    if (sesion) sessionStorage.setItem(claveRespuestas(sesion.intento.intentoId), JSON.stringify(respuestas));
  }, [sesion, respuestas]);

  async function empezar() {
    setIniciando(true);
    setError("");
    try {
      const data = await iniciarMiEvaluacionPrevia();
      const previas = leerRespuestas(data.intento.intentoId);
      const preguntas = data.evaluacion?.preguntas ?? [];
      setRespuestas(previas);
      // Retoma en la primera pregunta sin responder
      const primeraSin = preguntas.findIndex((p) => !previas[p._id]);
      setIndice(primeraSin === -1 ? Math.max(0, preguntas.length - 1) : primeraSin);
      setSesion(data);
    } catch (e) {
      if (e.data?.codigo === "YA_RESPONDIDA") setEnviada(true);
      else setError(e.message);
    } finally {
      setIniciando(false);
    }
  }

  async function enviar() {
    const preguntas = sesion.evaluacion.preguntas;
    setEnviando(true);
    setError("");
    try {
      await enviarMiEvaluacionPrevia(
        sesion.intento.intentoId,
        preguntas.map((p) => ({ pregunta: p._id, respuesta: respuestas[p._id] }))
      );
      sessionStorage.removeItem(claveRespuestas(sesion.intento.intentoId));
      setConfirmar(false);
      setEnviada(true);
    } catch (e) {
      setConfirmar(false);
      if (e.data?.codigo === "YA_RESPONDIDA") {
        setEnviada(true);
        return;
      }
      const sin = e.data?.preguntasSinResponder;
      if (Array.isArray(sin) && sin.length) {
        const i = preguntas.findIndex((p) => sin.includes(String(p._id)));
        if (i >= 0) setIndice(i);
      }
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  }

  if (enviada) return <PantallaEnviada />;
  if (cargando && !estado) return <Cargando filas={2} />;
  if (errorCarga && !estado) return <ErrorCarga mensaje={errorCarga} onRetry={cargar} />;

  // ---------- Intento en pantalla: una pregunta a la vez ----------
  if (sesion) {
    const preguntas = sesion.evaluacion?.preguntas ?? [];
    const total = preguntas.length;
    const p = preguntas[indice];
    const respondidas = preguntas.filter((q) => respuestas[q._id]).length;
    const esUltima = indice === total - 1;
    const faltan = total - respondidas;

    if (!p) return <SinEvaluacion mensaje="Esta evaluación todavía no tiene preguntas. Avísale a Recursos Humanos." />;

    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="rounded-[26px] bg-colonial-banner p-6 text-white shadow-[0_22px_50px_-24px_rgba(15,20,76,0.55)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-luwi-fawn">Evaluación previa</p>
          <h1 className="mt-1 text-xl font-extrabold">{sesion.evaluacion.titulo}</h1>
          <div className="mt-4 flex items-center gap-3">
            <ProgressBar inverse value={(respondidas / total) * 100} label="Preguntas respondidas" className="flex-1" />
            <span className="whitespace-nowrap text-xs font-bold text-luwi-antique">
              {respondidas} de {total} respondidas
            </span>
          </div>
        </header>

        <Tarjeta>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-luwi-texto/70">
            Pregunta {indice + 1} de {total}
          </p>
          <fieldset className="mt-2">
            <legend className="text-lg font-bold leading-snug text-luwi-profundo">{p.pregunta}</legend>
            <div className="mt-5 grid gap-2.5">
              {(p.opciones ?? []).map((op, i) => {
                const elegida = respuestas[p._id] === op;
                return (
                  <label
                    key={op}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-sm transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-luwi-tecno/25 ${
                      elegida
                        ? "border-luwi-medio bg-luwi-cristal font-semibold text-luwi-profundo"
                        : "border-luwi-linea bg-white text-luwi-texto hover:border-luwi-medio/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`preg-${p._id}`}
                      value={op}
                      checked={elegida}
                      disabled={enviando}
                      onChange={() => {
                        setRespuestas((prev) => ({ ...prev, [p._id]: op }));
                        setError("");
                      }}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        elegida ? "bg-luwi-medio text-white" : "bg-luwi-panel text-luwi-texto"
                      }`}
                    >
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="break-words">{op}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {error && (
            <div className="mt-5">
              <ErrorBanner>{error}</ErrorBanner>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-luwi-linea pt-5">
            <ActionButton onClick={() => setIndice((i) => i - 1)} disabled={indice === 0 || enviando}>
              Anterior
            </ActionButton>
            {esUltima ? (
              <ActionButton
                variant="primary"
                disabled={enviando}
                onClick={() => {
                  if (faltan > 0) {
                    setError(`Te ${faltan === 1 ? "falta 1 pregunta" : `faltan ${faltan} preguntas`} por responder.`);
                    setIndice(preguntas.findIndex((q) => !respuestas[q._id]));
                  } else {
                    setConfirmar(true);
                  }
                }}
              >
                Enviar evaluación
              </ActionButton>
            ) : (
              <ActionButton variant="primary" onClick={() => setIndice((i) => i + 1)} disabled={!respuestas[p._id]}>
                Siguiente
              </ActionButton>
            )}
          </div>
        </Tarjeta>

        {/* Saltar a cualquier pregunta */}
        <nav aria-label="Ir a una pregunta" className="flex flex-wrap justify-center gap-1.5">
          {preguntas.map((q, i) => (
            <button
              key={q._id}
              type="button"
              onClick={() => setIndice(i)}
              aria-current={i === indice ? "step" : undefined}
              aria-label={`Pregunta ${i + 1}${respuestas[q._id] ? ", respondida" : ""}`}
              className={`h-8 w-8 rounded-lg text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-luwi-tecno ${
                i === indice
                  ? "bg-luwi-profundo text-white"
                  : respuestas[q._id]
                    ? "bg-luwi-cristal text-luwi-medio"
                    : "bg-white text-luwi-texto ring-1 ring-inset ring-luwi-linea"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </nav>

        <ConfirmModal
          open={confirmar}
          title="Enviar evaluación"
          message="Solo tienes un intento. Después de enviar no podrás cambiar tus respuestas. ¿Enviar ahora?"
          confirmLabel="Enviar"
          loadingLabel="Enviando…"
          loading={enviando}
          onConfirm={enviar}
          onCancel={() => setConfirmar(false)}
        />
      </div>
    );
  }

  // ---------- Antes de empezar ----------
  const e = estado?.estado;
  if (e === "COMPLETADA") return <PantallaEnviada />;
  if (e === "SIN_PROCESO") return <SinEvaluacion mensaje="Todavía no tienes un proceso de formación." />;
  if (e === "NO_HABILITADA") return <SinEvaluacion mensaje="Recursos Humanos aún no te ha habilitado la evaluación previa." />;
  if (e === "CERRADA") return <SinEvaluacion mensaje="Esta evaluación ya se cerró. Contacta a Recursos Humanos." />;

  const total = estado?.evaluacion?.totalPreguntas ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {estado?.procesoSuspendido && <Aviso>{MENSAJE_SUSPENDIDO}</Aviso>}
      <Tarjeta>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-luwi-fawn-deep">Evaluación previa</p>
        <h1 className="mt-1 text-2xl font-extrabold text-luwi-profundo">{estado?.evaluacion?.titulo ?? "Evaluación previa"}</h1>
        {estado?.puesto?.titulo && <p className="mt-1 text-sm text-luwi-texto">Puesto: {estado.puesto.titulo}</p>}
        {estado?.evaluacion?.descripcion && (
          <p className="mt-3 text-sm leading-relaxed text-luwi-texto">{estado.evaluacion.descripcion}</p>
        )}

        <ul className="mt-5 space-y-2 text-sm text-luwi-profundo">
          <li className="flex items-center gap-2">
            <ClockIcon className="h-4 w-4 text-luwi-medio" />
            {total} preguntas de selección múltiple, una a la vez.
          </li>
          <li>• Tienes un solo intento y debes responder todas las preguntas.</li>
          <li>• Puedes volver a preguntas anteriores antes de enviar.</li>
          <li>• No es un examen para aprobar: sirve para saber qué reforzar en tu capacitación.</li>
        </ul>

        {error && (
          <div className="mt-5">
            <ErrorBanner>{error}</ErrorBanner>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <ActionButton to="/inicio">Ahora no</ActionButton>
          <ActionButton variant="primary" onClick={empezar} disabled={iniciando || estado?.procesoSuspendido}>
            {iniciando ? "Cargando…" : e === "EN_CURSO" ? "Continuar evaluación" : "Comenzar evaluación"}
          </ActionButton>
        </div>
      </Tarjeta>
    </div>
  );
}
