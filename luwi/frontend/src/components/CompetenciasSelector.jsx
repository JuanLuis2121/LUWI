import { useMemo, useState } from "react";
import { CATEGORIAS_COMPETENCIA } from "../services/competenciasService";

// Selector múltiple de competencias del catálogo, agrupadas por categoría (FE-6).
// value: arreglo de ids. catalogo: [{ _id, nombre, categoria, descripcion }].
// Si el puesto ya tiene una competencia desactivada, se sigue mostrando para poder quitarla.
export default function CompetenciasSelector({
  id,
  value = [],
  catalogo = [],
  extras = [],
  disabled,
  error,
  max = 20,
  onChange,
}) {
  const [filtro, setFiltro] = useState("");
  const seleccion = useMemo(() => new Set(value.map(String)), [value]);

  // Catálogo + las ya asignadas que no vengan en él (por ejemplo, desactivadas).
  const opciones = useMemo(() => {
    const porId = new Map(catalogo.map((c) => [String(c._id ?? c.id), c]));
    for (const e of extras) {
      const eid = String(e._id ?? e.id);
      if (!porId.has(eid)) porId.set(eid, { ...e, inactiva: true });
    }
    return [...porId.values()];
  }, [catalogo, extras]);

  const grupos = useMemo(() => {
    const texto = filtro.trim().toLowerCase();
    const visibles = opciones.filter((c) => !texto || c.nombre?.toLowerCase().includes(texto));
    return Object.entries(CATEGORIAS_COMPETENCIA)
      .map(([clave, nombre]) => ({
        clave,
        nombre,
        items: visibles
          .filter((c) => (c.categoria ?? "OTRA") === clave)
          .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
      }))
      .filter((g) => g.items.length > 0);
  }, [opciones, filtro]);

  const elegidas = opciones.filter((c) => seleccion.has(String(c._id ?? c.id)));

  function alternar(cid) {
    if (disabled) return;
    const sid = String(cid);
    if (seleccion.has(sid)) {
      onChange(value.filter((v) => String(v) !== sid));
    } else if (value.length < max) {
      onChange([...value, sid]);
    }
  }

  if (disabled) {
    return elegidas.length === 0 ? (
      <p className="rounded-2xl border-2 border-admin-line bg-admin-bg px-4 py-3 text-sm text-admin-muted">
        Sin competencias asignadas.
      </p>
    ) : (
      <div className="flex flex-wrap gap-2 rounded-2xl border-2 border-admin-line bg-admin-bg px-4 py-3">
        {elegidas.map((c) => (
          <span
            key={c._id ?? c.id}
            className="rounded-full bg-luwi-cristal px-3 py-1 text-xs font-semibold text-luwi-medio ring-1 ring-inset ring-luwi-medio/25"
          >
            {c.nombre}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div
      id={id}
      className={`rounded-2xl border-2 bg-admin-bg p-4 ${error ? "border-admin-danger" : "border-admin-line"}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <input
          type="search"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          placeholder="Buscar competencia"
          aria-label="Buscar competencia"
          className="min-w-0 flex-1 rounded-xl border border-admin-line bg-white px-3 py-2 text-sm text-admin-ink outline-none focus:border-admin-blue focus:ring-4 focus:ring-admin-blue/10"
        />
        <span className="text-xs font-semibold text-luwi-texto">
          {value.length} de {max} seleccionadas
        </span>
      </div>

      {opciones.length === 0 ? (
        <p className="py-3 text-center text-sm text-admin-muted">
          El catálogo de competencias está vacío. El ADMIN puede cargarlas en Competencias.
        </p>
      ) : grupos.length === 0 ? (
        <p className="py-3 text-center text-sm text-admin-muted">Ninguna competencia coincide con la búsqueda.</p>
      ) : (
        <div className="max-h-64 space-y-4 overflow-y-auto pr-1">
          {grupos.map((g) => (
            <fieldset key={g.clave}>
              <legend className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-luwi-texto/70">
                {g.nombre}
              </legend>
              <div className="flex flex-wrap gap-2">
                {g.items.map((c) => {
                  const cid = String(c._id ?? c.id);
                  const activa = seleccion.has(cid);
                  const lleno = !activa && value.length >= max;
                  return (
                    <button
                      key={cid}
                      type="button"
                      aria-pressed={activa}
                      disabled={lleno}
                      title={c.descripcion || (c.inactiva ? "Competencia desactivada" : undefined)}
                      onClick={() => alternar(cid)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-blue disabled:cursor-not-allowed disabled:opacity-40 ${
                        activa
                          ? "bg-luwi-medio text-white ring-luwi-medio"
                          : "bg-white text-luwi-profundo ring-admin-line hover:ring-luwi-medio/50"
                      }`}
                    >
                      {activa ? "✓ " : ""}
                      {c.nombre}
                      {c.inactiva ? " (desactivada)" : ""}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      )}
    </div>
  );
}
