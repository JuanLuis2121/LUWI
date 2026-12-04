import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon, CheckCircleIcon, ClockIcon } from "../dashboard/icons";
import { getMiEvaluacionPrevia } from "../../services/miEvaluacionPreviaService";

// Tarjeta destacada en el Inicio del postulante (FE-8).
// Solo aparece si RR. HH. le habilitó la evaluación previa, o si ya la envió
// y todavía no tiene cursos asignados (cuando los tiene, el aviso ya no hace falta).
export default function TarjetaEvaluacionPrevia({ conCursos = false }) {
  const [datos, setDatos] = useState(null);

  useEffect(() => {
    let activo = true;
    getMiEvaluacionPrevia()
      .then((d) => activo && setDatos(d))
      // Si falla, el Inicio sigue funcionando sin la tarjeta.
      .catch(() => activo && setDatos(null));
    return () => {
      activo = false;
    };
  }, []);

  if (!datos) return null;
  const { estado, evaluacion, puesto, procesoSuspendido } = datos;

  if (estado === "COMPLETADA") {
    const resultado = datos.resultado;
    // Con cursos asignados solo se muestra si RR. HH. habilitó la revisión (Mejora 3).
    if (conCursos && !resultado?.revisionHabilitada) return null;
    return (
      <section className="flex flex-wrap items-center gap-4 rounded-[26px] border border-luwi-fawn/45 bg-luwi-antique/60 p-5 sm:p-6">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-colonial-fawn text-luwi-profundo">
          <CheckCircleIcon className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-luwi-profundo">
            Enviaste tu evaluación previa
            {resultado ? ` · ${Math.round(resultado.calificacion)} %` : ""}
          </p>
          <p className="text-sm text-luwi-texto">
            {resultado?.revisionHabilitada
              ? "Recursos Humanos habilitó la revisión: ya puedes ver qué respondiste bien y qué no."
              : "Recursos Humanos revisará tus resultados y te asignará tus cursos."}
          </p>
        </div>
        <Link
          to="/evaluacion-previa"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-luwi-fawn/50 bg-white px-4 py-2.5 text-sm font-semibold text-luwi-profundo transition hover:border-luwi-fawn focus:outline-none focus-visible:ring-4 focus-visible:ring-luwi-fawn/40"
        >
          {resultado?.revisionHabilitada ? "Ver mis respuestas" : "Ver resultado"}
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </section>
    );
  }

  if (estado !== "PENDIENTE" && estado !== "EN_CURSO") return null;

  const enCurso = estado === "EN_CURSO";
  const total = evaluacion?.totalPreguntas ?? 0;
  const minutos = Math.max(5, Math.round(total * 1));

  return (
    <section
      aria-labelledby="titulo-tarjeta-previa"
      className="relative overflow-hidden rounded-[28px] bg-colonial-banner p-6 text-white shadow-[0_22px_50px_-24px_rgba(15,20,76,0.55)] sm:p-7"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-luwi-antique/25 blur-3xl" />

      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div className="min-w-0 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-luwi-fawn/25 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-luwi-antique">
            <span className="h-1.5 w-1.5 rounded-full bg-luwi-fawn" />
            {enCurso ? "Evaluación en curso" : "Pendiente"}
          </span>
          <h2 id="titulo-tarjeta-previa" className="mt-3 text-2xl font-extrabold leading-tight tracking-[-0.02em]">
            {enCurso ? "Termina tu evaluación previa" : "Tienes una evaluación previa pendiente"}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-luwi-antique/85">
            {puesto?.titulo ? `Para el puesto de ${puesto.titulo}. ` : ""}
            Con tus respuestas, Recursos Humanos preparará tu capacitación.
          </p>
          {total > 0 && (
            <p className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-luwi-antique">
              <span className="rounded-lg bg-white/10 px-2.5 py-1">{total} preguntas</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1">
                <ClockIcon className="h-3.5 w-3.5" />≈ {minutos} min
              </span>
              <span className="rounded-lg bg-white/10 px-2.5 py-1">Un solo intento</span>
            </p>
          )}
        </div>

        {procesoSuspendido ? (
          <p className="rounded-xl bg-white/10 px-4 py-3 text-sm text-luwi-antique">Tu proceso está suspendido.</p>
        ) : (
          <Link
            to="/evaluacion-previa"
            className="group inline-flex shrink-0 items-center gap-2 rounded-xl bg-colonial-fawn px-5 py-3 text-sm font-bold text-luwi-profundo shadow-[0_10px_24px_-10px_rgba(209,177,124,0.7)] transition hover:-translate-y-0.5 hover:brightness-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-luwi-fawn/50"
          >
            {enCurso ? "Continuar evaluación" : "Comenzar evaluación"}
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        )}
      </div>
    </section>
  );
}
