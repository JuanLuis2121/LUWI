import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../../components/Icon";
import { ActionButton, PageHeader } from "../../components/AdminUI";
import { UsersIcon } from "../../components/pipeline/Piezas";
import { useToast } from "../../components/ui/toast";
import FormacionAsignada from "../../components/formacion/FormacionAsignada";
import ResultadosPostulante from "../../components/formacion/ResultadosPostulante";
import EvaluacionPreviaFicha from "../../components/formacion/EvaluacionPreviaFicha";
import PropuestaCapacitacionFicha from "../../components/formacion/PropuestaCapacitacionFicha";
import AntesYDespuesFicha from "../../components/formacion/AntesYDespuesFicha";
import ReporteImprimibleFicha from "../../components/formacion/ReporteImprimibleFicha";
import { reenviarInvitacion } from "../../services/procesosService";

function LinkIcon({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function PrintIcon({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polyline points="6 9 6 2 18 2 18 9" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </svg>
  );
}

const ESTADO_PROCESO = { ACTIVO: "Activo", SUSPENDIDO: "Suspendido", FINALIZADO: "Finalizado" };

/**
 * Ficha integral del postulante para Recursos Humanos:
 * - FE-5: Copiar enlace de activación (reenviar invitación)
 * - FE-7: Evaluación previa (generar con IA, revisar/editar por competencia, habilitar y ver resultado)
 * - FE-10: Propuesta de capacitación (reordenar, quitar, aprobar y asignar)
 * - FE-13: Antes y después por competencia
 * - Formación asignada y Resultados de evaluaciones de cursos
 * - FE-14: Reporte imprimible limpio para guardar en PDF
 */
export default function FichaPostulantePage() {
  const { procesoId } = useParams();
  const toast = useToast();

  const [proceso, setProceso] = useState(null);
  const [asignacionDatos, setAsignacionDatos] = useState({ asignacion: null, progreso: null });
  const [evaluacionPrevia, setEvaluacionPrevia] = useState(null);
  const [propuestaData, setPropuestaData] = useState(null);
  const [resultadosCursos, setResultadosCursos] = useState({ resultados: [], resumen: null });

  const [refreshFormacion, setRefreshFormacion] = useState(0);
  const [refreshPropuesta, setRefreshPropuesta] = useState(0);

  // FE-5 · Copiar enlace de activación
  const [copiandoEnlace, setCopiandoEnlace] = useState(false);
  const [enlaceActivacion, setEnlaceActivacion] = useState("");
  const [cuentaYaActiva, setCuentaYaActiva] = useState(false);

  const postulante = proceso?.postulante;
  const procesoActivo = (proceso?.estado ?? "ACTIVO") === "ACTIVO";
  // El enlace de activación solo tiene sentido mientras la cuenta no se ha activado
  const cuentaPendiente = postulante?.estadoCuenta === "PENDIENTE" && !cuentaYaActiva;

  const subtitulo = proceso
    ? [postulante?.correo, proceso.puesto?.titulo, proceso.empresa?.nombre].filter(Boolean).join(" · ")
    : "";

  async function manejarCopiarEnlace() {
    if (!postulante?.id) return;
    setCopiandoEnlace(true);
    try {
      const res = await reenviarInvitacion(postulante.id);
      if (res.enlaceActivacion) {
        setEnlaceActivacion(res.enlaceActivacion);
        let copiado = false;
        try {
          await navigator.clipboard.writeText(res.enlaceActivacion);
          copiado = true;
        } catch {
          copiado = false;
        }
        toast({
          variant: "success",
          title: copiado ? "Enlace de activación copiado" : "Enlace de activación generado",
          description: copiado
            ? "Ya está en tu portapapeles. Compártelo con el postulante para que active su cuenta."
            : res.message,
        });
      }
    } catch (err) {
      if (err?.status === 409) {
        setCuentaYaActiva(true);
        toast({
          variant: "info",
          title: "Cuenta ya activa",
          description: err.message || "Este postulante ya activó su cuenta.",
        });
      } else {
        toast({
          variant: "error",
          title: "No se pudo generar el enlace",
          description: err.message,
        });
      }
    } finally {
      setCopiandoEnlace(false);
    }
  }

  function manejarImprimir() {
    window.print();
  }

  return (
    <>
      <div className="max-w-6xl space-y-6 print:hidden">
        <div>
          <Link
            to="/dashboard/postulantes"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-luwi-medio transition hover:text-luwi-profundo"
          >
            <Icon name="arrowLeft" className="h-3.5 w-3.5" />
            Volver a postulantes
          </Link>
        </div>

        <PageHeader
          icon={UsersIcon}
          title={postulante?.nombre ?? "Ficha del postulante"}
          subtitle={subtitulo}
          stats={
            proceso
              ? [
                  { label: "Proceso", value: ESTADO_PROCESO[proceso.estado] ?? "Activo" },
                  { label: "Puesto", value: proceso.puesto?.titulo ?? "—" },
                  { label: "Empresa", value: proceso.empresa?.nombre ?? "—" },
                ]
              : []
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              {postulante?.id && cuentaPendiente && (
                <ActionButton variant="fawn" disabled={copiandoEnlace} onClick={manejarCopiarEnlace}>
                  <LinkIcon className="h-4 w-4" />
                  {copiandoEnlace ? "Generando enlace…" : "Copiar enlace de activación"}
                </ActionButton>
              )}
              <ActionButton onClick={manejarImprimir} title="Imprimir o guardar reporte en PDF">
                <PrintIcon className="h-4 w-4" />
                Imprimir reporte
              </ActionButton>
            </div>
          }
        />

        {/* Respaldo visual del enlace recién generado para copiarlo a mano si hace falta */}
        {enlaceActivacion && cuentaPendiente && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-luwi-fawn/50 bg-luwi-antique/60 px-4 py-3 text-xs text-luwi-profundo">
            <span className="font-bold">Enlace de activación (vence en 48 h):</span>
            <input
              type="text"
              readOnly
              value={enlaceActivacion}
              onFocus={(e) => e.target.select()}
              aria-label="Enlace de activación generado"
              className="h-9 min-w-[240px] flex-1 rounded-xl border border-luwi-linea bg-white px-3 text-xs font-medium text-luwi-profundo"
            />
            <ActionButton
              size="sm"
              variant="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(enlaceActivacion);
                  toast({ variant: "success", title: "Enlace copiado al portapapeles" });
                } catch {
                  toast({ variant: "info", title: "Selecciona y copia el enlace manualmente" });
                }
              }}
            >
              Copiar
            </ActionButton>
          </div>
        )}

        {/* FE-7 · Evaluación previa (generar con IA, editar borrador por competencia, habilitar y ver resultado) */}
        <EvaluacionPreviaFicha
          procesoId={procesoId}
          procesoActivo={procesoActivo}
          onDatos={(data) => {
            setEvaluacionPrevia(data);
            setRefreshPropuesta((n) => n + 1);
          }}
        />

        {/* FE-10 · Propuesta de capacitación personalizada (reordenar, quitar y aprobar y asignar) */}
        <PropuestaCapacitacionFicha
          procesoId={procesoId}
          procesoActivo={procesoActivo}
          evaluacionPreviaKey={refreshPropuesta}
          onDatos={setPropuestaData}
          onAprobada={() => setRefreshFormacion((n) => n + 1)}
        />

        {/* FE-13 · Comparativa Antes y después por competencia */}
        <AntesYDespuesFicha
          resultadoPrevio={evaluacionPrevia?.resultado ?? null}
          asignacion={asignacionDatos.asignacion}
          progresoAsignacion={asignacionDatos.progreso}
          propuesta={propuestaData?.propuesta ?? null}
        />

        {/* Formación asignada (habilitación y bloqueo de cursos) */}
        <FormacionAsignada
          procesoId={procesoId}
          refreshKey={refreshFormacion}
          conEvaluacionPrevia={Boolean(evaluacionPrevia && evaluacionPrevia.estado !== "SIN_EVALUACION")}
          onProceso={setProceso}
          onDatos={({ asignacion, progreso }) => setAsignacionDatos({ asignacion, progreso })}
        />

        {/* Resultados de evaluaciones de cursos */}
        <ResultadosPostulante
          procesoId={procesoId}
          postulanteId={postulante?.id}
          onDatos={setResultadosCursos}
        />
      </div>

      {/* FE-14 · Hoja limpia para imprimir / guardar en PDF */}
      <ReporteImprimibleFicha
        proceso={proceso}
        evaluacionPrevia={evaluacionPrevia}
        propuestaData={propuestaData}
        asignacion={asignacionDatos.asignacion}
        progresoAsignacion={asignacionDatos.progreso}
        resultadosCursos={resultadosCursos}
      />
    </>
  );
}
