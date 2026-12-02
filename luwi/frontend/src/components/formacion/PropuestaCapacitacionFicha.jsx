import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon from "../Icon";
import ConfirmModal from "../ConfirmModal";
import { ActionButton } from "../AdminUI";
import { ErrorBanner } from "../FormControls";
import { ClockIcon } from "../dashboard/icons";
import { formatoHoras } from "../cursos/EstadoCurso";
import { useToast } from "../ui/toast";
import { getCursos } from "../../services/cursosService";
import {
  aprobarPropuesta,
  descartarPropuesta,
  editarPropuesta,
  generarPropuesta,
  getPropuesta,
} from "../../services/propuestaService";

function SparkIcon({ className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />
    </svg>
  );
}

function formatoFecha(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-DO", { day: "numeric", month: "short", year: "numeric" });
}

function idCurso(item) {
  return String(item?.curso?._id ?? item?.curso?.id ?? item?.curso ?? "");
}

/**
 * FE-10 · Propuesta de capacitación personalizada en la ficha del postulante.
 * Permite generar (IA o respaldo por reglas), reordenar, quitar o añadir cursos y pulsar "Aprobar y asignar".
 */
export default function PropuestaCapacitacionFicha({
  procesoId,
  procesoActivo = true,
  evaluacionPreviaKey,
  onAprobada,
  onDatos,
}) {
  const toast = useToast();
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [avisos, setAvisos] = useState([]);

  // Lista editable local mientras la propuesta está en estado PROPUESTA
  const [listaEditable, setListaEditable] = useState([]);
  const [modificada, setModificada] = useState(false);

  // Catálogo opcional para agregar cursos publicados manualmente
  const [catalogo, setCatalogo] = useState([]);
  const [cursoAgregar, setCursoAgregar] = useState("");

  // Acciones en progreso
  const [generando, setGenerando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aprobando, setAprobando] = useState(false);
  const [descartando, setDescartando] = useState(false);
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);

  const onDatosRef = useRef(onDatos);
  useEffect(() => {
    onDatosRef.current = onDatos;
  });

  const cargar = useCallback(async () => {
    if (!procesoId) return;
    setCargando(true);
    setError("");
    try {
      const data = await getPropuesta(procesoId);
      setDatos(data);
      onDatosRef.current?.(data);
      const cursosProp = data?.propuesta?.cursos ?? [];
      setListaEditable(cursosProp);
      setModificada(false);
    } catch (err) {
      setError(err.message || "No se pudo consultar la propuesta de capacitación.");
    } finally {
      setCargando(false);
    }
  }, [procesoId]);

  useEffect(() => {
    cargar();
  }, [cargar, evaluacionPreviaKey]);

  const propuesta = datos?.propuesta ?? null;
  const brechas = datos?.brechas ?? [];
  const evaluacionEnviada = Boolean(datos?.evaluacionEnviada);
  const esPendiente = propuesta?.estado === "PROPUESTA";

  // Cargar cursos publicados del catálogo solo cuando hay una propuesta editable
  useEffect(() => {
    if (!esPendiente) return;
    let active = true;
    getCursos({ estado: "PUBLICADO" })
      .then((lista) => active && setCatalogo(lista ?? []))
      .catch(() => active && setCatalogo([]));
    return () => {
      active = false;
    };
  }, [esPendiente]);

  const cursosDisponiblesAgregar = useMemo(() => {
    const yaIncluidos = new Set(listaEditable.map(idCurso));
    return catalogo.filter((c) => !yaIncluidos.has(String(c._id)));
  }, [catalogo, listaEditable]);

  const duracionEditable = useMemo(
    () =>
      Math.round(
        listaEditable.reduce((acc, item) => acc + (Number(item?.curso?.duracionHoras) || 0), 0) * 100
      ) / 100,
    [listaEditable]
  );

  function moverCurso(indice, delta) {
    const destino = indice + delta;
    if (destino < 0 || destino >= listaEditable.length) return;
    setListaEditable((prev) => {
      const copia = [...prev];
      const [movido] = copia.splice(indice, 1);
      copia.splice(destino, 0, movido);
      return copia;
    });
    setModificada(true);
  }

  function quitarCurso(indice) {
    if (listaEditable.length <= 1) {
      toast({
        variant: "info",
        title: "Debe quedar al menos un curso",
        description: "Si prefieres empezar de cero, puedes descartar la propuesta.",
      });
      return;
    }
    setListaEditable((prev) => prev.filter((_, i) => i !== indice));
    setModificada(true);
  }

  function cambiarMotivo(indice, motivo) {
    setListaEditable((prev) => prev.map((item, i) => (i === indice ? { ...item, motivo } : item)));
    setModificada(true);
  }

  function agregarCursoManual() {
    if (!cursoAgregar) return;
    const encontrado = catalogo.find((c) => String(c._id) === cursoAgregar);
    if (!encontrado) return;
    setListaEditable((prev) => [
      ...prev,
      {
        curso: {
          _id: encontrado._id,
          titulo: encontrado.titulo,
          descripcion: encontrado.descripcion,
          nivel: encontrado.nivel,
          duracionHoras: encontrado.duracionHoras,
          estado: encontrado.estado,
        },
        orden: prev.length + 1,
        competencias: [],
        motivo: "Agregado por Recursos Humanos.",
      },
    ]);
    setCursoAgregar("");
    setModificada(true);
  }

  async function manejarGenerar(regenerar = false) {
    setGenerando(true);
    setError("");
    setAvisos([]);
    try {
      const res = await generarPropuesta(procesoId, { regenerar });
      setAvisos(res.avisos ?? []);
      toast({
        variant: "success",
        title: regenerar ? "Propuesta regenerada" : "Propuesta generada",
        description: res.message,
      });
      await cargar();
    } catch (err) {
      setError(err.message || "No se pudo generar la propuesta de capacitación.");
    } finally {
      setGenerando(false);
    }
  }

  async function guardarCambiosLista() {
    const payload = listaEditable.map((item) => ({
      curso: idCurso(item),
      motivo: (item.motivo ?? "").trim() || undefined,
    }));
    const res = await editarPropuesta(procesoId, payload);
    setListaEditable(res.data?.cursos ?? []);
    setModificada(false);
    setDatos((prev) => {
      const next = prev ? { ...prev, propuesta: res.data } : prev;
      if (next) onDatosRef.current?.(next);
      return next;
    });
    return res.data;
  }

  async function manejarGuardarSolo() {
    setGuardando(true);
    setError("");
    try {
      await guardarCambiosLista();
      toast({ variant: "success", title: "Orden y cursos actualizados" });
    } catch (err) {
      setError(err.message || "No se pudieron guardar los cambios.");
    } finally {
      setGuardando(false);
    }
  }

  async function manejarAprobar() {
    setAprobando(true);
    setError("");
    try {
      if (modificada) {
        await guardarCambiosLista();
      }
      const res = await aprobarPropuesta(procesoId, { habilitarPrimero: true });
      toast({
        variant: "success",
        title: "Capacitación aprobada y asignada",
        description: res.message,
      });
      await cargar();
      onAprobada?.(res.data);
    } catch (err) {
      setError(err.message || "No se pudo aprobar y asignar la propuesta.");
    } finally {
      setAprobando(false);
    }
  }

  async function manejarDescartar() {
    setDescartando(true);
    setError("");
    try {
      const res = await descartarPropuesta(procesoId);
      setConfirmarDescarte(false);
      toast({ variant: "success", title: res.message });
      await cargar();
    } catch (err) {
      setError(err.message || "No se pudo descartar la propuesta.");
      setConfirmarDescarte(false);
    } finally {
      setDescartando(false);
    }
  }

  // Si aún no hay evaluación enviada ni propuesta previa, mantenemos la ficha limpia
  if (!cargando && !evaluacionEnviada && !propuesta) {
    return (
      <section
        aria-labelledby="propuesta-cap-titulo"
        className="rounded-3xl border border-luwi-linea bg-white p-5 shadow-[0_14px_38px_-22px_rgba(17,22,82,0.14)] sm:p-7"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-luwi-antique text-luwi-fawn-deep">
            <SparkIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-luwi-fawn-deep">
              Capacitación personalizada · IA + RR. HH.
            </p>
            <h2 id="propuesta-cap-titulo" className="text-xl font-extrabold text-luwi-profundo">
              Propuesta de capacitación
            </h2>
            <p className="mt-1 text-xs text-luwi-texto">
              Cuando el postulante complete la evaluación previa, aquí podrás generar la propuesta personalizada de cursos según sus brechas y aprobarla con un clic.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const ocupado = generando || guardando || aprobando || descartando;

  return (
    <section
      aria-labelledby="propuesta-cap-titulo"
      className="rounded-3xl border border-luwi-linea bg-white p-5 shadow-[0_14px_38px_-22px_rgba(17,22,82,0.16)] sm:p-7"
    >
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-colonial-fawn text-luwi-profundo shadow-sm">
            <SparkIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-luwi-fawn-deep">
              Capacitación personalizada · IA + RR. HH.
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h2 id="propuesta-cap-titulo" className="text-xl font-extrabold text-luwi-profundo">
                Propuesta de capacitación
              </h2>

              {propuesta?.estado === "PROPUESTA" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-luwi-antique px-2.5 py-1 text-xs font-bold text-luwi-fawn-deep ring-1 ring-inset ring-luwi-fawn/45">
                  Pendiente de aprobación
                </span>
              )}
              {propuesta?.estado === "APROBADA" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-luwi-cristal px-2.5 py-1 text-xs font-bold text-luwi-medio ring-1 ring-inset ring-luwi-medio/25">
                  Aprobada y asignada
                </span>
              )}
              {propuesta?.estado === "DESCARTADA" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-luwi-panel px-2.5 py-1 text-xs font-semibold text-luwi-texto ring-1 ring-inset ring-luwi-linea">
                  Descartada
                </span>
              )}

              {/* Etiqueta obligatoria FE-10 cuando viene del respaldo por reglas */}
              {propuesta?.origen === "REGLAS" && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  <Icon name="alert" className="h-3.5 w-3.5" />
                  Generada por respaldo de reglas
                </span>
              )}
              {propuesta?.origen === "IA" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-luwi-cristal px-2.5 py-1 text-[11px] font-bold text-luwi-medio ring-1 ring-inset ring-luwi-medio/25">
                  <SparkIcon className="h-3 w-3" />
                  Generada con IA
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-luwi-texto">
              Revisa los cursos sugeridos para cubrir las brechas detectadas, ajusta el orden o quita los que no apliquen y aprueba para asignar la capacitación.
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
          <div className="space-y-3" role="status" aria-label="Cargando propuesta de capacitación">
            <div className="h-24 animate-pulse rounded-2xl bg-luwi-antique/50" />
            <div className="h-24 animate-pulse rounded-2xl bg-luwi-antique/35" />
          </div>
        ) : generando ? (
          <div
            role="status"
            className="flex flex-col items-center justify-center rounded-2xl border border-luwi-fawn/40 bg-luwi-antique/45 px-6 py-10 text-center"
          >
            <span className="flex h-12 w-12 animate-pulse items-center justify-center rounded-2xl bg-colonial-fawn text-luwi-profundo">
              <SparkIcon className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-extrabold text-luwi-profundo">
              Preparando propuesta de capacitación…
            </p>
            <p className="mt-1 max-w-md text-xs text-luwi-texto">
              Seleccionando los cursos publicados del catálogo que mejor cubren las competencias con brecha o dominio parcial.
            </p>
          </div>
        ) : brechas.length === 0 && !propuesta ? (
          <div className="rounded-2xl border border-luwi-medio/25 bg-luwi-cristal/40 px-6 py-6">
            <p className="text-sm font-extrabold text-luwi-profundo">
              El postulante domina todas las competencias evaluadas
            </p>
            <p className="mt-1 text-xs text-luwi-texto">
              No se detectaron brechas ni competencias parciales en la evaluación previa, por lo que no requiere una propuesta de capacitación obligatoria.
            </p>
          </div>
        ) : !propuesta || propuesta.estado === "DESCARTADA" ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-dashed border-luwi-linea bg-luwi-panel/70 p-6">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-luwi-profundo">
                {propuesta?.estado === "DESCARTADA"
                  ? "La propuesta anterior fue descartada"
                  : `Listo para generar capacitación para ${brechas.length} ${brechas.length === 1 ? "competencia" : "competencias"} por reforzar`}
              </p>
              <p className="mt-1 text-xs text-luwi-texto">
                La IA propondrá cursos del catálogo publicado con su orden y motivo. Nada se asigna al postulante hasta que tú la apruebes.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {brechas.map((b) => (
                  <span
                    key={b.competencia}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
                      b.nivel === "BRECHA"
                        ? "bg-red-50 text-red-700 ring-red-200"
                        : "bg-luwi-antique text-luwi-fawn-deep ring-luwi-fawn/45"
                    }`}
                  >
                    {b.nombre} ({b.porcentaje}%)
                  </span>
                ))}
              </div>
            </div>

            <ActionButton variant="primary" disabled={!procesoActivo || ocupado} onClick={() => manejarGenerar(false)}>
              <SparkIcon className="h-4 w-4" />
              Generar propuesta con IA
            </ActionButton>
          </div>
        ) : esPendiente ? (
          /* Estado PROPUESTA: editable (reordenar, quitar, agregar, aprobar y asignar) */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-luwi-fawn/45 bg-luwi-antique/45 px-4 py-3.5">
              <div className="text-xs text-luwi-profundo">
                <p className="font-bold">
                  {listaEditable.length} {listaEditable.length === 1 ? "curso propuesto" : "cursos propuestos"} ·{" "}
                  {formatoHoras(duracionEditable)} en total
                  {modificada && <span className="ml-2 text-luwi-medio">(cambios sin guardar)</span>}
                </p>
                <p className="mt-0.5 text-luwi-texto">
                  Al aprobar, se crea la asignación personalizada y el primer curso queda habilitado automáticamente.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ActionButton size="sm" disabled={ocupado} onClick={() => manejarGenerar(true)}>
                  Regenerar
                </ActionButton>
                <ActionButton size="sm" variant="danger" disabled={ocupado} onClick={() => setConfirmarDescarte(true)}>
                  Descartar
                </ActionButton>
                {modificada && (
                  <ActionButton size="sm" disabled={ocupado} onClick={manejarGuardarSolo}>
                    {guardando ? "Guardando…" : "Guardar orden"}
                  </ActionButton>
                )}
                <ActionButton
                  variant="primary"
                  disabled={!procesoActivo || listaEditable.length === 0 || ocupado}
                  onClick={manejarAprobar}
                >
                  <Icon name="check" className="h-4 w-4" />
                  {aprobando ? "Aprobando…" : "Aprobar y asignar"}
                </ActionButton>
              </div>
            </div>

            <ol className="space-y-3">
              {listaEditable.map((item, idx) => {
                const c = item.curso ?? {};
                const cid = idCurso(item);
                const comps = item.competencias ?? [];
                return (
                  <li
                    key={`${cid}-${idx}`}
                    className="rounded-2xl border border-luwi-linea bg-luwi-panel/60 p-4 transition hover:border-luwi-medio/35 hover:bg-white"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-colonial-btn text-xs font-extrabold text-white">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-extrabold text-luwi-profundo">
                              {c.titulo ?? "Curso del catálogo"}
                            </h3>
                            {c.nivel && (
                              <span className="rounded-full bg-luwi-cristal px-2 py-0.5 text-[10.5px] font-bold capitalize text-luwi-medio">
                                {c.nivel}
                              </span>
                            )}
                            {c.duracionHoras != null && (
                              <span className="inline-flex items-center gap-1 text-xs text-luwi-texto">
                                <ClockIcon className="h-3.5 w-3.5 text-luwi-fawn-deep" />
                                {formatoHoras(c.duracionHoras)}
                              </span>
                            )}
                          </div>

                          {comps.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-luwi-muted">Cubre:</span>
                              {comps.map((comp) => (
                                <span
                                  key={comp._id ?? comp}
                                  className="rounded-lg bg-luwi-antique px-2 py-0.5 text-[11px] font-semibold text-luwi-fawn-deep"
                                >
                                  {comp.nombre ?? comp}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="mt-2.5">
                            <label className="sr-only" htmlFor={`motivo-${cid}-${idx}`}>
                              Motivo de recomendación
                            </label>
                            <input
                              id={`motivo-${cid}-${idx}`}
                              type="text"
                              disabled={ocupado}
                              value={item.motivo ?? ""}
                              onChange={(e) => cambiarMotivo(idx, e.target.value)}
                              placeholder="Motivo por el que se recomienda este curso…"
                              className="w-full rounded-xl border border-luwi-linea bg-white px-3 py-2 text-xs text-luwi-texto outline-none transition focus:border-luwi-medio focus:text-luwi-profundo"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <ActionButton
                          size="sm"
                          disabled={idx === 0 || ocupado}
                          onClick={() => moverCurso(idx, -1)}
                          aria-label={`Subir ${c.titulo ?? "curso"}`}
                          title="Subir en el orden"
                        >
                          <Icon name="arrowUp" className="h-3.5 w-3.5" />
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          disabled={idx === listaEditable.length - 1 || ocupado}
                          onClick={() => moverCurso(idx, 1)}
                          aria-label={`Bajar ${c.titulo ?? "curso"}`}
                          title="Bajar en el orden"
                        >
                          <Icon name="arrowDown" className="h-3.5 w-3.5" />
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          variant="danger"
                          disabled={listaEditable.length <= 1 || ocupado}
                          onClick={() => quitarCurso(idx)}
                          aria-label={`Quitar ${c.titulo ?? "curso"}`}
                          title="Quitar de la propuesta"
                        >
                          <Icon name="trash" className="h-3.5 w-3.5" />
                        </ActionButton>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Agregar un curso adicional del catálogo si RR. HH. lo desea */}
            {cursosDisponiblesAgregar.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-luwi-linea bg-luwi-panel/50 p-3.5">
                <select
                  aria-label="Agregar curso publicado a la propuesta"
                  disabled={ocupado}
                  value={cursoAgregar}
                  onChange={(e) => setCursoAgregar(e.target.value)}
                  className="h-10 min-w-[220px] flex-1 rounded-xl border border-admin-line bg-white px-3 text-xs text-luwi-profundo outline-none focus:border-luwi-medio"
                >
                  <option value="">Agregar otro curso publicado del catálogo…</option>
                  {cursosDisponiblesAgregar.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.titulo} ({c.nivel} · {formatoHoras(c.duracionHoras)})
                    </option>
                  ))}
                </select>
                <ActionButton size="sm" disabled={!cursoAgregar || ocupado} onClick={agregarCursoManual}>
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  Agregar curso
                </ActionButton>
              </div>
            )}
          </div>
        ) : (
          /* Estado APROBADA */
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-luwi-medio/25 bg-luwi-cristal/40 px-4 py-3 text-xs text-luwi-profundo">
              <span>
                <strong>Plan personalizado aprobado</strong>
                {propuesta.aprobadaPor && (
                  <>
                    {" "}
                    por{" "}
                    <strong>
                      {propuesta.aprobadaPor.nombreCompleto ||
                        propuesta.aprobadaPor.username ||
                        propuesta.aprobadaPor.email}
                    </strong>
                  </>
                )}
                {propuesta.fechaAprobacion && <> el {formatoFecha(propuesta.fechaAprobacion)}</>}.
              </span>
              <span className="font-bold text-luwi-medio">
                {propuesta.cursos?.length ?? 0} cursos · {formatoHoras(propuesta.duracionTotalHoras)}
              </span>
            </div>

            <ol className="grid gap-3 md:grid-cols-2">
              {(propuesta.cursos ?? []).map((item, idx) => (
                <li
                  key={`${idCurso(item)}-${idx}`}
                  className="rounded-2xl border border-luwi-linea bg-luwi-panel/60 p-3.5 text-xs"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-colonial-btn text-[11px] font-bold text-white">
                      {item.orden ?? idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-luwi-profundo">{item.curso?.titulo ?? "Curso"}</p>
                      {(item.competencias ?? []).length > 0 && (
                        <p className="mt-0.5 text-[11px] font-semibold text-luwi-fawn-deep">
                          {item.competencias.map((c) => c.nombre ?? c).join(" · ")}
                        </p>
                      )}
                      {item.motivo && <p className="mt-1 text-luwi-texto">{item.motivo}</p>}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmarDescarte}
        title="Descartar propuesta"
        message="¿Descartar esta propuesta de capacitación? Podrás generar una nueva cuando lo necesites."
        confirmLabel="Descartar"
        loadingLabel="Descartando…"
        loading={descartando}
        onConfirm={manejarDescartar}
        onCancel={() => setConfirmarDescarte(false)}
      />
    </section>
  );
}
