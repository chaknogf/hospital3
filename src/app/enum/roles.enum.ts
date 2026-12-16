/** Etiqueta y código de rol disponibles en la interfaz de administración. */
export interface Values {
  label: string;
  value: string;
}

/** Catálogo para presentación; el backend sigue siendo la autoridad de permisos. */
export const roles: Values[] = [
  { label: 'Usuario', value: 'regular' },
  { label: 'Administrador', value: 'admin' },
  { label: 'Editor', value: 'editor' },
  { label: 'Solo lectura', value: 'read_only' },
  { label: 'SOP', value: 'sop' },
  { label: 'Registros', value: 'registro' },
  { label: 'Estadistica', value: 'std' },
  { label: 'UISAU', value: 'uisau' },
  { label: 'Trabajo Social', value: 'ts' },
  { label: 'Médico', value: 'medic' },
  { label: 'Enfermería', value: 'paramedic' },
  { label: 'Jefe Farmacia', value: 'jefe_farmacia' },
  { label: 'Auxiliar Farmacia', value: 'auxiliar_farmacia' },
  { label: 'Laboratorio', value: 'lab' },
  { label: 'Rayos X', value: 'rx' },
  { label: 'Epidemiología', value: 'epi' },
  { label: 'Nutrición', value: 'nutric' },
  { label: 'Odontología', value: 'odonto' },
];
