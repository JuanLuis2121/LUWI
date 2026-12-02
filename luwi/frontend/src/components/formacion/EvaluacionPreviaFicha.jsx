import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../Icon";
import ConfirmModal from "../ConfirmModal";
import { ActionButton } from "../AdminUI";
import { ErrorBanner } from "../FormControls";
import { useToast } from "../ui/toast";
import {
  agregarPreguntaPrevia,
  cerrarEvaluacionPrevia,
  editarPreguntaPrevia,
  eliminarPreguntaPrevia,
  generarEvaluacionPrevia,
  getEvaluacionPrevia,
  habilitarEvaluacionPrevia,
} from "../../services/evaluacionPreviaService";

function SparkIcon({ className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />
    </svg>
  );
}

const ESTADO_META = {
  SIN_EVALUACION: {
    label: "Sin evaluación",
    cls: "bg-luwi-panel text-luwi-texto ring-luwi-linea",
    dot: "bg-luwi-texto/50",
  },
  BORRADOR: {
    label: "En borrador",
    cls: "bg-luwi-antique text-luwi-fawn-deep ring-luwi-fawn/45",
    dot: "bg-luwi-fawn-deep",
  },
  HABILITADA: {
    label: "Habilitada",
    cls: "bg-luwi-cristal text-luwi-medio ring-luwi-medio/25",
    dot: "bg-luwi-medio",
  },
  CERRADA: {
    label: "Completada",
    cls: "bg-luwi-antique text-luwi-profundo ring-luwi-fawn/55",
    dot: "bg-luwi-profundo",
  },
};

const NIVEL_META = {
  DOMINA: { label: "Domina", cls: "bg-luwi-cristal text-luwi-medio ring-luwi-medio/25" },
  PARCIAL: { label: "Parcial", cls: "bg-luwi-antique text-luwi-fawn-deep ring-luwi-fawn/45" },
  BRECHA: { label: "Brecha", cls: "bg-red-50 text-red-700 ring-red-200" },
};

function formatoFecha(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-DO", { day: "numeric", month: "short", year: "numeric" });
}

function OrigenBadge({ origen }) {
  if (!origen) return null;
  const esIA = origen === "IA";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
        esIA
          ? "bg-luwi-cristal text-luwi-medio ring-luwi-medio/25"
          : "bg-luwi-antique text-luwi-fawn-deep ring-luwi-fawn/45"
      }`}
    >
      <SparkIcon className="h-3 w-3" />
      {esIA ? "Generada con IA" : origen === "REGLAS" ? "Respaldo · Banco de preguntas" : "Manual"}
    </span>
  );
}

function EditorPregunta({ inicial, competencias, guardando, onGuardar, onCancelar }) {
  const [enunciado, setEnunciado] = useState(inicial?.pregunta ?? "");
  const [competencia, setCompetencia] = useState(
    String(inicial?.competencia?._id ?? inicial?.competencia ?? competencias[0]?._id ?? "")
  );
  const [opciones, setOpciones] = useState(
    inicial?.opciones?.length >= 2 ? [...inicial.opciones] : ["", "", "", ""]
  );
  const [correcta, setCorrecta] = useState(inicial?.respuestaCorrecta ?? "");
  const [error, setError] = useState("");

  function cambiarOpcion(idx, val) {
    setOpciones((prev) => {
      const ant = prev[idx];
      const next = prev.map((o, i) => (i === idx ? val : o));
      if (correcta && correcta === ant) setCorrecta(val);
      return next;
    });
  }

  function agregarOpcion() {
    if (opciones.length < 6) setOpciones((p) => [...p, ""]);
  }

  function quitarOpcion(idx) {
    if (opciones.length <= 2) return;
    setOpciones((prev) => {
      const del = prev[idx];
      if (correcta === del) setCorrecta("");
      return prev.filter((_, i) => i !== idx);
    });
  }

  function enviar(e) {
    e.preventDefault();
    setError("");
    const texto = enunciado.trim();
    if (texto.length < 3) {
      setError("El enunciado debe tener al menos 3 caracteres.");
      return;
    }
    if (!competencia) {
      setError("Selecciona la competencia que mide esta pregunta.");
      return;
    }
    const limpias = opciones.map((o) => o.trim()).filter(Boolean);
    if (limpias.length < 2) {
      setError("Incluye al menos 2 opciones.");
      return;
    }
    if (new Set(limpias.map((o) => o.toLowerCase())).size !== limpias.length) {
      setError("Las opciones no pueden repetirse.");
      return;
    }
    const resp = correcta.trim();
    if (!resp || !limpias.includes(resp)) {
      setError("Marca cuál de las opciones es la respuesta correcta.");
      return;
    }

    onGuardar({
      pregunta: texto,
      tipo: "SELECCION_MULTIPLE",
      opciones: limpias,
      respuestaCorrecta: resp,
      competencia,
    });
  }

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-2xl border border-luwi-medio/30 bg-luwi-panel/80 p-4">
      <ErrorBanner>{error}</ErrorBanner>

      <div>
        <label className="mb-1 block text-xs font-semibold text-luwi-profundo">Enunciado</label>
        <textarea
          rows={2}
          disabled={guardando}
          value={enunciado}
          onChange={(e) => setEnunciado(e.target.value)}
          placeholder="Escribe el enunciado de la pregunta…"
          className="w-full rounded-xl border border-admin-line bg-white px-3 py-2 text-sm text-luwi-profundo outline-none focus:border-luwi-medio focus:ring-4 focus:ring-luwi-medio/15"
        />
      </div>

      {competencias.length > 0 && (
        <div>
          <label className="mb-1 block text-xs font-semibold text-luwi-profundo">Competencia evaluada</label>
          <select
            disabled={guardando}
            value={competencia}
            onChange={(e) => setCompetencia(e.target.value)}
            className="h-10 w-full rounded-xl border border-admin-line bg-white px-3 text-sm text-luwi-profundo outline-none focus:border-luwi-medio"
          >
            <option value="">Selecciona una competencia…</option>
            {competencias.map((c) => (
              <option key={c._id} value={c._id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-luwi-profundo">Opciones (marca la correcta)</span>
          {opciones.length < 6 && (
            <button
              type="button"
              disabled={guardando}
              onClick={agregarOpcion}
              className="text-xs font-bold text-luwi-medio hover:underline"
            >
              + Agregar opción
            </button>
          )}
        </div>
        {opciones.map((op, i) => {
          const limpia = op.trim();
          const esCorrecta = Boolean(limpia) && correcta === op;
          return (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name={`resp-prev-${inicial?._id ?? "nueva"}`}
                aria-label={`Marcar opción ${i + 1} como correcta`}
                disabled={guardando || !limpia}
                checked={esCorrecta}
                onChange={() => setCorrecta(op)}
                className="h-4 w-4 shrink-0 accent-luwi-medio"
              />
              <input
                type="text"
                disabled={guardando}
                value={op}
                onChange={(e) => cambiarOpcion(i, e.target.value)}
                placeholder={`Opción ${i + 1}`}
                className={`h-9 min-w-0 flex-1 rounded-xl border px-3 text-sm outline-none ${
                  esCorrecta
                    ? "border-luwi-medio bg-luwi-cristal/60 font-medium text-luwi-profundo"
                    : "border-admin-line bg-white text-luwi-profundo focus:border-luwi-medio"
                }`}
              />
              {opciones.length > 2 && (
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => quitarOpcion(i)}
                  aria-label={`Quitar opción ${i + 1}`}
                  className="rounded-lg p-1.5 text-luwi-muted hover:bg-red-50 hover:text-red-600"
                >
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <ActionButton size="sm" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </ActionButton>
        <ActionButton size="sm" type="submit" variant="primary" disabled={guardando}>
          <Icon name="check" className="h-3.5 w-3.5" />
          {guardando ? "Guardando…" : inicial?._id ? "Guardar pregunta" : "Agregar pregunta"}
        </ActionButton>
      </div>
    </form>
  );
}

/**
 * FE-7 · Evaluación previa en la ficha del postulante (RR. HH.).
 * Estados: SIN_EVALUACION | BORRADOR | HABILITADA | CERRADA (Completada).
 */
export default function EvaluacionPreviaFicha({ procesoId, procesoActivo = true, onDatos }) {
  const toast = useToast();
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [avisos, setAvisos] = useState([]);

  const [generando, setGenerando] = useState(false);
  const [habilitando, setHabilitando] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [agregando, setAgregando] = useState(false);
  const [guardandoPregunta, setGuardandoPregunta] = useState(false);
  const [aEliminar, setAEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [confirmarCerrar, setConfirmarCerrar] = useState(false);
  const [verPreguntasHabilitadas, setVerPreguntasHabilitadas] = useState(false);

  const onDatosRef = useRef(onDatos);
  useEffect(() => {
    onDatosRef.current = onDatos;
  });

  const cargar = useCallback(async () => {
    if (!procesoId) return;
    setCargando(true);
    setError("");
    try {
      const data = await getEvaluacionPrevia(procesoId);
      setDatos(data);
      onDatosRef.current?.(data);
    } catch (err) {
      setError(err.message || "No se pudo consultar la evaluación previa.");
    } finally {
      setCargando(false);
    }
  }, [procesoId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const estado = datos?.estado ?? "SIN_EVALUACION";
  const evaluacion = datos?.evaluacion ?? null;
  const resultado = datos?.resultado ?? null;
  const intento = datos?.intento ?? null;
  const preguntas = evaluacion?.preguntas ?? [];

  // Competencias disponibles para el editor (desde competenciasDelPuesto o extraídas de las preguntas)
  const competenciasDisponibles = useMemo(() => {
    const mapa = new Map();
    for (const c of datos?.competenciasDelPuesto ?? []) {
      mapa.set(String(c._id), { _id: String(c._id), nombre: c.nombre });
    }
    for (const p of preguntas) {
      const id = String(p.competencia?._id ?? p.competencia ?? "");
      if (id && !mapa.has(id)) {
        mapa.set(id, { _id: id, nombre: p.competencia?.nombre ?? "Competencia" });
      }
    }
    return [...mapa.values()];
  }, [datos?.competenciasDelPuesto, preguntas]);

  // Agrupar preguntas por competencia (FE-7.2)
  const grupos = useMemo(() => {
    const mapa = new Map();
    for (const p of preguntas) {
      const id = String(p.competencia?._id ?? p.competencia ?? "sin-comp");
      const nombre = p.competencia?.nombre ?? "General";
      if (!mapa.has(id)) mapa.set(id, { id, nombre, preguntas: [] });
      mapa.get(id).preguntas.push(p);
    }
    return [...mapa.values()];
  }, [preguntas]);

  async function manejarGenerar(regenerar = false) {
    setGenerando(true);
    setError("");
    setAvisos([]);
    try {
      const res = await generarEvaluacionPrevia(procesoId, { regenerar });
      setAvisos(res.avisos ?? []);
      toast({
        variant: "success",
        title: regenerar ? "Evaluación regenerada" : "Evaluación previa generada",
        description: res.message,
      });
      setEditandoId(null);
      setAgregando(false);
      await cargar();
    } catch (err) {
      setError(err.message || "No se pudo generar la evaluación previa.");
    } finally {
      setGenerando(false);
    }
  }

  async function manejarGuardarEdicion(preguntaId, payload) {
    setGuardandoPregunta(true);
    setError("");
    try {
      await editarPreguntaPrevia(procesoId, preguntaId, payload);
      setEditandoId(null);
      toast({ variant: "success", title: "Pregunta actualizada" });
      await cargar();
    } catch (err) {
      setError(err.message || "No se pudo actualizar la pregunta.");
    } finally {
      setGuardandoPregunta(false);
    }
  }

  async function manejarAgregarPregunta(payload) {
    setGuardandoPregunta(true);
    setError("");
    try {
      await agregarPreguntaPrevia(procesoId, payload);
      setAgregando(false);
      toast({ variant: "success", title: "Pregunta agregada al borrador" });
      await cargar();
    } catch (err) {
      setError(err.message || "No se pudo agregar la pregunta.");
    } finally {
      setGuardandoPregunta(false);
    }
  }

  async function confirmarEliminarPregunta() {
    if (!aEliminar) return;
    setEliminando(true);
    try {
      await eliminarPreguntaPrevia(procesoId, aEliminar._id);
      if (editandoId === aEliminar._id) setEditandoId(null);
      setAEliminar(null);
      toast({ variant: "success", title: "Pregunta eliminada" });
      await cargar();
    } catch (err) {
      toast({ variant: "error", title: "No se pudo eliminar", description: err.message });
    } finally {
      setEliminando(false);
    }
  }

  async function manejarHabilitar() {
    setHabilitando(true);
    setError("");
    try {
      const res = await habilitarEvaluacionPrevia(procesoId);
      setAvisos(res.avisos ?? []);
      toast({
        variant: "success",
        title: "Evaluación habilitada",
        description: res.message,
      });
      await cargar();
    } catch (err) {
      setError(err.message || "No se pudo habilitar la evaluación.");
    } finally {
      setHabilitando(false);
    }
  }

  async function manejarCerrar() {
    setCerrando(true);
    setError("");
    try {
      const res = await cerrarEvaluacionPrevia(procesoId);
      setConfirmarCerrar(false);
      toast({ variant: "success", title: res.message });
      await cargar();
    } catch (err) {
      setError(err.message || "No se pudo cerrar la evaluación.");
      setConfirmarCerrar(false);
    } finally {
      setCerrando(false);
    }
  }

  const estadoVisual =
    estado === "CERRADA" && !resultado
      ? { label: "Cerrada sin responder", cls: "bg-luwi-panel text-luwi-texto ring-luwi-linea", dot: "bg-luwi-texto/50" }
      : ESTADO_META[estado] ?? ESTADO_META.SIN_EVALUACION;

  return (
    <section
      aria-labelledby="evaluacion-previa-titulo"
      className="rounded-3xl border border-luwi-linea bg-white p-5 shadow-[0_14px_38px_-22px_rgba(17,22,82,0.16)] sm:p-7"
    >
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-colonial-btn text-white shadow-sm">
            <SparkIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-luwi-fawn-deep">
              Diagnóstico inicial · IA + RR. HH.
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h2 id="evaluacion-previa-titulo" className="text-xl font-extrabold text-luwi-profundo">
                Evaluación previa
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${estadoVisual.cls}`}
              >
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${estadoVisual.dot}`} />
                {estadoVisual.label}
              </span>
              {evaluacion?.origen && <OrigenBadge origen={evaluacion.origen} />}
            </div>
            <p className="mt-0.5 text-xs text-luwi-texto">
              Mide el dominio inicial del postulante por competencia antes de proponer su capacitación personalizada.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {error && <ErrorBanner>{error}</ErrorBanner>}

        {avisos.length > 0 && (
          <div className="rounded-2xl border border-luwi-fawn/45 bg-luwi-antique/60 px-4 py-3 text-xs text-luwi-profundo">
            {avisos.map((a, i) => (
              <p key={i} className="font-medium">
                {a}
              </p>
            ))}
          </div>
        )}

        {cargando ? (
          <div className="space-y-3" role="status" aria-label="Cargando evaluación previa">
            <div className="h-20 animate-pulse rounded-2xl bg-luwi-antique/50" />
            <div className="h-28 animate-pulse rounded-2xl bg-luwi-antique/35" />
          </div>
        ) : generando ? (
          <div
            role="status"
            className="flex flex-col items-center justify-center rounded-2xl border border-luwi-medio/25 bg-luwi-cristal/40 px-6 py-10 text-center"
          >
            <span className="flex h-12 w-12 animate-pulse items-center justify-center rounded-2xl bg-colonial-btn text-white">
              <SparkIcon className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-extrabold text-luwi-profundo">
              Generando evaluación previa con IA…
            </p>
            <p className="mt-1 max-w-md text-xs text-luwi-texto">
              Estamos diseñando preguntas para cada competencia del puesto. Si la IA tarda más de lo esperado, el sistema aplicará automáticamente el respaldo del banco de preguntas.
            </p>
          </div>
        ) : estado === "SIN_EVALUACION" || (estado === "CERRADA" && !resultado) ? (
          /* Estado 1: Sin evaluación (o cerrada sin responder) */
          <div className="rounded-2xl border-2 border-dashed border-luwi-linea bg-luwi-panel/70 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-luwi-profundo">
                  {estado === "CERRADA"
                    ? "La evaluación anterior fue cerrada sin respuestas"
                    : "Este postulante todavía no tiene evaluación previa"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-luwi-texto">
                  Genera el examen a partir de las competencias del puesto. Quedará en <strong>borrador</strong> para que puedas revisar y editar cada pregunta antes de habilitarla al postulante.
                </p>
                {(datos?.competenciasDelPuesto ?? []).length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {datos.competenciasDelPuesto.map((c) => (
                      <span
                        key={c._id}
                        className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-luwi-profundo ring-1 ring-inset ring-luwi-linea"
                      >
                        {c.nombre}
                      </span>
                    ))}
                  </div>
                ) : (
                  datos?.puesto?._id && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <span>Este puesto aún no tiene competencias asignadas.</span>
                      <Link
                        to={`/dashboard/puestos/${datos.puesto._id}/editar`}
                        className="font-bold text-luwi-medio underline hover:text-luwi-profundo"
                      >
                        Agregar competencias al puesto →
                      </Link>
                    </div>
                  )
                )}
              </div>

              <ActionButton
                variant="primary"
                disabled={!procesoActivo || generando}
                onClick={() => manejarGenerar(false)}
              >
                <SparkIcon className="h-4 w-4" />
                Generar evaluación con IA
              </ActionButton>
            </div>
          </div>
        ) : estado === "BORRADOR" ? (
          /* Estado 2: Borrador — Preguntas agrupadas por competencia, editables + Habilitar */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-luwi-fawn/45 bg-luwi-antique/45 px-4 py-3.5">
              <div className="text-xs text-luwi-profundo">
                <p className="font-bold">
                  Revisión pendiente · {preguntas.length} {preguntas.length === 1 ? "pregunta" : "preguntas"} en{" "}
                  {grupos.length} {grupos.length === 1 ? "competencia" : "competencias"}
                </p>
                <p className="mt-0.5 text-luwi-texto">
                  Revisa o edita las preguntas antes de habilitarla. El postulante no la verá hasta que pulses “Habilitar al postulante”.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ActionButton
                  size="sm"
                  disabled={generando || habilitando || cerrando}
                  onClick={() => manejarGenerar(true)}
                  title="Volver a generar preguntas"
                >
                  Regenerar
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="danger"
                  disabled={generando || habilitando || cerrando}
                  onClick={() => setConfirmarCerrar(true)}
                >
                  Descartar
                </ActionButton>
                <ActionButton
                  variant="primary"
                  disabled={!procesoActivo || preguntas.length === 0 || habilitando || generando}
                  onClick={manejarHabilitar}
                >
                  <Icon name="send" className="h-4 w-4" />
                  {habilitando ? "Habilitando…" : "Habilitar al postulante"}
                </ActionButton>
              </div>
            </div>

            {/* Agregar pregunta manual */}
            {agregando ? (
              <EditorPregunta
                competencias={competenciasDisponibles}
                guardando={guardandoPregunta}
                onGuardar={manejarAgregarPregunta}
                onCancelar={() => setAgregando(false)}
              />
            ) : (
              <div className="flex justify-end">
                <ActionButton size="sm" onClick={() => { setEditandoId(null); setAgregando(true); }}>
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  Agregar pregunta manual
                </ActionButton>
              </div>
            )}

            {/* Grupos por competencia */}
            <div className="space-y-4">
              {grupos.map((g) => (
                <div key={g.id} className="overflow-hidden rounded-2xl border border-luwi-linea bg-white">
                  <div className="flex items-center justify-between gap-2 border-b border-luwi-linea bg-luwi-panel px-4 py-2.5">
                    <h3 className="text-sm font-extrabold text-luwi-profundo">{g.nombre}</h3>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-luwi-medio ring-1 ring-inset ring-luwi-linea">
                      {g.preguntas.length} {g.preguntas.length === 1 ? "pregunta" : "preguntas"}
                    </span>
                  </div>

                  <ol className="divide-y divide-luwi-linea/70">
                    {g.preguntas.map((p, idx) => (
                      <li key={p._id} className="p-4">
                        {editandoId === p._id ? (
                          <EditorPregunta
                            inicial={p}
                            competencias={competenciasDisponibles}
                            guardando={guardandoPregunta}
                            onGuardar={(payload) => manejarGuardarEdicion(p._id, payload)}
                            onCancelar={() => setEditandoId(null)}
                          />
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm font-bold text-luwi-profundo">
                                <span className="mr-1.5 text-luwi-medio">{idx + 1}.</span>
                                {p.pregunta}
                              </p>
                              <div className="flex shrink-0 items-center gap-1.5">
                                <ActionButton
                                  size="sm"
                                  variant="edit"
                                  onClick={() => { setAgregando(false); setEditandoId(p._id); }}
                                  aria-label="Editar pregunta"
                                  title="Editar pregunta"
                                >
                                  <Icon name="pencil" className="h-3.5 w-3.5" />
                                </ActionButton>
                                <ActionButton
                                  size="sm"
                                  variant="danger"
                                  onClick={() => setAEliminar(p)}
                                  aria-label="Eliminar pregunta"
                                  title="Eliminar pregunta"
                                >
                                  <Icon name="trash" className="h-3.5 w-3.5" />
                                </ActionButton>
                              </div>
                            </div>

                            <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                              {(p.opciones ?? []).map((op) => {
                                const esOk = op === p.respuestaCorrecta;
                                return (
                                  <li
                                    key={op}
                                    className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                                      esOk
                                        ? "border-luwi-medio/40 bg-luwi-cristal/70 font-bold text-luwi-profundo"
                                        : "border-luwi-linea bg-luwi-panel/70 text-luwi-texto"
                                    }`}
                                  >
                                    <span
                                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                                        esOk ? "bg-luwi-medio text-white" : "bg-white ring-1 ring-admin-line"
                                      }`}
                                    >
                                      {esOk ? "✓" : ""}
                                    </span>
                                    <span className="break-words">{op}</span>
                                  </li>
                                );
                              })}
                            </ul>
                          </>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        ) : estado === "HABILITADA" ? (
          /* Estado 3: Habilitada — Esperando al postulante */
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-luwi-medio/25 bg-luwi-cristal/45 p-5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-luwi-profundo">
                  {intento?.estado === "EN_CURSO"
                    ? "El postulante está respondiendo la evaluación en este momento"
                    : "Evaluación habilitada · El postulante ya puede tomarla"}
                </p>
                <p className="mt-1 text-xs text-luwi-texto">
                  {preguntas.length} preguntas distribuidas en {grupos.length}{" "}
                  {grupos.length === 1 ? "competencia" : "competencias"}. Cuando el postulante envíe sus respuestas, aquí aparecerán sus resultados por competencia y podrás generar la propuesta de capacitación.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ActionButton size="sm" onClick={() => setVerPreguntasHabilitadas((v) => !v)}>
                  <Icon name="eye" className="h-3.5 w-3.5" />
                  {verPreguntasHabilitadas ? "Ocultar preguntas" : "Ver preguntas"}
                </ActionButton>
                {intento?.estado !== "EN_CURSO" && (
                  <ActionButton size="sm" variant="danger" disabled={cerrando} onClick={() => setConfirmarCerrar(true)}>
                    Cerrar evaluación
                  </ActionButton>
                )}
              </div>
            </div>

            {verPreguntasHabilitadas && (
              <div className="space-y-3">
                {grupos.map((g) => (
                  <div key={g.id} className="rounded-2xl border border-luwi-linea bg-luwi-panel/60 p-4">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-luwi-fawn-deep">{g.nombre}</p>
                    <ol className="mt-2 space-y-1.5 text-xs text-luwi-profundo">
                      {g.preguntas.map((p, i) => (
                        <li key={p._id}>
                          <strong>{i + 1}.</strong> {p.pregunta}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Estado 4: Completada (CERRADA con resultado) */
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-luwi-linea bg-luwi-panel p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-luwi-texto">Calificación global</p>
                <p className="mt-1 text-2xl font-extrabold text-luwi-profundo">{resultado?.calificacion ?? 0}%</p>
              </div>
              <div className="rounded-2xl border border-luwi-linea bg-luwi-panel p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-luwi-texto">Competencias con brecha / parcial</p>
                <p className="mt-1 text-2xl font-extrabold text-luwi-medio">
                  {resultado?.brechas?.length ?? 0}
                  <span className="text-sm font-semibold text-luwi-texto">
                    {" "}
                    / {resultado?.resultadoPorCompetencia?.length ?? 0}
                  </span>
                </p>
              </div>
              <div className="rounded-2xl border border-luwi-linea bg-luwi-panel p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-luwi-texto">Fecha de envío</p>
                <p className="mt-1 text-lg font-extrabold text-luwi-profundo">{formatoFecha(resultado?.fecha)}</p>
              </div>
            </div>

            {resultado?.resumen && (
              <div className="rounded-2xl border border-luwi-fawn/45 bg-luwi-antique/55 p-4 text-xs leading-relaxed text-luwi-profundo">
                <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-luwi-fawn-deep">
                  Diagnóstico y resumen
                </p>
                <p>{resultado.resumen}</p>
              </div>
            )}

            {(resultado?.resultadoPorCompetencia ?? []).length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-luwi-linea">
                <table className="w-full text-left text-sm text-luwi-profundo">
                  <thead className="border-b border-luwi-linea bg-luwi-panel text-[11px] uppercase tracking-[0.1em] text-luwi-texto/75">
                    <tr>
                      <th className="px-4 py-2.5 font-bold">Competencia</th>
                      <th className="px-4 py-2.5 font-bold">Aciertos</th>
                      <th className="px-4 py-2.5 font-bold">Dominio</th>
                      <th className="px-4 py-2.5 font-bold">Nivel</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luwi-linea/70">
                    {resultado.resultadoPorCompetencia.map((r) => {
                      const nv = NIVEL_META[r.nivel] ?? NIVEL_META.PARCIAL;
                      return (
                        <tr key={r.competencia}>
                          <td className="px-4 py-3 font-semibold">{r.nombre}</td>
                          <td className="px-4 py-3 text-xs text-luwi-texto">
                            {r.correctas}/{r.total}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-24 overflow-hidden rounded-full bg-luwi-antique">
                                <div
                                  className="h-full rounded-full bg-colonial-progress"
                                  style={{ width: `${Math.min(100, Math.max(0, r.porcentaje ?? 0))}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold">{r.porcentaje ?? 0}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${nv.cls}`}
                            >
                              {nv.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        open={!!aEliminar}
        title="Eliminar pregunta"
        message={aEliminar ? `¿Eliminar la pregunta "${aEliminar.pregunta}" del borrador?` : ""}
        confirmLabel="Eliminar"
        loadingLabel="Eliminando…"
        loading={eliminando}
        onConfirm={confirmarEliminarPregunta}
        onCancel={() => setAEliminar(null)}
      />

      <ConfirmModal
        open={confirmarCerrar}
        title={estado === "BORRADOR" ? "Descartar borrador" : "Cerrar evaluación"}
        message={
          estado === "BORRADOR"
            ? "¿Descartar este borrador de evaluación previa? Podrás generar uno nuevo cuando quieras."
            : "¿Cerrar la evaluación habilitada? El postulante dejará de verla y podrás generar una nueva."
        }
        confirmLabel={estado === "BORRADOR" ? "Descartar" : "Cerrar evaluación"}
        loadingLabel="Procesando…"
        loading={cerrando}
        onConfirm={manejarCerrar}
        onCancel={() => setConfirmarCerrar(false)}
      />
    </section>
  );
}
