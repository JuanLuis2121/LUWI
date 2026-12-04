import { useEffect, useMemo, useRef, useState } from "react";
import ModalLuwi from "./ModalLuwi";
import { ActionButton } from "../AdminUI";
import { FieldError, Label, inputCls } from "../FormControls";
import { UsersIcon } from "./Piezas";
import { crearPostulante } from "../../services/procesosService";
import { puestosService } from "../../services/puestosService";
import { getCompetencias } from "../../services/competenciasService";
import { empresasService } from "../../services/empresasService";

const VACIO = { nombre: "", correo: "", telefono: "", puestoId: "" };
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Búsqueda sin tildes ni mayúsculas
const normalizar = (t) =>
  String(t ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const chipCls = (activo) =>
  `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition focus:outline-none focus-visible:ring-2 focus-visible:ring-luwi-tecno ${
    activo
      ? "bg-luwi-medio text-white ring-luwi-medio"
      : "bg-white text-luwi-texto ring-luwi-linea hover:ring-luwi-medio/40"
  }`;

// ---------------------------------------------------------------------------
// Selector de puesto con buscador (Mejora 5)
// ---------------------------------------------------------------------------
function SelectorPuesto({ puestos, valor, onElegir, onCrear, error, variasEmpresas }) {
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const cajaRef = useRef(null);

  const elegido = puestos.find((p) => p.id === valor) ?? null;
  const etiqueta = (p) => (variasEmpresas && p.empresaNombre ? `${p.titulo} · ${p.empresaNombre}` : p.titulo);

  const filtrados = useMemo(() => {
    const q = normalizar(texto);
    if (!q) return puestos;
    return puestos.filter((p) => normalizar(`${p.titulo} ${p.empresaNombre ?? ""}`).includes(q));
  }, [puestos, texto]);

  const hayExacto = puestos.some((p) => normalizar(p.titulo) === normalizar(texto));
  const puedeCrear = texto.trim().length >= 3 && !hayExacto;
  const opciones = [...filtrados.map((p) => ({ tipo: "puesto", p })), ...(puedeCrear ? [{ tipo: "crear" }] : [])];

  // Cerrar al hacer clic fuera
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => {
      if (cajaRef.current && !cajaRef.current.contains(e.target)) setAbierto(false);
    };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);

  const elegir = (op) => {
    if (!op) return;
    if (op.tipo === "crear") onCrear(texto.trim());
    else onElegir(op.p.id);
    setTexto("");
    setAbierto(false);
  };

  const teclado = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAbierto(true);
      setActivo((i) => Math.min(i + 1, opciones.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && abierto) {
      e.preventDefault();
      elegir(opciones[activo]);
    } else if (e.key === "Escape") {
      setAbierto(false);
    }
  };

  if (elegido && !abierto) {
    return (
      <div className="flex items-center gap-2">
        <div className={`${inputCls(false)} flex items-center justify-between`}>
          <span className="truncate font-semibold text-luwi-profundo">{etiqueta(elegido)}</span>
        </div>
        <ActionButton
          onClick={() => {
            onElegir("");
            setAbierto(true);
          }}
        >
          Cambiar
        </ActionButton>
      </div>
    );
  }

  return (
    <div ref={cajaRef} className="relative">
      <input
        id="np-puesto"
        role="combobox"
        aria-expanded={abierto}
        aria-controls="np-puesto-lista"
        aria-autocomplete="list"
        autoComplete="off"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setActivo(0);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onKeyDown={teclado}
        className={inputCls(error)}
        placeholder={puestos.length ? "Busca o escribe el puesto" : "Escribe el nombre del puesto para crearlo"}
      />
      {abierto && (
        <ul
          id="np-puesto-lista"
          role="listbox"
          className="mt-1.5 max-h-56 w-full overflow-auto rounded-2xl border border-luwi-linea bg-white p-1.5 shadow-[0_18px_40px_-24px_rgba(17,22,82,0.35)]"
        >
          {opciones.length === 0 && (
            <li className="px-3 py-2.5 text-sm text-luwi-texto">
              {puestos.length ? "No hay puestos con ese nombre." : "Todavía no hay puestos. Escribe uno para crearlo."}
            </li>
          )}
          {opciones.map((op, i) => (
            <li
              key={op.tipo === "crear" ? "crear" : op.p.id}
              role="option"
              aria-selected={i === activo}
              onMouseEnter={() => setActivo(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                elegir(op);
              }}
              className={`cursor-pointer rounded-xl px-3 py-2.5 text-sm ${
                i === activo ? "bg-luwi-cristal text-luwi-profundo" : "text-luwi-profundo"
              } ${op.tipo === "crear" ? "border-t border-luwi-linea/70 font-semibold text-luwi-medio" : ""}`}
            >
              {op.tipo === "crear" ? (
                <>+ Crear el puesto «{texto.trim()}»</>
              ) : (
                <span className="flex items-center justify-between gap-3">
                  <span className="truncate">{etiqueta(op.p)}</span>
                  {op.p.competencias?.length > 0 && (
                    <span className="shrink-0 text-[11px] text-luwi-texto/80">
                      {op.p.competencias.length} {op.p.competencias.length === 1 ? "competencia" : "competencias"}
                    </span>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Crear un puesto sin salir del formulario (Mejora 5)
// ---------------------------------------------------------------------------
function CrearPuesto({ tituloInicial, esAdmin, onCreado, onCancelar }) {
  const [datos, setDatos] = useState({ titulo: tituloInicial, descripcion: "", requisitos: "", empresaId: "" });
  const [competencias, setCompetencias] = useState([]);
  const [elegidas, setElegidas] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    getCompetencias()
      .then(setCompetencias)
      .catch(() => setCompetencias([]));
    if (esAdmin) {
      empresasService
        .list()
        .then(setEmpresas)
        .catch(() => setEmpresas([]));
    }
  }, [esAdmin]);

  const cambiar = (campo) => (e) => {
    setDatos((d) => ({ ...d, [campo]: e.target.value }));
    setErrores((x) => ({ ...x, [campo]: undefined }));
  };

  const alternar = (id) => setElegidas((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  const crear = async () => {
    const nuevos = {};
    if (datos.titulo.trim().length < 3) nuevos.titulo = "El título debe tener al menos 3 caracteres.";
    if (!datos.descripcion.trim()) nuevos.descripcion = "Describe brevemente el puesto.";
    if (!datos.requisitos.trim()) nuevos.requisitos = "Escribe los requisitos del puesto.";
    if (esAdmin && !datos.empresaId) nuevos.empresaId = "Selecciona la empresa.";
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setGuardando(true);
    setError("");
    try {
      const puesto = await puestosService.create({
        titulo: datos.titulo.trim(),
        descripcion: datos.descripcion.trim(),
        requisitos: datos.requisitos.trim(),
        competencias: elegidas,
        ...(esAdmin ? { empresaId: datos.empresaId } : {}),
      });
      const empresa = empresas.find((e) => String(e.id) === String(datos.empresaId));
      onCreado({
        id: String(puesto.id),
        titulo: puesto.titulo,
        empresaId: puesto.empresaId ? String(puesto.empresaId) : null,
        empresaNombre: empresa?.nombre ?? "",
        competencias: (puesto.competenciasInfo ?? []).map((c) => ({ _id: String(c._id), nombre: c.nombre })),
      });
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-luwi-linea bg-luwi-panel p-4">
      <p className="text-sm font-semibold text-luwi-profundo">Nuevo puesto</p>
      {esAdmin && (
        <div>
          <Label htmlFor="cp-empresa" required>
            Empresa
          </Label>
          <select id="cp-empresa" value={datos.empresaId} onChange={cambiar("empresaId")} className={inputCls(errores.empresaId)}>
            <option value="">Selecciona la empresa</option>
            {empresas.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </select>
          <FieldError>{errores.empresaId}</FieldError>
        </div>
      )}
      <div>
        <Label htmlFor="cp-titulo" required>
          Título
        </Label>
        <input id="cp-titulo" value={datos.titulo} onChange={cambiar("titulo")} className={inputCls(errores.titulo)} autoFocus />
        <FieldError>{errores.titulo}</FieldError>
      </div>
      <div>
        <Label htmlFor="cp-descripcion" required>
          Descripción
        </Label>
        <textarea
          id="cp-descripcion"
          rows={2}
          value={datos.descripcion}
          onChange={cambiar("descripcion")}
          className={inputCls(errores.descripcion)}
          placeholder="Qué hace la persona en este puesto"
        />
        <FieldError>{errores.descripcion}</FieldError>
      </div>
      <div>
        <Label htmlFor="cp-requisitos" required>
          Requisitos
        </Label>
        <textarea
          id="cp-requisitos"
          rows={2}
          value={datos.requisitos}
          onChange={cambiar("requisitos")}
          className={inputCls(errores.requisitos)}
          placeholder="Estudios, experiencia o conocimientos que se piden"
        />
        <FieldError>{errores.requisitos}</FieldError>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-luwi-profundo">Competencias que exige</p>
        {competencias.length === 0 ? (
          <p className="text-xs text-luwi-texto">No hay competencias en el catálogo.</p>
        ) : (
          <div className="flex max-h-32 flex-wrap gap-1.5 overflow-auto">
            {competencias.map((c) => (
              <button
                key={c._id}
                type="button"
                aria-pressed={elegidas.includes(c._id)}
                onClick={() => alternar(c._id)}
                className={chipCls(elegidas.includes(c._id))}
              >
                {c.nombre}
              </button>
            ))}
          </div>
        )}
        <p className="mt-1.5 text-[11px] text-luwi-texto/70">Con ellas se arma la evaluación previa del postulante.</p>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <ActionButton size="sm" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </ActionButton>
        <ActionButton size="sm" variant="primary" onClick={crear} disabled={guardando}>
          {guardando ? "Creando…" : "Crear puesto"}
        </ActionButton>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

/**
 * Inscribir un postulante en un puesto (BE-5 / FE-5 · Mejora 5).
 * El backend crea su cuenta pendiente, abre su proceso de formación en ese puesto
 * y le envía la invitación por correo.
 * - puestos: [{ id, titulo, empresaId, empresaNombre, competencias: [{ _id, nombre }] }].
 * - esAdmin: el ADMIN elige la empresa al crear un puesto.
 * - onPuestoCreado(puesto): la página agrega el puesto nuevo a su lista.
 * - onCreado(respuesta): la página recarga el pipeline y muestra el aviso.
 */
export default function NuevoPostulanteModal({ open, puestos, esAdmin = false, onPuestoCreado, onClose, onCreado }) {
  const [form, setForm] = useState(VACIO);
  const [marcadas, setMarcadas] = useState([]); // nombres de competencias del puesto que ya tiene
  const [otras, setOtras] = useState([]);
  const [otraTexto, setOtraTexto] = useState("");
  const [creandoPuesto, setCreandoPuesto] = useState(null); // título inicial o null
  const [errores, setErrores] = useState({});
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  if (!open) return null;

  const cambiar = (campo) => (e) => {
    setForm((f) => ({ ...f, [campo]: e.target.value }));
    setErrores((x) => ({ ...x, [campo]: undefined }));
  };

  // Si hay puestos de varias empresas (ADMIN), se muestra la empresa junto al puesto
  const variasEmpresas = new Set(puestos.map((p) => p.empresaNombre || p.empresaId)).size > 1;
  const puesto = puestos.find((p) => p.id === form.puestoId) ?? null;
  const competenciasPuesto = puesto?.competencias ?? [];

  const elegirPuesto = (id) => {
    setForm((f) => ({ ...f, puestoId: id }));
    setMarcadas([]);
    setErrores((x) => ({ ...x, puestoId: undefined }));
  };

  const alternar = (nombre) => setMarcadas((l) => (l.includes(nombre) ? l.filter((x) => x !== nombre) : [...l, nombre]));

  const agregarOtra = (valor = otraTexto) => {
    const nuevas = valor
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);
    if (!nuevas.length) return;
    setOtras((l) => {
      const existentes = new Set([...l, ...marcadas].map(normalizar));
      const sinRepetir = nuevas.filter((h) => !existentes.has(normalizar(h)));
      return [...l, ...sinRepetir];
    });
    setOtraTexto("");
  };

  const cerrar = () => {
    if (guardando) return;
    setForm(VACIO);
    setMarcadas([]);
    setOtras([]);
    setOtraTexto("");
    setCreandoPuesto(null);
    setErrores({});
    setError("");
    onClose();
  };

  const guardar = async (e) => {
    e?.preventDefault();
    if (creandoPuesto !== null) return; // primero se termina o cancela el puesto nuevo
    const nuevos = {};
    if (!form.nombre.trim()) nuevos.nombre = "Escribe el nombre completo.";
    if (!CORREO_VALIDO.test(form.correo.trim())) nuevos.correo = "Escribe un correo válido.";
    if (!form.puestoId) nuevos.puestoId = "Selecciona el puesto al que se inscribe.";
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    // Lo que quedó escrito sin presionar Enter también cuenta
    const pendientes = otraTexto
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);
    const vistas = new Set();
    const habilidades = [...marcadas, ...otras, ...pendientes].filter((h) => {
      const k = normalizar(h);
      if (vistas.has(k)) return false;
      vistas.add(k);
      return true;
    });

    setGuardando(true);
    setError("");
    try {
      const respuesta = await crearPostulante({
        nombre: form.nombre.trim(),
        correo: form.correo.trim(),
        telefono: form.telefono.trim() || undefined,
        habilidades,
        puestoId: form.puestoId,
      });
      setForm(VACIO);
      setMarcadas([]);
      setOtras([]);
      setOtraTexto("");
      setGuardando(false);
      await onCreado(respuesta);
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <ModalLuwi
      open
      onClose={cerrar}
      bloqueado={guardando}
      icon={UsersIcon}
      title="Nuevo postulante"
      subtitle="Le enviaremos una invitación por correo para que active su cuenta."
      footer={
        <>
          <ActionButton onClick={cerrar} disabled={guardando}>
            Cancelar
          </ActionButton>
          <ActionButton variant="primary" onClick={guardar} disabled={guardando || creandoPuesto !== null}>
            {guardando ? "Registrando..." : "Registrar e invitar"}
          </ActionButton>
        </>
      }
    >
      <form onSubmit={guardar} noValidate className="space-y-4">
        <div>
          <Label htmlFor="np-nombre" required>
            Nombre completo
          </Label>
          <input id="np-nombre" value={form.nombre} onChange={cambiar("nombre")} className={inputCls(errores.nombre)} placeholder="Ej. Ana Martínez" autoFocus />
          <FieldError>{errores.nombre}</FieldError>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="np-correo" required>
              Correo
            </Label>
            <input id="np-correo" type="email" value={form.correo} onChange={cambiar("correo")} className={inputCls(errores.correo)} placeholder="ana@correo.com" />
            <FieldError>{errores.correo}</FieldError>
          </div>
          <div>
            <Label htmlFor="np-telefono">Teléfono</Label>
            <input id="np-telefono" value={form.telefono} onChange={cambiar("telefono")} className={inputCls(false)} placeholder="809-000-0000" />
          </div>
        </div>

        <div>
          <Label htmlFor="np-puesto" required>
            Puesto
          </Label>
          {creandoPuesto !== null ? (
            <CrearPuesto
              tituloInicial={creandoPuesto}
              esAdmin={esAdmin}
              onCancelar={() => setCreandoPuesto(null)}
              onCreado={(nuevo) => {
                onPuestoCreado?.(nuevo);
                setCreandoPuesto(null);
                elegirPuesto(nuevo.id);
              }}
            />
          ) : (
            <>
              <SelectorPuesto
                puestos={puestos}
                valor={form.puestoId}
                onElegir={elegirPuesto}
                onCrear={(titulo) => setCreandoPuesto(titulo)}
                error={errores.puestoId}
                variasEmpresas={variasEmpresas}
              />
              <FieldError>{errores.puestoId}</FieldError>
              <p className="mt-1.5 text-[11px] text-luwi-texto/70">
                Se abre su proceso de formación en este puesto. Si no aparece, escríbelo para crearlo.
              </p>
            </>
          )}
        </div>

        {puesto && creandoPuesto === null && (
          <div className="space-y-3 rounded-2xl border border-luwi-linea p-4">
            <div>
              <p className="text-sm font-semibold text-luwi-profundo">Habilidades que pide el puesto</p>
              <p className="text-xs text-luwi-texto">Marca las que la persona ya tiene.</p>
            </div>
            {competenciasPuesto.length === 0 ? (
              <p className="text-xs text-luwi-texto">Este puesto todavía no tiene competencias registradas.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {competenciasPuesto.map((c) => {
                  const activa = marcadas.includes(c.nombre);
                  return (
                    <button key={c._id} type="button" aria-pressed={activa} onClick={() => alternar(c.nombre)} className={chipCls(activa)}>
                      {activa && <span aria-hidden="true">✓</span>}
                      {c.nombre}
                    </button>
                  );
                })}
              </div>
            )}

            <div>
              <Label htmlFor="np-otras">Otras habilidades</Label>
              <div className="flex gap-2">
                <input
                  id="np-otras"
                  value={otraTexto}
                  onChange={(e) => setOtraTexto(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      agregarOtra();
                    }
                  }}
                  className={inputCls(false)}
                  placeholder="Ej. Inglés, Excel avanzado"
                />
                <ActionButton onClick={() => agregarOtra()} disabled={!otraTexto.trim()}>
                  Agregar
                </ActionButton>
              </div>
              {otras.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {otras.map((h) => (
                    <span key={h} className="inline-flex items-center gap-1.5 rounded-full bg-luwi-antique px-3 py-1 text-xs font-semibold text-luwi-fawn-deep">
                      {h}
                      <button
                        type="button"
                        aria-label={`Quitar ${h}`}
                        onClick={() => setOtras((l) => l.filter((x) => x !== h))}
                        className="rounded-full px-1 leading-none hover:bg-white/60"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {error && <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-600">{error}</p>}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </ModalLuwi>
  );
}
