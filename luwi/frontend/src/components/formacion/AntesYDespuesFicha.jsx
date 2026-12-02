import { useMemo } from "react";
import { TrendUpIcon } from "../dashboard/icons";

const NIVEL_LABEL = {
  DOMINA: { texto: "Domina", cls: "bg-luwi-cristal text-luwi-medio ring-luwi-medio/25" },
  PARCIAL: { texto: "Parcial", cls: "bg-luwi-antique text-luwi-fawn-deep ring-luwi-fawn/45" },
  BRECHA: { texto: "Brecha", cls: "bg-red-50 text-red-700 ring-red-200" },
};

/**
 * FE-13 · Antes y después por competencia en la ficha del postulante.
 * Compara el resultado inicial de la evaluación previa con el avance actual en los cursos que cubren cada competencia.
 */
export default function AntesYDespuesFicha({ resultadoPrevio, asignacion, progresoAsignacion, propuesta }) {
  const filas = useMemo(() => {
    const lista = resultadoPrevio?.resultadoPorCompetencia ?? [];
    if (lista.length === 0) return [];

    // Mapa cursoAsignadoId -> porcentaje de avance actual
    const avancePorCursoAsignado = new Map(
      (progresoAsignacion?.cursos ?? []).map((c) => [String(c.cursoAsignadoId), c.porcentaje ?? 0])
    );

    // Mapa cursoId -> competencias cubiertas (desde asignacion.cursos o propuesta.cursos)
    const cursosAsignados = asignacion?.cursos ?? [];
    const propPorCursoId = new Map(
      (propuesta?.cursos ?? []).map((item) => [
        String(item.curso?._id ?? item.curso?.id ?? item.curso ?? ""),
        (item.competencias ?? []).map((c) => String(c._id ?? c)),
      ])
    );

    return lista.map((comp) => {
      const compId = String(comp.competencia);
      const compNombre = (comp.nombre ?? "").toLowerCase();

      const cursosRelacionados = cursosAsignados.filter((ca) => {
        const idsComp = (ca.competencias ?? []).map((x) => String(x._id ?? x));
        const idsProp = propPorCursoId.get(String(ca.curso?._id ?? ca.curso ?? "")) ?? [];
        const todas = new Set([...idsComp, ...idsProp]);
        if (todas.has(compId)) return true;
        // Respaldo por nombre textual si vino de una ruta plantilla sin competencias[] pobladas
        return Boolean(compNombre) && (ca.competencia ?? "").toLowerCase().includes(compNombre);
      });

      const avanceActual =
        cursosRelacionados.length > 0
          ? Math.round(
              cursosRelacionados.reduce((acc, ca) => {
                const pct = avancePorCursoAsignado.get(String(ca._id)) ?? 0;
                return acc + pct;
              }, 0) / cursosRelacionados.length
            )
          : null;

      return {
        competencia: compId,
        nombre: comp.nombre,
        antesPct: comp.porcentaje ?? 0,
        antesNivel: comp.nivel,
        cursosCount: cursosRelacionados.length,
        cursosTitulos: cursosRelacionados.map((c) => c.titulo),
        avanceActual,
      };
    });
  }, [resultadoPrevio, asignacion, progresoAsignacion, propuesta]);

  if (filas.length === 0) return null;

  const promedioAntes = Math.round(filas.reduce((s, f) => s + f.antesPct, 0) / filas.length);
  const conAvance = filas.filter((f) => f.avanceActual != null);
  const promedioAvance = conAvance.length
    ? Math.round(conAvance.reduce((s, f) => s + f.avanceActual, 0) / conAvance.length)
    : null;

  return (
    <section
      aria-labelledby="antes-despues-titulo"
      className="rounded-3xl border border-luwi-linea bg-white p-5 shadow-[0_14px_38px_-22px_rgba(17,22,82,0.16)] sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-luwi-cristal text-luwi-medio">
            <TrendUpIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-luwi-fawn-deep">
              Evolución del postulante
            </p>
            <h2 id="antes-despues-titulo" className="text-xl font-extrabold text-luwi-profundo">
              Antes y después por competencia
            </h2>
            <p className="mt-0.5 text-xs text-luwi-texto">
              Compara el dominio inicial detectado en la evaluación previa frente al avance actual en los cursos que refuerzan cada competencia.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="rounded-xl bg-luwi-panel px-3 py-1.5 text-xs font-semibold text-luwi-profundo ring-1 ring-inset ring-luwi-linea">
            Diagnóstico inicial: <strong>{promedioAntes}%</strong>
          </span>
          {promedioAvance != null && (
            <span className="rounded-xl bg-luwi-cristal px-3 py-1.5 text-xs font-bold text-luwi-medio">
              Avance en brechas: {promedioAvance}%
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {filas.map((f) => {
          const nv = NIVEL_LABEL[f.antesNivel] ?? NIVEL_LABEL.PARCIAL;
          return (
            <article
              key={f.competencia}
              className="rounded-2xl border border-luwi-linea bg-luwi-panel/60 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-extrabold text-luwi-profundo">{f.nombre}</h3>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${nv.cls}`}>
                  Inicial: {nv.texto}
                </span>
              </div>

              {/* Barra ANTES */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-luwi-texto">Antes (evaluación previa)</span>
                  <span className="font-bold text-luwi-profundo">{f.antesPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-luwi-antique">
                  <div
                    className="h-full rounded-full bg-luwi-profundo/75"
                    style={{ width: `${Math.min(100, Math.max(0, f.antesPct))}%` }}
                  />
                </div>
              </div>

              {/* Barra DESPUÉS */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-luwi-texto">
                    Después ({f.cursosCount > 0 ? `${f.cursosCount} ${f.cursosCount === 1 ? "curso" : "cursos"}` : "sin curso requerido"})
                  </span>
                  <span className="font-bold text-luwi-medio">
                    {f.avanceActual != null
                      ? `${f.avanceActual}%`
                      : f.antesNivel === "DOMINA"
                        ? "Dominada"
                        : "Pendiente de asignar"}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-luwi-antique">
                  <div
                    className="h-full rounded-full bg-colonial-progress"
                    style={{
                      width: `${
                        f.avanceActual != null
                          ? Math.min(100, Math.max(0, f.avanceActual))
                          : f.antesNivel === "DOMINA"
                            ? 100
                            : 0
                      }%`,
                    }}
                  />
                </div>
                {f.cursosTitulos.length > 0 && (
                  <p className="mt-1.5 truncate text-[11px] text-luwi-muted" title={f.cursosTitulos.join(" · ")}>
                    Cursos: {f.cursosTitulos.join(" · ")}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
