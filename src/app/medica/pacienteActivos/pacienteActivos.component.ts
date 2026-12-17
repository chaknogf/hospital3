import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, map, takeUntil } from 'rxjs/operators';
import { ConsultaService } from '../../registros/consultas/consultas.service';
import { ConsultaListResponse, ConsultaOut } from '../../interface/consultas';
import { ConsultaHistoria, DatosQuirurgicos, HistoriaClinicaResponse } from '../../interface/ciclo';
import { DatosExtraPipe } from '../../pipes/datos-extra.pipe';
import { AuthService } from '../../service/auth.service';
import { CicloService } from '../ciclo.service';

/** Estados que YA no cuentan como paciente activo. */
const ESTADOS_INACTIVOS = new Set(['egreso', 'archivo']);

/** Consulta resumida que se muestra dentro del modal de detalle. */
interface DetalleConsulta {
  id: number;
  fecha?: string;
  hora?: string;
  especialidad?: string;
  servicio?: string;
  estado?: string;
  documento?: string;
  nota: string;
  quirofano?: DatosQuirurgicos;
}

/** Resumen compacto del paciente y su historial para el modal. */
interface DetallePaciente {
  nombre: string;
  expediente?: string;
  documento?: string;
  cui?: number | null;
  pasaporte?: string | null;
  sexo?: string;
  fechaNacimiento?: string | null;
  estado?: string;
  consultas: DetalleConsulta[];
  totalConsultas: number;
  totalNotas: number;
}

/** Lista pacientes activos para iniciar o continuar su atención clínica. */
@Component({
  selector: 'app-pacienteActivos',
  templateUrl: './pacienteActivos.component.html',
  styleUrls: ['./pacienteActivos.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, DatosExtraPipe],
})
export class PacienteActivosComponent implements OnInit, OnDestroy {
  private api = inject(ConsultaService);
  private ciclosApi = inject(CicloService);
  private router = inject(Router);
  private auth = inject(AuthService);
  private destroy$ = new Subject<void>();
  private busqueda$ = new Subject<string>();
  /** Permiso temporal: intervenir consultas inactivas hasta el 07/01/2027 inclusive. */
  private readonly limiteIntervenirInactivos = new Date(2027, 0, 7).getTime();

  @ViewChild('detalleDialog') private detalleDialog?: ElementRef<HTMLDialogElement>;

  /** El rol `sop` solo consulta el listado (no abre notas ni historia clínica). */
  get esSop(): boolean {
    return (this.auth.role() || localStorage.getItem('role') || '').toLowerCase() === 'sop';
  }

  consultas: ConsultaOut[] = [];
  cargando = signal(false);
  error = signal<string | null>(null);
  detalle = signal<DetallePaciente | null>(null);
  detalleCargando = signal(false);
  detalleError = signal<string | null>(null);
  especialidadSeleccionada = '';
  busqueda = '';

  readonly pageSize = 12;
  paginaActual = signal(1);

  readonly especialidades = [
    { code: '', label: 'Todos', icon: '🩺' },
    { code: 'MEDI', label: 'Medicina Interna', icon: '🫀' },
    { code: 'PEDI', label: 'Pediatría', icon: '🧒' },
    { code: 'GINE', label: 'Ginecología', icon: '🤰' },
    { code: 'CIRU', label: 'Cirugía', icon: '🔪' },
    { code: 'TRAU', label: 'Traumatología', icon: '🦴' },
    { code: 'PSIC', label: 'Psicología', icon: '🧠' },
    { code: 'NUTR', label: 'Nutrición', icon: '🥗' },
    { code: 'ODON', label: 'Odontología', icon: '🦷' },
  ];

  private filtros: any = { activo: true, especialidad: '', skip: 0, limit: 100 };

  ngOnInit(): void {
    this.busqueda$.pipe(
      debounceTime(250),
      distinctUntilChanged(),
      takeUntil(this.destroy$),
    ).subscribe((termino) => this.cargar(termino));
    this.cargar();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargar(termino = this.busqueda.trim()): void {
    this.cargando.set(true);
    this.error.set(null);
    this.consultasRequest(termino).pipe(takeUntil(this.destroy$)).subscribe({
      next: (r) => {
        // Sin búsqueda se mantiene el listado de solo activos; al buscar se
        // incluyen también egresados/archivados que coincidan con el filtro.
        this.consultas = termino
          ? this.ordenarConsultas(r?.consultas ?? [])
          : (r?.consultas ?? []).filter((c) => this.esActivo(c));
        if (this.paginaActual() > this.totalPaginas) this.paginaActual.set(1);
        this.cargando.set(false);
      },
      error: () => {
        this.consultas = [];
        this.error.set('No se pudieron cargar los pacientes.');
        this.cargando.set(false);
      },
    });
  }

  /** El endpoint filtra `activo` en forma estricta: se piden activos e inactivos y se unen. */
  private consultasRequest(termino: string) {
    const base = { ...this.filtros, q: termino || undefined, skip: 0, limit: 100 };
    if (!termino) return this.api.getConsultas({ ...base, activo: true });

    return forkJoin([
      this.api.getConsultas({ ...base, activo: true }),
      this.api.getConsultas({ ...base, activo: false }),
    ]).pipe(
      map(([activas, inactivas]): ConsultaListResponse => ({
        total: (activas?.total ?? 0) + (inactivas?.total ?? 0),
        consultas: [...(activas?.consultas ?? []), ...(inactivas?.consultas ?? [])],
      }))
    );
  }

  private ordenarConsultas(consultas: ConsultaOut[]): ConsultaOut[] {
    const vistos = new Set<number>();
    return consultas
      .filter((c) => {
        if (vistos.has(c.id)) return false;
        vistos.add(c.id);
        return true;
      })
      .sort((a, b) =>
        (b.fecha_consulta ?? '').localeCompare(a.fecha_consulta ?? '') || b.id - a.id
      );
  }

  /** Un paciente está activo si su último estado no es egreso ni archivo. */
  esActivo(c: ConsultaOut): boolean {
    return !ESTADOS_INACTIVOS.has(this.ultimoEstado(c));
  }

  /** Fecha local (no UTC) para no adelantar el corte en GMT-6. */
  get permiteIntervenirInactivos(): boolean {
    const hoy = new Date();
    const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
    return inicioHoy <= this.limiteIntervenirInactivos;
  }

  motivoNoIntervenir(c: ConsultaOut): string {
    if (!this.esActivo(c) && !this.permiteIntervenirInactivos) {
      return 'El permiso para intervenir pacientes inactivos finalizó el 07/01/2027';
    }
    if (!c.expediente && !c.paciente?.expediente) {
      return 'El paciente no tiene expediente';
    }
    return '';
  }

  puedeIntervenir(c: ConsultaOut): boolean {
    return !this.motivoNoIntervenir(c);
  }

  ultimoEstado(c: ConsultaOut): string {
    if (c.ciclo?.length) return c.ciclo[c.ciclo.length - 1].estado;
    return c.ultimo_estado ?? '';
  }

  seleccionarEspecialidad(code: string): void {
    this.especialidadSeleccionada = code;
    this.filtros.especialidad = code;
    this.filtros.skip = 0;
    this.paginaActual.set(1);
    this.cargar();
  }

  get visibles(): ConsultaOut[] {
    return this.consultas;
  }

  nombre(c: ConsultaOut): string {
    const n = c.paciente?.nombre as any;
    if (!n) return c.expediente ?? 'Paciente';
    return [n.primer_nombre, n.segundo_nombre, n.primer_apellido, n.segundo_apellido]
      .filter(Boolean)
      .join(' ') || (c.expediente ?? 'Paciente');
  }

  nota(c: ConsultaOut): void {
    this.router.navigate(['/enfermeria/notas-medicas', c.id]);
  }

  historia(c: ConsultaOut): void {
    const pacienteId = c.paciente_id ?? c.paciente?.id;
    this.router.navigate(['/enfermeria/historia-clinica', pacienteId], { queryParams: { by: 'paciente' } });
  }

  /** Abre el formulario de quirófano con el expediente de la consulta. */
  intervenir(c: ConsultaOut): void {
    const expediente = c.expediente ?? c.paciente?.expediente ?? '';
    const base = this.router.url.includes('/enfermeria/') ? '/enfermeria' : '/clinica';
    this.router.navigate([`${base}/quirofano/nueva`], {
      queryParams: expediente ? { expediente } : {},
    });
  }

  /** Abre el modal nativo y carga el resumen clínico del paciente. */
  verDetalle(c: ConsultaOut): void {
    const dialog = this.detalleDialog?.nativeElement;
    if (!dialog || dialog.open) return;

    const pacienteId = c.paciente_id ?? c.paciente?.id;
    this.detalle.set(this.detalleDesdeConsulta(c));
    this.detalleError.set(null);
    this.detalleCargando.set(!!pacienteId);
    dialog.showModal();

    if (!pacienteId) {
      this.detalleError.set('Esta consulta no tiene un paciente asociado.');
      return;
    }

    this.ciclosApi.getHistoriaClinica(pacienteId).pipe(takeUntil(this.destroy$)).subscribe({
      next: (historia) => {
        this.detalle.update((actual) => actual ? this.combinarHistoria(actual, historia) : actual);
        this.detalleCargando.set(false);
      },
      error: () => {
        this.detalleError.set('No se pudo cargar el historial de consultas.');
        this.detalleCargando.set(false);
      },
    });
  }

  cerrarDetalle(): void {
    this.detalleDialog?.nativeElement.close();
  }

  alCerrarDetalle(): void {
    this.detalle.set(null);
    this.detalleError.set(null);
    this.detalleCargando.set(false);
  }

  private detalleDesdeConsulta(c: ConsultaOut): DetallePaciente {
    return {
      nombre: c.paciente?.nombre_completo || this.nombre(c),
      expediente: c.expediente ?? c.paciente?.expediente ?? undefined,
      documento: c.documento,
      cui: c.paciente?.cui,
      pasaporte: c.paciente?.pasaporte,
      sexo: c.paciente?.sexo,
      fechaNacimiento: c.paciente?.fecha_nacimiento,
      estado: c.paciente?.estado,
      consultas: [],
      totalConsultas: 0,
      totalNotas: 0,
    };
  }

  private combinarHistoria(base: DetallePaciente, historia: HistoriaClinicaResponse): DetallePaciente {
    return {
      ...base,
      nombre: historia.paciente_nombre || base.nombre,
      expediente: historia.paciente_expediente || base.expediente,
      totalConsultas: historia.total_consultas,
      totalNotas: historia.total_ciclos,
      consultas: historia.consultas.map((ch) => this.detalleConsulta(ch)),
    };
  }

  private detalleConsulta(ch: ConsultaHistoria): DetalleConsulta {
    const ultimaNota = [...ch.ciclos].reverse().find((ciclo) => ciclo.resumen || ciclo.impresion_clinica);
    const datosQuirofano = [...ch.ciclos].reverse().find((ciclo) => ciclo.quirofano)?.quirofano;
    return {
      id: ch.consulta.id,
      fecha: ch.consulta.fecha_consulta,
      hora: ch.consulta.hora_consulta,
      especialidad: ch.consulta.especialidad,
      servicio: ch.consulta.servicio,
      estado: ch.consulta.ultimo_estado,
      nota: ultimaNota?.resumen || ultimaNota?.impresion_clinica || '',
      quirofano: datosQuirofano,
    };
  }

  esConsultaQuirofano(consulta: DetalleConsulta): boolean {
    return consulta.estado?.trim().toLowerCase() === 'quirofano';
  }

  procedimientosQuirofano(datos: DatosQuirurgicos): string[] {
    return [
      datos.procedimiento_principal_catalogo_nombre || datos.procedimiento_principal,
      datos.procedimiento_2_catalogo_nombre || datos.procedimiento_2,
      datos.procedimiento_3_catalogo_nombre || datos.procedimiento_3,
      datos.procedimiento_4_catalogo_nombre || datos.procedimiento_4,
      datos.procedimiento_5_catalogo_nombre || datos.procedimiento_5,
    ].filter((valor): valor is string => !!valor?.trim());
  }

  equipoQuirofano(datos: DatosQuirurgicos): Array<{ rol: string; nombre: string }> {
    const extra = datos.datos_extra as { equipo?: Record<string, unknown> } | null | undefined;
    const equipo = extra?.equipo;
    if (!equipo) return [];

    return [
      { rol: 'Circulante', nombre: equipo['circulante'] },
      { rol: 'Instrumentista', nombre: equipo['instrumentista'] },
      { rol: 'Pediatra', nombre: equipo['pediatra'] },
      { rol: 'Médico de apoyo', nombre: equipo['medico_apoyo'] },
    ].filter((miembro): miembro is { rol: string; nombre: string } =>
      typeof miembro.nombre === 'string' && !!miembro.nombre.trim()
    );
  }

  // ── Paginación (sobre la lista ya filtrada) ──────────────
  get totalPaginas(): number {
    return Math.max(1, Math.ceil(this.visibles.length / this.pageSize));
  }

  get paginados(): ConsultaOut[] {
    const inicio = (this.paginaActual() - 1) * this.pageSize;
    return this.visibles.slice(inicio, inicio + this.pageSize);
  }

  get desde(): number {
    return this.visibles.length ? (this.paginaActual() - 1) * this.pageSize + 1 : 0;
  }

  get hasta(): number {
    return Math.min(this.paginaActual() * this.pageSize, this.visibles.length);
  }

  get paginas(): number[] {
    const total = this.totalPaginas;
    const actual = this.paginaActual();
    const delta = 2;
    const rango: number[] = [];
    for (let i = Math.max(1, actual - delta); i <= Math.min(total, actual + delta); i++) {
      rango.push(i);
    }
    return rango;
  }

  anterior(): void {
    if (this.paginaActual() > 1) this.paginaActual.update((p) => p - 1);
  }

  siguiente(): void {
    if (this.paginaActual() < this.totalPaginas) this.paginaActual.update((p) => p + 1);
  }

  irA(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas) this.paginaActual.set(pagina);
  }

  alBuscar(): void {
    this.paginaActual.set(1);
    this.cargando.set(true);
    this.busqueda$.next(this.busqueda.trim());
  }

  volver(): void {
    this.router.navigate([this.esSop ? '/clinica/quirofano' : '/clinica']);
  }
}
