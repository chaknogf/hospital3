/** Registro SIGSA-3 con datos clínicos y relaciones resueltas para consulta. */
export interface Sigsa3Out {
  id: number;
  paciente_id?: number | null;
  personal_atencion_id?: number | null;
  consulta_id?: number | null;
  personal_salud?: string | null;
  personal_salud_id?: number | null;
  fecha_consulta?: string | null;
  no_historia_clinica?: string | null;
  nombre_paciente?: string | null;
  sexo?: string | null;
  edad_dias?: number | null;
  edad_meses?: number | null;
  edad_anios?: number | null;
  tipo_consulta?: string | null;
  control?: string | null;
  semana_gestacional?: number | null;
  codigo_cie_10?: string | null;
  codigo_cie_10_id?: number | null;
  dx?: string | null;
  especialidad_id?: number | null;
  especialidad_nombre?: string | null;
}

/** Datos recibidos para crear una fila SIGSA-3. */
export interface Sigsa3Create {
  personal_salud?: string;
  personal_salud_id?: number;
  fecha_consulta?: string;
  no_historia_clinica?: string;
  nombre_paciente?: string;
  sexo?: string;
  edad_dias?: number;
  edad_meses?: number;
  edad_anios?: number;
  tipo_consulta?: string;
  control?: string;
  semana_gestacional?: number;
  codigo_cie_10?: string;
  codigo_cie_10_id?: number;
  dx?: string;
  especialidad_id?: number;
  personal_atencion_id?: number;
  consulta_id?: number;
  paciente_id?: number;
}

/** Campos opcionales que pueden modificarse en un registro SIGSA-3. */
export interface Sigsa3Update {
  personal_salud?: string;
  personal_salud_id?: number;
  fecha_consulta?: string;
  no_historia_clinica?: string;
  nombre_paciente?: string;
  sexo?: string;
  edad_dias?: number;
  edad_meses?: number;
  edad_anios?: number;
  tipo_consulta?: string;
  control?: string;
  semana_gestacional?: number;
  codigo_cie_10?: string;
  codigo_cie_10_id?: number;
  dx?: string;
  especialidad_id?: number;
  personal_atencion_id?: number;
  consulta_id?: number;
}

/** Criterios disponibles para localizar registros SIGSA-3. */
export interface FiltroSigsa3 {
  personal_salud?: string;
  fecha_consulta?: string;
  no_historia_clinica?: string;
  nombre_paciente?: string;
  sexo?: string;
  tipo_consulta?: string;
  especialidad_id?: number;
  codigo_cie_10?: string;
  q?: string;
  limit?: number;
}

/** Conteo estadístico SIGSA-3 para un grupo de especialidad y consulta. */
export interface Sigsa3EspecialidadItem {
  especialidad?: string | null;
  tipo_consulta?: string | null;
  sexo?: string | null;
  total: number;
}

/** Informe agregado de registros SIGSA-3 por especialidad. */
export interface Sigsa3EspecialidadResponse {
  titulo: string;
  desde: string;
  hasta: string;
  datos: Sigsa3EspecialidadItem[];
  total_general: number;
  generado_en: string;
}

/** Frecuencia de un diagnóstico desglosada por sexo. */
export interface Sigsa3DxItem {
  especialidad: string | null;
  tipo_consulta: string | null;
  dx: string | null;
  total_m: number;
  total_f: number;
  total: number;
}

/** Total de registros de un grupo usado en el informe diagnóstico. */
export interface Sigsa3DxTotalGrupoItem {
  especialidad?: string | null;
  tipo_consulta?: string | null;
  sexo?: string | null;
  total: number;
}

/** Informe de diagnósticos frecuentes con totales por agrupación. */
export interface Sigsa3DxFrecuentesResponse {
  titulo: string;
  desde: string;
  hasta: string;
  top: number;
  datos: Sigsa3DxItem[];
  totales_por_grupo: Sigsa3DxTotalGrupoItem[];
  total_general: number;
  generado_en: string;
}

/** Conteo de diagnósticos Z por tipo de consulta y pacientes. */
export interface Sigsa3DxZItem {
  tipo_consulta: string;
  codigo_cie_10: string;
  total: number;
  pacientes: number;
}

/** Resultado del informe SIGSA-3 filtrado por códigos diagnósticos Z. */
export interface Sigsa3DxZResponse {
  titulo: string;
  desde: string;
  hasta: string;
  codigos_filtrados: string[];
  tipo_consulta?: string | null;
  sexo?: string | null;
  datos: Sigsa3DxZItem[];
  total_general: number;
  total_pacientes?: number | null;
  generado_en: string;
  secciones?: {
    solo_tipo_consulta: Sigsa3DxZResponse;
    tipo_consulta_y_sexo: Sigsa3DxZResponse;
  };
}

/** Estado de avance del proceso de normalización de registros SIGSA-3. */
export interface ProgresoSigsa3 {
  step: string;
  message: string;
  progress: number;
  paso1_paciente: number;
  paso2_paciente: number;
  paso3_paciente: number;
  paso4_consulta: number;
  paso5_consulta: number;
  paso5_paciente: number;
  aviso?: string;
}

/** Profesional de salud asociado a la captura de registros SIGSA-3. */
export interface PersonalSalud {
  id: number;
  nombre: string;
  especialidad_id?: number;
  especialidad_nombre?: string;
  personal_atencion_id?: number;
  activo?: boolean;
}

/** Campos para registrar personal de salud en el catálogo. */
export interface PersonalSaludCreate {
  nombre: string;
  especialidad_id?: number;
  personal_atencion_id?: number;
  activo?: boolean;
}

/** Campos editables del personal de salud. */
export interface PersonalSaludUpdate {
  nombre?: string;
  especialidad_id?: number;
  personal_atencion_id?: number;
  activo?: boolean;
}
