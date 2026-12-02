import { Link } from "react-router-dom";
import MarcaLuwi from "../../components/MarcaLuwi";
import ProgressBar from "../../components/postulante/ProgressBar";
import RadialGauge from "../../components/dashboard/RadialGauge";
import { Aviso, Cargando, ErrorCarga, MENSAJE_SUSPENDIDO } from "../../components/postulante/Avisos";
import TuCamino from "../../components/postulante/TuCamino";
import TarjetaEvaluacionPrevia from "../../components/postulante/TarjetaEvaluacionPrevia";
import { ArrowRightIcon, BookIcon, BriefcaseIcon, BuildingIcon, CheckIcon, ClockIcon, TrendUpIcon } from "../../components/dashboard/icons";
import useAuth from "../../hooks/useAuth";
import useMiFormacion from "../../hooks/useMiFormacion";
import { resumenFormacion, formatoHoras } from "../../utils/formacion";

const rutaCurso = (asignacionId, cursoAsignadoId) => `/mi-formacion/${asignacionId}/cursos/${cursoAsignadoId}`;

function saludo() {
  const h = new Date().getHours();
  if (h < 12) return "Buenos días";
  if (h < 19) return "Buenas tardes";
  return "Buenas noches";
}

// ---------- Bienvenida ----------

function Bienvenida({ nombre, datos, asignacion, resumen, suspendido }) {
  const primerNombre = nombre.split(" ")[0];
  const terminado = asignacion && asignacion.porcentaje >= 100;

  return (
    <section className="relative flex flex-col overflow-hidden rounded-[28px] border border-luwi-linea bg-[radial-gradient(ellipse_at_85%_80%,#F8E6D2_0%,#FBF2E6_32%,#FDF8F2_68%,#FFFFFF_100%)] p-6 shadow-[0_20px_50px_-30px_rgba(17,22,82,0.3)] sm:p-8">
      <MarcaLuwi />

      <div className="relative">
        <p className="text-sm text-luwi-texto/80">{saludo()}</p>
        <h1 className="mt-1 break-words text-[28px] font-bold leading-tight tracking-[-0.02em] text-luwi-profundo sm:text-[34px]">
          Hola, <span className="text-luwi-medio">{primerNombre}</span>
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-luwi-texto">
          {asignacion
            ? terminado
              ? "Completaste tu formación. Recursos Humanos ya puede ver tu avance."
              : "Retoma tu formación donde la dejaste."
            : "Aquí verás tus cursos cuando Recursos Humanos te asigne tu formación."}
        </p>

        <ul className="mt-4 flex flex-wrap gap-2">
          {datos?.puesto?.titulo && (
            <li className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-xs font-semibold text-luwi-profundo">
              <BriefcaseIcon className="h-3.5 w-3.5 text-luwi-tecno" />
              {datos.puesto.titulo}
            </li>
          )}
          {datos?.empresa?.nombre && (
            <li className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-xs font-semibold text-luwi-profundo">
              <BuildingIcon className="h-3.5 w-3.5 text-luwi-tecno" />
              {datos.empresa.nombre}
            </li>
          )}
        </ul>
      </div>

      {/* Su siguiente curso, dentro de la misma tarjeta: llena el espacio con algo útil */}
      {resumen && !terminado && (
        <div className="relative mt-6 rounded-2xl bg-white/85 p-4 shadow-[0_10px_30px_-20px_rgba(17,22,82,0.35)] ring-1 ring-inset ring-luwi-linea/70 backdrop-blur sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-luwi-texto/80">Tu siguiente curso</p>
            <Link to="/mi-formacion" className="text-xs font-semibold text-luwi-medio transition hover:text-luwi-profundo">
              Ver todos mis cursos
            </Link>
          </div>
          <Continuar asignacion={asignacion} curso={resumen.actual} suspendido={suspendido} />
        </div>
      )}
    </section>
  );
}

// ---------- Tarjeta oscura de avance ----------

function MiAvance({ asignacion, resumen }) {
  const filas = resumen
    ? [
        { label: "Cursos completados", valor: `${resumen.completados}/${resumen.cursos.length}` },
        { label: "Unidades revisadas", valor: `${resumen.unidadesRevisadas}/${resumen.unidadesTotales}` },
        { label: "Horas restantes", valor: `${resumen.horasRestantes.toLocaleString("es-DO")} h` },
      ]
    : [];

  return (
    <section className="relative flex flex-col overflow-hidden rounded-[28px] bg-colonial-hero p-6 text-white shadow-[0_20px_50px_-25px_rgba(15,20,76,0.7)]">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-luwi-fawn/30 blur-3xl" />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">Mi avance</h2>
          <p className="mt-0.5 text-xs text-white/60">{asignacion?.ruta?.nombre ?? "Sin cursos asignados"}</p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#F0D4A4]">
          <TrendUpIcon className="h-[18px] w-[18px]" />
        </span>
      </div>

      <div className="relative mt-3 flex justify-center">
        <RadialGauge value={asignacion?.porcentaje ?? 0} label="Completado" />
      </div>

      <ul className="relative mt-2 divide-y divide-white/10">
        {filas.map((f) => (
          <li key={f.label} className="flex items-baseline justify-between py-2.5 text-sm">
            <span className="text-white/65">{f.label}</span>
            <span className="font-semibold">{f.valor}</span>
          </li>
        ))}
      </ul>

    </section>
  );
}

// ---------- Continúa donde lo dejaste ----------

function Continuar({ asignacion, curso, suspendido }) {
  if (!curso) {
    return (
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-luwi-antique text-luwi-fawn-deep">
          <CheckIcon className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-semibold text-luwi-profundo">No tienes cursos habilitados por ahora</p>
          <p className="mt-0.5 text-xs text-luwi-texto/80">Cuando Recursos Humanos habilite el siguiente, aparecerá aquí.</p>
        </div>
      </div>
    );
  }

  const restantes = Math.max(0, (curso.totalObligatorias ?? 0) - (curso.revisadasObligatorias ?? 0));

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <span className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-luwi-profundo to-luwi-tecno text-white shadow-[0_12px_24px_-10px_rgba(34,43,184,0.75)]">
        <BookIcon className="h-7 w-7" />
        <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1 text-[11px] font-bold text-luwi-medio shadow ring-1 ring-luwi-linea">
          {curso.orden}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-luwi-tecno">Curso {curso.orden}</p>
        <p className="mt-0.5 break-words text-lg font-semibold text-luwi-profundo">{curso.titulo}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-luwi-texto/80">
          <span className="inline-flex items-center gap-1">
            <ClockIcon className="h-3.5 w-3.5" />
            {formatoHoras(curso.duracionHoras)}
          </span>
          <span>
            {curso.revisadasObligatorias} de {curso.totalObligatorias} unidades revisadas
          </span>
          {restantes > 0 && (
            <span className="rounded-full bg-luwi-cristal-fondo px-2 py-0.5 font-semibold text-luwi-medio">
              {restantes === 1 ? "Falta 1 unidad" : `Faltan ${restantes} unidades`}
            </span>
          )}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <ProgressBar value={curso.porcentaje} label={`Avance de ${curso.titulo}`} className="flex-1" />
          <span className="text-xs font-semibold text-luwi-profundo">{curso.porcentaje}%</span>
        </div>
      </div>
      {!suspendido && (
        <Link
          to={rutaCurso(asignacion.id, curso.cursoAsignadoId)}
          className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-luwi-profundo to-luwi-medio px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(17,22,82,0.8)] transition hover:-translate-y-0.5 hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-luwi-tecno/30"
        >
          {curso.estado === "EN_CURSO" ? "Continuar" : "Comenzar"}
          <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

// ---------- Pantalla ----------

export default function PostulanteInicio() {
  const { user } = useAuth();
  const { datos, error, cargando, suspendido, recargar } = useMiFormacion();
  const asignacion = datos?.asignacion;
  const resumen = resumenFormacion(asignacion);

  if (cargando && !datos) return <Cargando filas={2} />;
  if (error && !datos) return <ErrorCarga mensaje={error} onRetry={recargar} />;

  const nombre = datos?.usuario?.nombre || user?.nombre || "bienvenido";

  return (
    <div className="space-y-6">
      {suspendido && <Aviso>{MENSAJE_SUSPENDIDO}</Aviso>}

      {/* Evaluación previa pendiente (solo aparece si RR. HH. la habilitó) */}
      <TarjetaEvaluacionPrevia conCursos={Boolean(asignacion)} />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Bienvenida nombre={nombre} datos={datos} asignacion={asignacion} resumen={resumen} suspendido={suspendido} />
        <MiAvance asignacion={asignacion} resumen={resumen} />
      </div>

      {resumen && (
        <>
          <TuCamino
            resumen={resumen}
            subtitulo={`${resumen.cursos.length} cursos · ${formatoHoras(resumen.horasTotales)} · vas en el ${asignacion.porcentaje}%`}
            accion={{ label: "Ver detalle", to: "/mi-formacion" }}
          />
        </>
      )}
    </div>
  );
}
