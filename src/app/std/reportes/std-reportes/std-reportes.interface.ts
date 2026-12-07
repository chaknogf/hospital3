/** Tipos y metadatos de las once tablas STD (`/std-reportes/{recurso}`). */

import type { ModuleIcon } from '../../../shared/module-nav';

export const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export interface StdTablaInfo {
  recurso: string;
  tabla: string;
  columnas: string[];
  filtros: string[];
  total_registros: number;
}

/** Ración por servicio para el reporte STD de alimentación. */
export interface StdRacionServicio {
  servicio: string;
  desayunos: number;
  refaccion_matutina: number;
  almuerzos: number;
  refaccion_vespertina: number;
  cenas: number;
  colacion_nocturna: number;
  dietas_especiales: number;
  total?: number;
}

/** Estructura JSONB de std_aliemntacion.raciones. */
export interface StdRaciones {
  servicios: StdRacionServicio[];
}

export const RACIONES_CAMPOS: Array<{ key: keyof Omit<StdRacionServicio, 'servicio' | 'total'>; label: string }> = [
  { key: 'desayunos', label: 'Desayunos' },
  { key: 'refaccion_matutina', label: 'Refacción matutina' },
  { key: 'almuerzos', label: 'Almuerzos' },
  { key: 'refaccion_vespertina', label: 'Refacción vespertina' },
  { key: 'cenas', label: 'Cenas' },
  { key: 'colacion_nocturna', label: 'Colación nocturna' },
  { key: 'dietas_especiales', label: 'Dietas especiales' },
];

export function crearRacionServicio(): StdRacionServicio {
  return {
    servicio: '',
    desayunos: 0,
    refaccion_matutina: 0,
    almuerzos: 0,
    refaccion_vespertina: 0,
    cenas: 0,
    colacion_nocturna: 0,
    dietas_especiales: 0,
  };
}

/** Fila genérica: cada tabla añade sus propias columnas. */
export interface StdRegistro {
  id: number;
  anio?: number | null;
  mes?: number | null;
  [campo: string]: unknown;
}

export interface StdListResponse {
  total: number;
  registros: StdRegistro[];
}

export interface StdFiltros {
  anio?: number | null;
  mes?: number | null;
  tipo?: string | null;
  q?: string | null;
  skip?: number;
  limit?: number;
}

export interface StdConceptoTotal {
  ruta: string;
  total: number;
  registros: number;
}

export interface StdPeriodoTotal {
  anio: number | null;
  mes: number | null;
  registros: number;
  totales: Record<string, number>;
}

export interface StdGrupoConteo {
  valor: string;
  registros: number;
}

export interface StdEstadisticas {
  recurso: string;
  tabla: string;
  total_registros: number;
  conceptos: StdConceptoTotal[];
  por_periodo: StdPeriodoTotal[];
  por_tipo: StdGrupoConteo[];
}

export interface StdCampoTexto {
  campo: string;
  etiqueta: string;
  tipo: 'text' | 'number';
  ayuda?: string;
}

export interface StdCampoJson {
  campo: string;
  etiqueta: string;
  ayuda?: string;
}

export interface StdRecursoMeta {
  recurso: string;
  tabla: string;
  nombre: string;
  descripcion: string;
  icono: ModuleIcon;
  tienePeriodo: boolean;
  camposTexto: StdCampoTexto[];
  camposJson: StdCampoJson[];
  tipoCampo?: string;
  tipoEtiqueta?: string;
}

/** Describe etiquetas, campos y comportamiento de cada tabla STD. */
export const STD_RECURSOS: StdRecursoMeta[] = [
  {
    recurso: 'aliemntacion',
    tabla: 'std_aliemntacion',
    nombre: 'Alimentación',
    descripcion: 'Raciones entregadas por período',
    icono: 'nutriIcon',
    tienePeriodo: true,
    camposTexto: [],
    camposJson: [{ campo: 'raciones', etiqueta: 'Raciones' }],
  },
  {
    recurso: 'anestesias',
    tabla: 'std_anestesias',
    nombre: 'Anestesias',
    descripcion: 'Anestesias realizadas por tipo y sexo',
    icono: 'ciruIcon',
    tienePeriodo: true,
    tipoCampo: 'tipo_anestesia',
    tipoEtiqueta: 'Tipo de anestesia',
    camposTexto: [
      { campo: 'masculino', etiqueta: 'Masculino', tipo: 'text' },
      { campo: 'femenino', etiqueta: 'Femenino', tipo: 'text' },
    ],
    camposJson: [{ campo: 'otros_datos', etiqueta: 'Otros datos' }],
  },
  {
    recurso: 'enfermeria',
    tabla: 'std_enfermeria',
    nombre: 'Enfermería',
    descripcion: 'Producciones y zinc de enfermería',
    icono: 'nurse',
    tienePeriodo: false,
    camposTexto: [],
    camposJson: [
      { campo: 'zinc', etiqueta: 'Zinc' },
      { campo: 'producciones', etiqueta: 'Producciones' },
    ],
  },
  {
    recurso: 'estudios',
    tabla: 'std_estudios',
    nombre: 'Estudios',
    descripcion: 'Estudios realizados por tipo y sexo',
    icono: 'consultasIcon',
    tienePeriodo: true,
    tipoCampo: 'tipo_estudio',
    tipoEtiqueta: 'Tipo de estudio',
    camposTexto: [
      { campo: 'masculino', etiqueta: 'Masculino', tipo: 'text' },
      { campo: 'femenino', etiqueta: 'Femenino', tipo: 'text' },
    ],
    camposJson: [{ campo: 'otros_datos', etiqueta: 'Otros datos' }],
  },
  {
    recurso: 'farmacia',
    tabla: 'std_farmacia',
    nombre: 'Farmacia',
    descripcion: 'Controlados, planificación familiar, requisiciones y despachos',
    icono: 'farmaciaIcon',
    tienePeriodo: true,
    camposTexto: [],
    camposJson: [
      { campo: 'controlados', etiqueta: 'Controlados' },
      { campo: 'planificacion_familiar', etiqueta: 'Planificación familiar' },
      { campo: 'requisiciones', etiqueta: 'Requisiciones' },
      { campo: 'servicios_despachados', etiqueta: 'Servicios despachados' },
    ],
  },
  {
    recurso: 'laboratorio',
    tabla: 'std_laboratorio',
    nombre: 'Laboratorio',
    descripcion: 'Centro transfusional, exámenes, bacteriología y reactivos',
    icono: 'datosIcon',
    tienePeriodo: true,
    camposTexto: [],
    camposJson: [
      { campo: 'centro_transfunsional', etiqueta: 'Centro transfusional' },
      { campo: 'resumen_laboratorios', etiqueta: 'Resumen de laboratorios' },
      { campo: 'pruebas_no_reclamadas', etiqueta: 'Pruebas no reclamadas' },
      { campo: 'bacterologia', etiqueta: 'Bacteriología' },
      { campo: 'reactivos', etiqueta: 'Reactivos' },
      { campo: 'sigsa_6', etiqueta: 'SIGSA 6' },
    ],
  },
  {
    recurso: 'metas-fisicas',
    tabla: 'std_metas_fisicas',
    nombre: 'Metas físicas',
    descripcion: 'Programas 13 a 16 y UE',
    icono: 'tablaShanonIcon',
    tienePeriodo: true,
    camposTexto: [{ campo: 'ue', etiqueta: 'UE', tipo: 'number' }],
    camposJson: [
      { campo: 'programa13', etiqueta: 'Programa 13' },
      { campo: 'programa14', etiqueta: 'Programa 14' },
      { campo: 'programa15', etiqueta: 'Programa 15' },
      { campo: 'programa16', etiqueta: 'Programa 16' },
    ],
  },
  {
    recurso: 'productos-afines',
    tabla: 'std_productos_afines',
    nombre: 'Productos afines',
    descripcion: 'Requisiciones y servicios despachados',
    icono: 'archivoIcon',
    tienePeriodo: true,
    camposTexto: [],
    camposJson: [
      { campo: 'requisiciones', etiqueta: 'Requisiciones' },
      { campo: 'servicios_despachados', etiqueta: 'Servicios despachados' },
    ],
  },
  {
    recurso: 'rayosx',
    tabla: 'std_rayosx',
    nombre: 'Rayos X',
    descripcion: 'Pacientes y estudios de rayos X',
    icono: 'medicalServiceIcon',
    tienePeriodo: true,
    camposTexto: [],
    camposJson: [
      { campo: 'pacientes_atendidos', etiqueta: 'Pacientes atendidos' },
      { campo: 'estudios_convencionales', etiqueta: 'Estudios convencionales' },
      { campo: 'estudios_portatiles', etiqueta: 'Estudios portátiles' },
      { campo: 'otras_variables', etiqueta: 'Otras variables' },
    ],
  },
  {
    recurso: 'servicios-generales',
    tabla: 'std_servicios_generales',
    nombre: 'Servicios generales',
    descripcion: 'Guardianía, jardinería, lavandería, transporte y más',
    icono: 'censoCamasIcon',
    tienePeriodo: true,
    camposTexto: [],
    camposJson: [
      { campo: 'guardiania', etiqueta: 'Guardianía' },
      { campo: 'jardineria', etiqueta: 'Jardinería' },
      { campo: 'costureria', etiqueta: 'Costurería' },
      { campo: 'lavanderia', etiqueta: 'Lavandería' },
      { campo: 'intendencia', etiqueta: 'Intendencia' },
      { campo: 'transportes', etiqueta: 'Transportes' },
    ],
  },
  {
    recurso: 'trabajo-social',
    tabla: 'std_trabajo_social',
    nombre: 'Trabajo social',
    descripcion: 'Variables del reporte de trabajo social',
    icono: 'tsIcon',
    tienePeriodo: true,
    camposTexto: [],
    camposJson: [{ campo: 'variables', etiqueta: 'Variables' }],
  },
];

export function buscarRecurso(recurso: string): StdRecursoMeta | null {
  return STD_RECURSOS.find((r) => r.recurso === recurso) ?? null;
}

/**
 * Ruta base del módulo STD según la URL actual, para que los mismos
 * componentes sirvan bajo `/reportes/std` y `/estadistica/std`.
 */
export function stdBasePath(url: string): string {
  const coincidencia = /^(.*?\/std)(?:\/|$)/.exec(url);
  return coincidencia ? coincidencia[1] : '/reportes/std';
}

/** Etiqueta legible para una ruta de concepto (`raciones.racion_normal`). */
export function etiquetaConcepto(ruta: string, meta?: StdRecursoMeta | null): string {
  const [raiz, ...resto] = ruta.split('.');
  const campo = meta?.camposJson.find((c) => c.campo === raiz);
  const partes = [campo?.etiqueta ?? humanizar(raiz), ...resto.map(humanizar)];
  return partes.join(' · ');
}

function humanizar(texto: string): string {
  const limpio = texto.replace(/\[(\d+)\]/g, ' $1').replace(/_/g, ' ').trim();
  return limpio ? limpio.charAt(0).toUpperCase() + limpio.slice(1) : texto;
}
