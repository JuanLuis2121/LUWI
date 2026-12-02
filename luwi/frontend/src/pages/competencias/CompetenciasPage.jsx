import { useCallback, useEffect, useMemo, useState } from "react";
import ConfirmModal from "../../components/ConfirmModal";
import {
  ActionButton,
  CountPill,
  EmptyState,
  PageHeader,
  SearchBox,
  TableCard,
  TableSkeleton,
  thCls,
} from "../../components/AdminUI";
import { PlusIcon, SparkIcon } from "../../components/dashboard/icons";
import { ErrorBanner, FieldError, Label, inputCls } from "../../components/FormControls";
import ModalLuwi from "../../components/pipeline/ModalLuwi";
import { useToast } from "../../components/ui/toast";
import {
  crearCompetencia,
  desactivarCompetencia,
  editarCompetencia,
  getCompetenciasAdmin,
  reactivarCompetencia,
} from "../../services/competenciasService";

// Catálogo de competencias (FE-15). Solo el ADMIN lo gestiona.
// Los puestos y cursos usan estas competencias, y la IA arma la evaluación previa con ellas.
// Desactivar no borra: los puestos y cursos que ya la tienen la conservan.

const CATEGORIA_CLS = {
  TECNICA: "bg-luwi-cristal text-luwi-medio ring-luwi-medio/25",
  BLANDA: "bg-luwi-antique text-luwi-fawn-deep ring-luwi-fawn/45",
  OTRA: "bg-luwi-panel text-luwi-texto ring-luwi-linea",
};

const CATEGORIA_UNA = { TECNICA: "Técnica", BLANDA: "Blanda", OTRA: "Otra" };

const FILTROS = [
  { value: "", label: "Todas" },
  { value: "TECNICA", label: "Técnicas" },
  { value: "BLANDA", label: "Blandas" },
  { value: "OTRA", label: "Otras" },
  { value: "INACTIVA", label: "Desactivadas" },
];

function CategoriaBadge({ categoria }) {
  const c = categoria ?? "OTRA";
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${CATEGORIA_CLS[c] ?? CATEGORIA_CLS.OTRA}`}>
      {CATEGORIA_UNA[c] ?? c}
    </span>
  );
}

function FormularioModal({ open, inicial, onClose, onGuardada }) {
  const toast = useToast();
  const esEdicion = Boolean(inicial?._id);
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState("TECNICA");
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNombre(inicial?.nombre ?? "");
    setDescripcion(inicial?.descripcion ?? "");
    setCategoria(inicial?.categoria ?? "TECNICA");
    setErrores({});
    setErrorServidor("");
  }, [open, inicial]);

  async function guardar(e) {
    e.preventDefault();
    const datos = { nombre: nombre.trim(), descripcion: descripcion.trim(), categoria };
    const nuevos = {};
    if (datos.nombre.length < 2) nuevos.nombre = "El nombre debe tener al menos 2 caracteres.";
    if (datos.nombre.length > 80) nuevos.nombre = "El nombre no puede superar los 80 caracteres.";
    if (datos.descripcion.length > 300) nuevos.descripcion = "La descripción no puede superar los 300 caracteres.";
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setGuardando(true);
    setErrorServidor("");
    try {
      if (esEdicion) await editarCompetencia(inicial._id, datos);
      else await crearCompetencia(datos);
      toast({ variant: "success", title: esEdicion ? "Competencia actualizada" : "Competencia creada", description: datos.nombre });
      onGuardada();
      onClose();
    } catch (err) {
      setErrorServidor(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalLuwi
      open={open}
      onClose={onClose}
      bloqueado={guardando}
      icon={SparkIcon}
      title={esEdicion ? "Editar competencia" : "Nueva competencia"}
      subtitle="Los puestos y cursos la usarán para medir y cubrir brechas."
      footer={
        <>
          <ActionButton onClick={onClose} disabled={guardando}>
            Cancelar
          </ActionButton>
          <ActionButton variant="primary" type="submit" form="form-competencia" disabled={guardando}>
            {guardando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Crear competencia"}
          </ActionButton>
        </>
      }
    >
      <form id="form-competencia" onSubmit={guardar} noValidate className="space-y-4">
        <ErrorBanner>{errorServidor}</ErrorBanner>
        <div>
          <Label htmlFor="comp-nombre" required>
            Nombre
          </Label>
          <input
            id="comp-nombre"
            autoFocus
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Excel avanzado"
            className={inputCls(!!errores.nombre)}
            aria-invalid={!!errores.nombre}
          />
          <FieldError>{errores.nombre}</FieldError>
        </div>
        <fieldset>
          <legend className="mb-1.5 block text-xs font-bold text-admin-ink">Categoría</legend>
          <div className="flex flex-wrap gap-2">
            {Object.keys(CATEGORIA_UNA).map((c) => (
              <label
                key={c}
                className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold ring-1 ring-inset transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-admin-blue ${
                  categoria === c ? "bg-luwi-medio text-white ring-luwi-medio" : "bg-white text-luwi-profundo ring-admin-line hover:ring-luwi-medio/50"
                }`}
              >
                <input type="radio" name="categoria" value={c} checked={categoria === c} onChange={() => setCategoria(c)} className="sr-only" />
                {CATEGORIA_UNA[c]}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <Label htmlFor="comp-desc">Descripción</Label>
          <textarea
            id="comp-desc"
            rows={3}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Qué sabe hacer alguien que domina esta competencia."
            className={`${inputCls(!!errores.descripcion)} resize-y`}
          />
          <FieldError>{errores.descripcion}</FieldError>
        </div>
      </form>
    </ModalLuwi>
  );
}

export default function CompetenciasPage() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("");
  const [editando, setEditando] = useState(null); // null cerrado, {} nueva, objeto = edición
  const [aDesactivar, setADesactivar] = useState(null);
  const [procesando, setProcesando] = useState(false);

  const cargar = useCallback(async () => {
    setError("");
    try {
      setItems(await getCompetenciasAdmin());
    } catch (e) {
      setError(e.message);
      setItems([]);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const lista = items ?? [];
  const activas = lista.filter((c) => c.estado !== "INACTIVA");

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return (items ?? []).filter((c) => {
      if (filtro === "INACTIVA" ? c.estado !== "INACTIVA" : filtro && (c.categoria !== filtro || c.estado === "INACTIVA")) return false;
      if (!texto) return true;
      return `${c.nombre} ${c.descripcion ?? ""}`.toLowerCase().includes(texto);
    });
  }, [items, busqueda, filtro]);

  async function confirmarDesactivar() {
    setProcesando(true);
    try {
      await desactivarCompetencia(aDesactivar._id);
      toast({ variant: "success", title: "Competencia desactivada", description: aDesactivar.nombre });
      setADesactivar(null);
      cargar();
    } catch (e) {
      toast({ variant: "error", title: "No se pudo desactivar", description: e.message });
    } finally {
      setProcesando(false);
    }
  }

  async function reactivar(c) {
    try {
      await reactivarCompetencia(c._id);
      toast({ variant: "success", title: "Competencia reactivada", description: c.nombre });
      cargar();
    } catch (e) {
      toast({ variant: "error", title: "No se pudo reactivar", description: e.message });
    }
  }

  return (
    <div>
      <PageHeader
        icon={SparkIcon}
        seccion="Organización"
        title="Competencias"
        subtitle="Catálogo que usan los puestos y los cursos. La IA arma la evaluación previa con estas competencias."
        stats={[
          { label: "Activas", value: activas.length },
          { label: "Técnicas", value: activas.filter((c) => c.categoria === "TECNICA").length },
          { label: "Blandas", value: activas.filter((c) => c.categoria === "BLANDA").length },
        ]}
        action={
          <ActionButton variant="fawn" onClick={() => setEditando({})}>
            <PlusIcon className="h-4 w-4" />
            Nueva competencia
          </ActionButton>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorBanner>{error}</ErrorBanner>
        </div>
      )}

      <TableCard>
        <div className="flex flex-wrap items-center gap-3 border-b border-luwi-linea/70 px-6 py-4">
          <SearchBox value={busqueda} onChange={setBusqueda} placeholder="Buscar competencia" className="min-w-[220px] flex-1" />
          <div role="tablist" aria-label="Filtrar por categoría" className="flex flex-wrap gap-1 rounded-xl bg-luwi-panel p-1">
            {FILTROS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={filtro === f.value}
                onClick={() => setFiltro(f.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filtro === f.value ? "bg-white text-luwi-profundo shadow-sm" : "text-luwi-texto hover:text-luwi-profundo"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <CountPill>
            {visibles.length} {visibles.length === 1 ? "competencia" : "competencias"}
          </CountPill>
        </div>

        {items === null ? (
          <TableSkeleton />
        ) : visibles.length === 0 ? (
          <EmptyState
            icon={SparkIcon}
            title={lista.length === 0 ? "Aún no hay competencias" : "Ninguna competencia coincide"}
            text={lista.length === 0 ? "Crea la primera para poder asignarla a puestos y cursos." : "Prueba con otra búsqueda o filtro."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-luwi-linea/70 bg-luwi-panel/60">
                <tr>
                  <th className={thCls}>Competencia</th>
                  <th className={thCls}>Categoría</th>
                  <th className={thCls}>Estado</th>
                  <th className={`${thCls} text-right`}>Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-luwi-linea/60">
                {visibles.map((c) => {
                  const inactiva = c.estado === "INACTIVA";
                  return (
                    <tr key={c._id} className={inactiva ? "opacity-60" : ""}>
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-luwi-profundo">{c.nombre}</p>
                        {c.descripcion && <p className="mt-0.5 max-w-md text-xs text-luwi-texto">{c.descripcion}</p>}
                      </td>
                      <td className="px-6 py-3.5">
                        <CategoriaBadge categoria={c.categoria} />
                      </td>
                      <td className="px-6 py-3.5 text-xs font-semibold">
                        {inactiva ? <span className="text-luwi-texto">Desactivada</span> : <span className="text-luwi-medio">Activa</span>}
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex justify-end gap-2">
                          <ActionButton size="sm" variant="edit" onClick={() => setEditando(c)}>
                            Editar
                          </ActionButton>
                          {inactiva ? (
                            <ActionButton size="sm" onClick={() => reactivar(c)}>
                              Reactivar
                            </ActionButton>
                          ) : (
                            <ActionButton size="sm" variant="danger" onClick={() => setADesactivar(c)}>
                              Desactivar
                            </ActionButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </TableCard>

      <FormularioModal open={editando !== null} inicial={editando} onClose={() => setEditando(null)} onGuardada={cargar} />

      <ConfirmModal
        open={!!aDesactivar}
        title="Desactivar competencia"
        message={
          aDesactivar
            ? `¿Desactivar "${aDesactivar.nombre}"? Ya no se podrá elegir en puestos nuevos, pero los puestos y cursos que la tienen la conservan.`
            : ""
        }
        confirmLabel="Desactivar"
        loadingLabel="Desactivando…"
        loading={procesando}
        onConfirm={confirmarDesactivar}
        onCancel={() => setADesactivar(null)}
      />
    </div>
  );
}
