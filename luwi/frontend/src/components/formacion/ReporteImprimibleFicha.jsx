import Logo from "../Logo";
import { formatoHoras } from "../cursos/EstadoCurso";

function formatoFecha(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-DO", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * FE-14 · Hoja limpia de reporte imprimible (PDF) de la ficha del postulante.
 * En pantalla permanece oculta (`hidden print:block`); al pulsar "Imprimir reporte" se renderiza limpia para PDF.
 */
export default function ReporteImprimibleFicha({
  proceso,
  evaluacionPrevia,
  propuestaData,
  asignacion,
  progresoAsignacion,
  resultadosCursos,
}) {
  const postulante = proceso?.postulante;
  const resultadoPrevio = evaluacionPrevia?.resultado ?? null;
  const propuesta = propuestaData?.propuesta ?? null;
  const cursosAsignados = asignacion?.cursos ? [...asignacion.cursos].sort((a, b) => a.orden - b.orden) : [];
  const avancePorCurso = new Map(
    (progresoAsignacion?.cursos ?? []).map((c) => [String(c.cursoAsignadoId), c])
  );
  const resultados = resultadosCursos?.resultados ?? [];
  const hoy = new Date().toLocaleDateString("es-DO", { day: "numeric", month: "long", year: "numeric" });

  return (
    <article className="hidden bg-white text-luwi-profundo print:block">
      {/* Encabezado institucional */}
      <header className="flex items-start justify-between border-b-2 border-luwi-profundo pb-4">
        <div>
          <Logo size="sm" variant="dark" />
          <p className="mt-2 text-xs font-bold uppercase tracking-[0.14em] text-luwi-fawn-deep">
            Reporte integral de formación y evaluación
          </p>
        </div>
        <div className="text-right text-xs text-luwi-texto">
          <p className="font-bold text-luwi-profundo">Fecha de emisión</p>
          <p>{hoy}</p>
          <p className="mt-1">
            Estado del proceso: <strong className="text-luwi-profundo">{proceso?.estado ?? "ACTIVO"}</strong>
          </p>
        </div>
      </header>

      {/* Datos generales */}
      <section className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-luwi-linea p-4 text-xs">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-luwi-muted">Postulante</p>
          <p className="mt-0.5 text-sm font-extrabold text-luwi-profundo">{postulante?.nombre ?? "—"}</p>
          <p className="text-luwi-texto">{postulante?.correo ?? "—"}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-luwi-muted">Puesto y empresa</p>
          <p className="mt-0.5 text-sm font-extrabold text-luwi-profundo">{proceso?.puesto?.titulo ?? "—"}</p>
          <p className="text-luwi-texto">{proceso?.empresa?.nombre ?? "—"}</p>
        </div>
      </section>

      {/* 1. Evaluación previa y brechas */}
      <section className="mt-6">
        <h2 className="border-b border-luwi-linea pb-1.5 text-sm font-extrabold uppercase tracking-wider text-luwi-profundo">
          1. Diagnóstico inicial (Evaluación previa)
        </h2>
        {!resultadoPrevio ? (
          <p className="mt-2 text-xs text-luwi-texto">
            Estado actual: <strong>{evaluacionPrevia?.estado ?? "SIN_EVALUACION"}</strong>. El postulante todavía no registra un resultado finalizado de evaluación previa.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-6 text-xs">
              <span>
                Calificación global: <strong>{resultadoPrevio.calificacion ?? 0}%</strong>
              </span>
              <span>
                Fecha: <strong>{formatoFecha(resultadoPrevio.fecha)}</strong>
              </span>
              <span>
                Competencias con brecha o parcial: <strong>{resultadoPrevio.brechas?.length ?? 0}</strong> de{" "}
                <strong>{resultadoPrevio.resultadoPorCompetencia?.length ?? 0}</strong>
              </span>
            </div>

            {resultadoPrevio.resumen && (
              <p className="rounded-lg border border-luwi-linea bg-luwi-panel p-3 text-xs leading-relaxed text-luwi-profundo">
                <strong>Resumen del diagnóstico: </strong>
                {resultadoPrevio.resumen}
              </p>
            )}

            {(resultadoPrevio.resultadoPorCompetencia ?? []).length > 0 && (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-luwi-linea bg-luwi-panel">
                    <th className="px-3 py-2 font-bold">Competencia</th>
                    <th className="px-3 py-2 font-bold">Aciertos</th>
                    <th className="px-3 py-2 font-bold">Porcentaje</th>
                    <th className="px-3 py-2 font-bold">Nivel</th>
                  </tr>
                </thead>
                <tbody>
                  {resultadoPrevio.resultadoPorCompetencia.map((r) => (
                    <tr key={r.competencia} className="border-b border-luwi-linea/70">
                      <td className="px-3 py-2 font-semibold">{r.nombre}</td>
                      <td className="px-3 py-2">
                        {r.correctas}/{r.total}
                      </td>
                      <td className="px-3 py-2 font-bold">{r.porcentaje}%</td>
                      <td className="px-3 py-2 font-bold">{r.nivel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>

      {/* 2. Capacitación asignada y avance */}
      <section className="mt-6">
        <h2 className="border-b border-luwi-linea pb-1.5 text-sm font-extrabold uppercase tracking-wider text-luwi-profundo">
          2. Capacitación asignada y avance actual
        </h2>
        {!asignacion ? (
          <p className="mt-2 text-xs text-luwi-texto">Este postulante todavía no tiene una capacitación asignada.</p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-6 text-xs">
              <span>
                Plan: <strong>{asignacion.estructura?.nombre ?? "Capacitación"}</strong>
              </span>
              <span>
                Origen:{" "}
                <strong>
                  {asignacion.origen === "PERSONALIZADA"
                    ? `Personalizada (${propuesta?.origen === "REGLAS" ? "respaldo por reglas" : "IA + RR. HH."})`
                    : "Ruta plantilla"}
                </strong>
              </span>
              <span>
                Avance general: <strong>{progresoAsignacion?.porcentaje ?? 0}%</strong>
              </span>
              <span>
                Duración: <strong>{formatoHoras(asignacion.duracionTotalHoras)}</strong>
              </span>
            </div>

            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-luwi-linea bg-luwi-panel">
                  <th className="px-3 py-2 font-bold">#</th>
                  <th className="px-3 py-2 font-bold">Curso</th>
                  <th className="px-3 py-2 font-bold">Acceso</th>
                  <th className="px-3 py-2 font-bold">Avance</th>
                  <th className="px-3 py-2 font-bold">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {cursosAsignados.map((c) => {
                  const av = avancePorCurso.get(String(c._id));
                  return (
                    <tr key={c._id} className="border-b border-luwi-linea/70">
                      <td className="px-3 py-2 font-bold">{c.orden}</td>
                      <td className="px-3 py-2 font-semibold">{c.titulo}</td>
                      <td className="px-3 py-2">{c.acceso}</td>
                      <td className="px-3 py-2 font-bold">{av ? `${av.porcentaje}%` : "0%"}</td>
                      <td className="px-3 py-2 text-luwi-texto">{c.motivo || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. Calificaciones de evaluaciones de cursos */}
      <section className="mt-6">
        <h2 className="border-b border-luwi-linea pb-1.5 text-sm font-extrabold uppercase tracking-wider text-luwi-profundo">
          3. Calificaciones de evaluaciones de cursos
        </h2>
        {resultados.length === 0 ? (
          <p className="mt-2 text-xs text-luwi-texto">No se registran evaluaciones de cursos todavía.</p>
        ) : (
          <table className="mt-3 w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-luwi-linea bg-luwi-panel">
                <th className="px-3 py-2 font-bold">Evaluación</th>
                <th className="px-3 py-2 font-bold">Curso</th>
                <th className="px-3 py-2 font-bold">Calificación</th>
                <th className="px-3 py-2 font-bold">Fecha</th>
                <th className="px-3 py-2 font-bold">Estado</th>
              </tr>
            </thead>
            <tbody>
              {resultados.map((r, idx) => (
                <tr key={idx} className="border-b border-luwi-linea/70">
                  <td className="px-3 py-2 font-semibold">{r.evaluacion?.titulo ?? "Evaluación"}</td>
                  <td className="px-3 py-2">{r.curso?.titulo ?? "—"}</td>
                  <td className="px-3 py-2 font-bold">{r.calificacion != null ? `${r.calificacion}%` : "—"}</td>
                  <td className="px-3 py-2">{formatoFecha(r.fecha)}</td>
                  <td className="px-3 py-2 font-bold">{r.estado}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Pie institucional / límite ético */}
      <footer className="mt-8 border-t border-luwi-linea pt-3 text-[10.5px] leading-relaxed text-luwi-muted">
        LUWI · Learn · Upgrade · Work · Improve — Las evaluaciones y propuestas generadas con asistencia de Inteligencia Artificial son herramientas de apoyo para la formación; la decisión final de selección y contratación corresponde exclusivamente a la empresa.
      </footer>
    </article>
  );
}
