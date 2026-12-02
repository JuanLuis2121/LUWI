import { useState } from "react";
import ModalLuwi from "./ModalLuwi";
import { ActionButton } from "../AdminUI";
import { FieldError, Label, inputCls } from "../FormControls";
import { UsersIcon } from "./Piezas";
import { crearPostulante } from "../../services/procesosService";

const VACIO = { nombre: "", correo: "", telefono: "", habilidades: "", puestoId: "" };
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Inscribir un postulante en un puesto (BE-5 / FE-5).
 * El backend crea su cuenta pendiente, abre su proceso de formación en ese puesto
 * y le envía la invitación por correo.
 * - puestos: [{ id, titulo, empresaNombre }]. El ADMIN ve los de todas las empresas.
 * - onCreado(respuesta): la página recarga el pipeline y muestra el aviso.
 */
export default function NuevoPostulanteModal({ open, puestos, onClose, onCreado }) {
  const [form, setForm] = useState(VACIO);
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

  const cerrar = () => {
    if (guardando) return;
    setForm(VACIO);
    setErrores({});
    setError("");
    onClose();
  };

  const guardar = async (e) => {
    e?.preventDefault();
    const nuevos = {};
    if (!form.nombre.trim()) nuevos.nombre = "Escribe el nombre completo.";
    if (!CORREO_VALIDO.test(form.correo.trim())) nuevos.correo = "Escribe un correo válido.";
    if (!form.puestoId) nuevos.puestoId = "Selecciona el puesto al que se inscribe.";
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setGuardando(true);
    setError("");
    try {
      const respuesta = await crearPostulante({
        nombre: form.nombre.trim(),
        correo: form.correo.trim(),
        telefono: form.telefono.trim() || undefined,
        habilidades: form.habilidades
          .split(",")
          .map((h) => h.trim())
          .filter(Boolean),
        puestoId: form.puestoId,
      });
      setForm(VACIO);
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
          <ActionButton variant="primary" onClick={guardar} disabled={guardando}>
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
          <Label htmlFor="np-habilidades">Habilidades</Label>
          <input id="np-habilidades" value={form.habilidades} onChange={cambiar("habilidades")} className={inputCls(false)} placeholder="Excel, atención al cliente, inglés" />
          <p className="mt-1.5 text-[11px] text-luwi-texto/70">Sepáralas con comas.</p>
        </div>
        <div>
          <Label htmlFor="np-puesto" required>
            Puesto
          </Label>
          <select id="np-puesto" value={form.puestoId} onChange={cambiar("puestoId")} className={inputCls(errores.puestoId)}>
            <option value="">{puestos.length ? "Selecciona el puesto" : "No hay puestos registrados"}</option>
            {puestos.map((p) => (
              <option key={p.id} value={p.id}>
                {variasEmpresas && p.empresaNombre ? `${p.titulo} · ${p.empresaNombre}` : p.titulo}
              </option>
            ))}
          </select>
          <FieldError>{errores.puestoId}</FieldError>
          <p className="mt-1.5 text-[11px] text-luwi-texto/70">Se abre su proceso de formación en este puesto.</p>
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-600">{error}</p>}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </ModalLuwi>
  );
}
