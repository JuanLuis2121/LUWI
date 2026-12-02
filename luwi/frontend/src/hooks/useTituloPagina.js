import { useEffect } from "react";

/** Pone el nombre de la pantalla en la pestaña del navegador ("Postulantes · LUWI"). */
export default function useTituloPagina(titulo) {
  useEffect(() => {
    document.title = titulo ? `${titulo} · LUWI` : "LUWI";
  }, [titulo]);
}
