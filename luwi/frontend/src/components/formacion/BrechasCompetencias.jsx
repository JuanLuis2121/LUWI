// Brechas del postulante en su ficha (FE-9).
// Radar de competencias (lo que pide el puesto frente a lo que obtuvo), tabla con el nivel
// de cada competencia y el resumen que redactó la IA.
// El nivel lo calculan las reglas del backend: DOMINA 80 % o más, PARCIAL 50-79 %, BRECHA menos de 50 %.

const ESPERADO = 80; // umbral de "Domina": lo que el puesto espera de cada competencia

export const NIVEL_META = {
  DOMINA: { label: "Domina", cls: "bg-luwi-cristal text-luwi-medio ring-luwi-medio/25", color: "#3B45C9" },
  PARCIAL: { label: "Parcial", cls: "bg-luwi-antique text-luwi-fawn-deep ring-luwi-fawn/45", color: "#B08A4E" },
  BRECHA: { label: "Brecha", cls: "bg-red-50 text-red-700 ring-red-200", color: "#DC2626" },
};

const ORDEN_NIVEL = { BRECHA: 0, PARCIAL: 1, DOMINA: 2 };

function NivelBadge({ nivel }) {
  const nv = NIVEL_META[nivel] ?? NIVEL_META.PARCIAL;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${nv.cls}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: nv.color }} />
      {nv.label}
    </span>
  );
}

// Corta los nombres largos para que quepan alrededor del radar.
const corto = (t = "", max = 18) => (t.length > max ? `${t.slice(0, max - 1)}…` : t);

function Radar({ datos }) {
  const n = datos.length;
  const size = 340;
  const c = size / 2;
  const r = 110;
  const angulo = (i) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const punto = (i, pct) => {
    const a = angulo(i);
    const d = (r * Math.max(0, Math.min(100, pct))) / 100;
    return [c + d * Math.cos(a), c + d * Math.sin(a)];
  };
  const poligono = (valores) => valores.map((v, i) => punto(i, v).join(",")).join(" ");

  const anillos = [25, 50, 75, 100];
  const obtenido = datos.map((d) => d.porcentaje ?? 0);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`Radar de competencias: ${datos.map((d) => `${d.nombre} ${Math.round(d.porcentaje ?? 0)}%`).join(", ")}`}
      className="mx-auto h-auto w-full max-w-[340px]"
    >
      {/* Rejilla */}
      {anillos.map((a) => (
        <polygon key={a} points={poligono(datos.map(() => a))} fill="none" stroke="#E3E6F5" strokeWidth="1" />
      ))}
      {datos.map((_, i) => {
        const [x, y] = punto(i, 100);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="#E3E6F5" strokeWidth="1" />;
      })}

      {/* Lo que pide el puesto */}
      <polygon
        points={poligono(datos.map(() => ESPERADO))}
        fill="rgba(209,177,124,0.12)"
        stroke="#B08A4E"
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />

      {/* Lo que obtuvo */}
      <polygon points={poligono(obtenido)} fill="rgba(59,69,201,0.18)" stroke="#3B45C9" strokeWidth="2" strokeLinejoin="round" />
      {datos.map((d, i) => {
        const [x, y] = punto(i, d.porcentaje ?? 0);
        return <circle key={i} cx={x} cy={y} r="4" fill={(NIVEL_META[d.nivel] ?? NIVEL_META.PARCIAL).color} stroke="#fff" strokeWidth="1.5" />;
      })}

      {/* Etiquetas */}
      {datos.map((d, i) => {
        const a = angulo(i);
        const x = c + (r + 18) * Math.cos(a);
        const y = c + (r + 18) * Math.sin(a);
        const cos = Math.cos(a);
        const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
        return (
          <text key={i} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize="10.5" fontWeight="600" fill="#111652">
            <title>{d.nombre}</title>
            {corto(d.nombre)}
            <tspan x={x} dy="12" fontSize="10" fontWeight="700" fill={(NIVEL_META[d.nivel] ?? NIVEL_META.PARCIAL).color}>
              {Math.round(d.porcentaje ?? 0)}%
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}

export default function BrechasCompetencias({ resultado }) {
  const lista = [...(resultado?.resultadoPorCompetencia ?? [])];
  if (lista.length === 0 && !resultado?.resumen) return null;

  // Tabla: primero las brechas, luego lo parcial y al final lo que domina.
  const ordenadas = [...lista].sort(
    (a, b) => (ORDEN_NIVEL[a.nivel] ?? 1) - (ORDEN_NIVEL[b.nivel] ?? 1) || (a.porcentaje ?? 0) - (b.porcentaje ?? 0)
  );
  const cuenta = (nivel) => lista.filter((r) => r.nivel === nivel).length;

  return (
    <div className="space-y-4">
      {lista.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <div className="rounded-2xl border border-luwi-linea bg-white p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-luwi-texto">Radar de competencias</p>
            {lista.length >= 3 ? (
              <Radar datos={lista} />
            ) : (
              // Con menos de 3 ejes un radar no se lee: barras simples.
              <div className="mt-4 space-y-3">
                {lista.map((d) => (
                  <div key={d.competencia}>
                    <p className="mb-1 flex justify-between text-xs font-semibold text-luwi-profundo">
                      {d.nombre} <span>{Math.round(d.porcentaje ?? 0)}%</span>
                    </p>
                    <div className="relative h-2.5 rounded-full bg-luwi-antique">
                      <div className="h-full rounded-full bg-colonial-progress" style={{ width: `${d.porcentaje ?? 0}%` }} />
                      <span className="absolute top-[-3px] h-4 w-0.5 bg-luwi-fawn-deep" style={{ left: `${ESPERADO}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-2 flex flex-wrap justify-center gap-4 text-[11px] font-semibold text-luwi-texto">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-5 border-t-2 border-dashed border-luwi-fawn-deep" /> Lo que pide el puesto ({ESPERADO} %)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-luwi-tecno/60" /> Lo que obtuvo
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {["BRECHA", "PARCIAL", "DOMINA"].map((nivel) => (
                <div key={nivel} className="rounded-2xl border border-luwi-linea bg-luwi-panel p-3 text-center">
                  <p className="text-2xl font-extrabold" style={{ color: NIVEL_META[nivel].color }}>
                    {cuenta(nivel)}
                  </p>
                  <p className="text-[11px] font-semibold text-luwi-texto">{NIVEL_META[nivel].label}</p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-luwi-linea">
              <table className="w-full text-left text-sm text-luwi-profundo">
                <thead className="border-b border-luwi-linea bg-luwi-panel text-[11px] uppercase tracking-[0.1em] text-luwi-texto/75">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Competencia</th>
                    <th className="px-4 py-2.5 font-bold">Aciertos</th>
                    <th className="px-4 py-2.5 font-bold">Dominio</th>
                    <th className="px-4 py-2.5 font-bold">Nivel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luwi-linea/70">
                  {ordenadas.map((r) => (
                    <tr key={r.competencia}>
                      <td className="px-4 py-3 font-semibold">{r.nombre}</td>
                      <td className="px-4 py-3 text-xs text-luwi-texto">
                        {r.correctas}/{r.total}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-luwi-antique">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, r.porcentaje ?? 0))}%`,
                                background: (NIVEL_META[r.nivel] ?? NIVEL_META.PARCIAL).color,
                              }}
                            />
                          </div>
                          <span className="text-xs font-bold">{Math.round(r.porcentaje ?? 0)}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <NivelBadge nivel={r.nivel} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {resultado?.resumen && (
        <div className="rounded-2xl border border-luwi-fawn/45 bg-luwi-antique/55 p-4 text-sm leading-relaxed text-luwi-profundo">
          <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-luwi-fawn-deep">Resumen</p>
          <p className="whitespace-pre-line">{resultado.resumen}</p>
          <p className="mt-2 text-[11px] text-luwi-texto">
            Es una recomendación de apoyo. La decisión final es de la empresa.
          </p>
        </div>
      )}
    </div>
  );
}
