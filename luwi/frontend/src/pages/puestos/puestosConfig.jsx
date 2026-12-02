import { puestosService } from "../../services/puestosService";
import { empresasService } from "../../services/empresasService";
import Icon from "../../components/Icon";
import { Badge, Bubble } from "../../components/AdminUI";
import { BriefcaseIcon } from "../../components/dashboard/icons";
import { DrawerField } from "../../components/ui/Drawer";
import { esAdmin } from "../../utils/accesos";
import { getCompetencias } from "../../services/competenciasService";

// Nombres de las competencias del puesto, para la vista rápida.
const ListaCompetencias = ({ puesto }) => {
  const info = puesto.competenciasInfo ?? [];
  if (info.length === 0) return "Sin competencias asignadas";
  return (
    <span className="flex flex-wrap gap-1.5">
      {info.map((c) => (
        <Badge key={c._id}>{c.nombre}</Badge>
      ))}
    </span>
  );
};

const empresaNombre = (i, lookups) =>
  lookups.empresas?.find((e) => e.id === i.empresaId)?.nombre ?? "—";

export const puestosConfig = {
  basePath: "/dashboard/puestos",
  title: "Puestos",
  icon: BriefcaseIcon,
  subtitle: "Puestos de cada empresa y las competencias que exigen.",
  newLabel: "Nuevo puesto",
  backLabel: "Volver a Puestos",
  searchPlaceholder: "Buscar por título, empresa o descripción",
  countWords: ["puesto", "puestos"],
  formTitles: {
    create: "Nuevo puesto",
    edit: "Editar puesto",
    view: "Detalle del puesto",
  },
  formSubtitles: {
    create: "Las competencias que elijas se usan para armar la evaluación previa.",
    edit: "Las competencias que elijas se usan para armar la evaluación previa.",
    view: "",
  },
  service: puestosService,
  lookups: { empresas: () => empresasService.list(), competencias: () => getCompetencias() },
  searchText: (i, lookups) =>
    `${i.titulo} ${empresaNombre(i, lookups)} ${i.descripcion}`,

  // Filtros de la barra de herramientas
  filters: [
    {
      key: "empresa",
      label: "Empresa",
      value: (i) => i.empresaId ?? "",
      options: (items, lookups) =>
        [...new Set(items.map((i) => i.empresaId).filter(Boolean))]
          .map((id) => ({ value: id, label: lookups.empresas?.find((e) => e.id === id)?.nombre ?? "Sin nombre" }))
          .sort((a, b) => a.label.localeCompare(b.label)),
    },
  ],

  // Exportación a CSV
  exportName: "puestos-luwi",
  exportColumns: [
    { label: "Título", value: (i) => i.titulo },
    { label: "Empresa", value: (i, lookups) => empresaNombre(i, lookups) },
    { label: "Descripción", value: (i) => i.descripcion },
    { label: "Requisitos", value: (i) => i.requisitos },
  ],

  // Vista rápida (panel lateral)
  titleOf: (i) => i.titulo,
  subtitleOf: (i, lookups) => empresaNombre(i, lookups),
  quickView: (i, lookups) => (
    <dl>
      <DrawerField label="Empresa">
        <Badge>{empresaNombre(i, lookups)}</Badge>
      </DrawerField>
      <DrawerField label="Descripción">
        <span className="whitespace-pre-line">{i.descripcion}</span>
      </DrawerField>
      <DrawerField label="Requisitos">
        <span className="whitespace-pre-line">{i.requisitos}</span>
      </DrawerField>
      <DrawerField label="Competencias">
        <ListaCompetencias puesto={i} />
      </DrawerField>
    </dl>
  ),
  stats: (items) => {
    const empresas = new Set(items.map((i) => i.empresaId).filter(Boolean)).size;
    return [
      { label: "Puestos registrados", value: items.length },
      { label: "Empresas con puestos", value: empresas },
      { label: "Promedio por empresa", value: empresas ? Math.round((items.length / empresas) * 10) / 10 : 0 },
    ];
  },
  deleteText: (i) =>
    `¿Seguro que quieres eliminar el puesto "${i.titulo}"? Tendrás unos segundos para deshacerlo.`,
  columns: [
    {
      key: "titulo",
      label: "Título",
      render: (i) => (
        <div className="flex items-center gap-3">
          <Bubble>
            <Icon name="briefcase" className="h-4 w-4" />
          </Bubble>
          <span className="block max-w-[220px] truncate font-semibold text-luwi-profundo" title={i.titulo}>
            {i.titulo}
          </span>
        </div>
      ),
    },
    {
      key: "empresa",
      label: "Empresa",
      render: (i, lookups) => <Badge>{empresaNombre(i, lookups)}</Badge>,
    },
    {
      key: "descripcion",
      label: "Descripción",
      render: (i) => (
        <span className="block max-w-[260px] truncate text-luwi-texto" title={i.descripcion}>
          {i.descripcion}
        </span>
      ),
    },
  ],
  fields: [
    {
      name: "titulo",
      label: "Título del puesto",
      type: "text",
      placeholder: "Ej. Analista de Crédito",
      required: true,
      requiredMsg: "Escribe el título del puesto.",
    },
    {
      name: "empresaId",
      label: "Empresa",
      type: "select",
      placeholder: "Selecciona una empresa",
      optionsFrom: "empresas",
      optionLabel: "nombre",
      required: true,
      requiredMsg: "Selecciona la empresa que ofrece el puesto.",
    },
    {
      name: "descripcion",
      label: "Descripción",
      type: "textarea",
      placeholder: "Resume las funciones y responsabilidades del puesto.",
      required: true,
      requiredMsg: "Escribe una descripción del puesto.",
    },
    {
      name: "requisitos",
      label: "Requisitos",
      type: "textarea",
      placeholder: "Indica la formación, experiencia y habilidades necesarias.",
      required: true,
      requiredMsg: "Indica los requisitos del puesto.",
    },
    {
      // FE-6: la IA arma la evaluación previa con estas competencias.
      name: "competencias",
      label: "Competencias que exige el puesto",
      type: "competencias",
      optionsFrom: "competencias",
      extrasKey: "competenciasInfo",
    },
  ],
};
// ---------------------------------------------------------------------------
// Configuración según el acceso.
// El ADMIN ve los puestos de todas las empresas y elige la empresa al crear.
// RR. HH. trabaja solo en su empresa: sin campo, filtro, columna ni cifras de empresa
// (el backend usa la empresa de su sesión).
// ---------------------------------------------------------------------------
const cuantasCompetencias = (i) => (Array.isArray(i.competencias) ? i.competencias.length : 0);

export const puestosConfigPara = (rol) => {
  if (esAdmin(rol)) return puestosConfig;

  return {
    ...puestosConfig,
    subtitle: "Puestos de tu empresa y las competencias que exigen.",
    searchPlaceholder: "Buscar por título o descripción",
    lookups: { competencias: () => getCompetencias() },
    searchText: (i) => `${i.titulo} ${i.descripcion}`,
    subtitleOf: () => "Tu empresa",
    filters: (puestosConfig.filters ?? []).filter((f) => f.key !== "empresa"),
    exportColumns: (puestosConfig.exportColumns ?? []).filter((c) => c.label !== "Empresa"),
    columns: puestosConfig.columns.filter((c) => c.key !== "empresa"),
    fields: puestosConfig.fields.filter((f) => f.name !== "empresaId"),
    quickView: (i) => (
      <dl>
        <DrawerField label="Descripción">
          <span className="whitespace-pre-line">{i.descripcion}</span>
        </DrawerField>
        <DrawerField label="Requisitos">
          <span className="whitespace-pre-line">{i.requisitos}</span>
        </DrawerField>
        <DrawerField label="Competencias">
          <ListaCompetencias puesto={i} />
        </DrawerField>
      </dl>
    ),
    stats: (items) => {
      const conCompetencias = items.filter((i) => cuantasCompetencias(i) > 0).length;
      return [
        { label: "Puestos registrados", value: items.length },
        { label: "Con competencias", value: conCompetencias },
        { label: "Sin competencias", value: items.length - conCompetencias },
      ];
    },
  };
};
