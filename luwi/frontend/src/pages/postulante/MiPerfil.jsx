import { motion, useReducedMotion } from "motion/react";
import { Aviso, Cargando, ErrorCarga, MENSAJE_SUSPENDIDO } from "../../components/postulante/Avisos";
import ProgressBar from "../../components/postulante/ProgressBar";
import AvatarPostulante from "../../components/postulante/AvatarPostulante";
import { BriefcaseIcon, BuildingIcon, RouteIcon, UserIcon, LockIcon, ClockIcon, TrendUpIcon, BookIcon } from "../../components/dashboard/icons";
import useAuth from "../../hooks/useAuth";
import useMiFormacion from "../../hooks/useMiFormacion";
import useCountUp from "../../hooks/useCountUp";
import useEspacioPostulante from "../../hooks/useEspacioPostulante";
import { resumenFormacion, formatoHoras } from "../../utils/formacion";

const ESTADO_PROCESO = {
  ACTIVO: { texto: "Activo", cls: "bg-luwi-cristal text-luwi-medio ring-luwi-medio/20", punto: "bg-luwi-medio" },
  SUSPENDIDO: { texto: "Suspendido", cls: "bg-amber-50 text-amber-700 ring-amber-200", punto: "bg-amber-500" },
  FINALIZADO: { texto: "Finalizado", cls: "bg-luwi-cristal-fondo text-luwi-profundo ring-luwi-cristal", punto: "bg-luwi-medio" },
};

function MailIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function Campo({ icon: Icon, label, value }) {
  return (
    <div>
      <dt className="mb-1.5 text-xs font-semibold text-luwi-texto/80">{label}</dt>
      <dd className="flex min-h-[48px] items-center gap-3 rounded-xl bg-luwi-panel px-4 py-2.5 text-sm text-luwi-profundo ring-1 ring-inset ring-luwi-linea/70">
        <Icon className="h-[18px] w-[18px] shrink-0 text-luwi-medio" />
        <span className="min-w-0 break-words">{value || "—"}</span>
      </dd>
    </div>
  );
}

/** Cifra con animación de conteo. */
function Estadistica({ icon: Icono, label, valor, sufijo = "", detalle, indice }) {
  const reducido = useReducedMotion();
  const animado = useCountUp(valor);
  return (
    <motion.article
      initial={reducido ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 * indice }}
      className="relative overflow-hidden rounded-[22px] border border-luwi-linea/80 bg-white/95 p-5 shadow-[0_10px_30px_-18px_rgba(17,22,82,0.28)]"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-luwi-texto/80">{label}</p>
        <Icono className="h-4 w-4 text-luwi-medio/70" aria-hidden="true" />
      </div>
      <p className="mt-1 text-[28px] font-bold leading-none tracking-[-0.02em] text-luwi-profundo">
        {Math.round(animado)}
        <span className="text-base font-semibold text-luwi-texto/70">{sufijo}</span>
      </p>
      {detalle && <p className="mt-1.5 text-[11.5px] text-luwi-texto/70">{detalle}</p>}
    </motion.article>
  );
}

const tarjeta = "rounded-[24px] border border-luwi-linea/80 bg-white/95 p-5 shadow-[0_10px_30px_-18px_rgba(17,22,82,0.28)] sm:p-6";

export default function MiPerfil() {
  const { user } = useAuth();
  const { datos, error, cargando, suspendido, recargar } = useMiFormacion();
  const asignacion = datos?.asignacion;
  const resumen = resumenFormacion(asignacion);
  const uid = datos?.usuario?.correo || user?.email || user?.nombre;
  const espacio = useEspacioPostulante(datos ? uid : null, resumen, asignacion);

  if (cargando && !datos) return <Cargando filas={1} />;

  const nombre = datos?.usuario?.nombre || user?.nombre || "";
  const correo = datos?.usuario?.correo || user?.email || "";
  const estado = ESTADO_PROCESO[datos?.proceso?.estado];
  const horasHechas = resumen ? Math.round((resumen.horasTotales - resumen.horasRestantes) * 10) / 10 : 0;

  return (
    <div className="space-y-6">
      {error && !datos && <ErrorCarga mensaje={error} onRetry={recargar} />}
      {suspendido && <Aviso>{MENSAJE_SUSPENDIDO}</Aviso>}

      {/* Portada del perfil */}
      <section className="rounded-[28px] border border-luwi-linea/80 bg-white/95 shadow-[0_14px_40px_-28px_rgba(17,22,82,0.4)]">
        <div className="relative h-28 overflow-hidden rounded-t-[28px] bg-colonial-hero sm:h-32">
        </div>

        <div className="relative px-6 pb-6 sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <AvatarPostulante nombre={nombre} paleta={espacio.avatar} onPaleta={espacio.setAvatar} />
              <div className="min-w-0 pt-4">
                <h1 className="break-words text-2xl font-bold tracking-[-0.02em] text-luwi-profundo">{nombre}</h1>
                <p className="text-sm text-luwi-texto">Postulante{datos?.puesto?.titulo ? ` · ${datos.puesto.titulo}` : ""}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {estado && (
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${estado.cls}`}>
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${estado.punto}`} />
                  Proceso {estado.texto.toLowerCase()}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Estadísticas */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Estadistica icon={TrendUpIcon} label="Avance" valor={asignacion?.porcentaje ?? 0} sufijo="%" detalle={resumen ? `${resumen.completados} de ${resumen.cursos.length} cursos` : "Sin cursos asignados"} indice={0} />
        <Estadistica icon={ClockIcon} label="Horas completadas" valor={Math.round(horasHechas)} sufijo=" h" detalle={resumen ? `de ${formatoHoras(resumen.horasTotales)}` : ""} indice={1} />
        <Estadistica icon={BookIcon} label="Unidades revisadas" valor={resumen?.unidadesRevisadas ?? 0} sufijo={resumen ? `/${resumen.unidadesTotales}` : ""} detalle={resumen ? `en ${resumen.cursos.length} cursos` : ""} indice={2} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Información personal */}
        <section className={tarjeta}>
          <h2 className="text-[15px] font-semibold text-luwi-profundo">Información personal</h2>
          <dl className="mt-5 space-y-4">
            <Campo icon={UserIcon} label="Nombre" value={nombre} />
            <Campo icon={MailIcon} label="Correo" value={correo} />
          </dl>
        </section>

        {/* Proceso de formación */}
        <section className={tarjeta}>
          <h2 className="text-[15px] font-semibold text-luwi-profundo">Mi proceso</h2>
          <dl className="mt-5 space-y-4">
            <Campo icon={BuildingIcon} label="Empresa" value={datos?.empresa?.nombre ?? "Sin asignar"} />
            <Campo icon={BriefcaseIcon} label="Puesto" value={datos?.puesto?.titulo ?? "Sin asignar"} />
            <Campo icon={RouteIcon} label="Formación" value={asignacion?.ruta?.nombre ?? "Sin asignar"} />
          </dl>
          {asignacion && (
            <div className="mt-5">
              <div className="mb-1.5 flex items-baseline justify-between text-xs">
                <span className="text-luwi-texto/80">Avance</span>
                <span className="font-semibold text-luwi-profundo">{asignacion.porcentaje}%</span>
              </div>
              <ProgressBar value={asignacion.porcentaje} label="Avance de la ruta" />
            </div>
          )}
        </section>
      </div>

      <p className="flex items-center gap-2 rounded-2xl bg-luwi-cristal-fondo px-5 py-3.5 text-sm text-luwi-profundo ring-1 ring-inset ring-luwi-cristal">
        <LockIcon className="h-4 w-4 shrink-0 text-luwi-medio" />
        Si algún dato no es correcto, comunícate con Recursos Humanos.
      </p>
    </div>
  );
}
