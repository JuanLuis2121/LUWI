import { LuwiIsotipo } from "./Logo";

/**
 * Marca de agua de LUWI para las tarjetas de bienvenida.
 * Un solo elemento muy tenue, cortado por la esquina: da profundidad
 * e identidad sin cargar la pantalla.
 */
export default function MarcaLuwi() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden md:block">
      <div className="absolute -bottom-16 right-6 h-72 w-72 rounded-full bg-luwi-fawn/30 blur-3xl" />
      <LuwiIsotipo className="absolute -bottom-14 -right-10 h-[280px] w-[355px] -rotate-[8deg] opacity-[0.08]" />
    </div>
  );
}
