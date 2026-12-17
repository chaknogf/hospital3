// quirofano.component.ts

import { CommonModule, Location } from '@angular/common';
import { Component, OnInit, OnDestroy, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { catchError, finalize, takeUntil } from 'rxjs/operators';

import { PacienteResumen } from '../../interface/interfaces';
import { ConsultaOut } from '../../interface/consultas';
import { Especialidad, IntervencionQuirurgica } from '../../interface/quirofano.interface';
import { ConsultaService } from '../../registros/consultas/consultas.service';
import { PacienteService } from '../../registros/patient/paciente.service';
import { IconService } from '../../service/icon.service';
import { ciclos } from '../../enum/diccionarios';
import { QuirofanoService } from './quirofano.service';
import { AuthService } from '../../service/auth.service';

const ESTADOS_INACTIVOS = new Set(['recepcion', 'archivo', 'descartado', 'egreso']);
const TIPO_HOSPITALIZACION = 2;

/** Consulta y administra pacientes e intervenciones del área quirúrgica. */
@Component({
  selector: 'app-quirofano',
  templateUrl: './quirofano.component.html',
  styleUrls: ['./quirofano.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule]
})
export class QuirofanoComponent implements OnInit, OnDestroy {

  private consultasApi = inject(ConsultaService);
  private pacientesApi = inject(PacienteService);
  private router = inject(Router);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private iconService = inject(IconService);
  private cdr = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  private destroy$ = new Subject<void>();

  // ── Vista ──
  vista: 'ambos' | 'hospitalizacion' | 'intervenciones' = 'ambos';
  filtrar = false;
  ciclos = ciclos;

  // ── Expediente → crear intervención ──
  filtroExpediente = '';
  buscandoExpediente = false;
  resultadosExpediente: PacienteResumen[] = [];

  // ── Hospitalización ──
  consultas: ConsultaOut[] = [];
  consultasTotal = 0;
  consultasCargando = false;
  readonly consultasPageSize = 10;
  consultasPagina = 1;

  // ── Intervenciones ──
  intervenciones: IntervencionQuirurgica[] = [];
  intervencionesTotal = 0;
  intervencionesCargando = false;
  readonly intPageSize = 10;
  intPagina = 1;

  // Consultas de hospitalización que ya tienen una intervención registrada
  consultasConIntervencion = new Set<number>();

  filtroInt = { expediente: '', documento: '', nombre: '', especialidad: '', especialidad_id: null as number | null, fecha_desde: '', fecha_hasta: '' };
  especialidadesFiltro: Especialidad[] = [];
  especialidadFiltroSeleccionada: number | null = null;

  // ── Iconos ──
  icons: { [key: string]: any } = {};

  constructor(
    private api: QuirofanoService
  ) {
    this.icons = {
      menu: this.iconService.getIcon('menuIcon'),
      find: this.iconService.getIcon('findIcon'),
      search: this.iconService.getIcon('searchIcon'),
      delete: this.iconService.getIcon('deletInput'),
      create: this.iconService.getIcon('createIcon'),
      edit: this.iconService.getIcon('editIcon'),
      arrowDown: this.iconService.getIcon('arrowDown'),
      addPerson: this.iconService.getIcon('addPerson'),
      ciru: this.iconService.getIcon('ciruIcon'),
      tabla: this.iconService.getIcon('tablaShanonIcon'),
    };
  }

  ngOnInit(): void {
    this.cargarEspecialidadesFiltro();
    const fechas = this.fechasPorDefecto();
    this.filtroInt.fecha_desde = fechas.desde;
    this.filtroInt.fecha_hasta = fechas.hasta;
    this.cargarHospitalizacion();
    this.cargarIntervenciones();
  }

  /** Fecha local en ISO: `toISOString()` usa UTC y se adelanta un día en GMT-6. */
  private fechaLocalIso(d: Date): string {
    const anio = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }

  private fechasPorDefecto(): { desde: string; hasta: string } {
    const hoy = new Date();
    const ayer = new Date(hoy);
    ayer.setDate(hoy.getDate() - 1);
    return { desde: this.fechaLocalIso(ayer), hasta: this.fechaLocalIso(hoy) };
  }

  cargarEspecialidadesFiltro(): void {
    const nombres = ['ciru', 'gine', 'trau'];
    this.api.getEspecialidades().pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.especialidadesFiltro = res.filter(e => {
          if (e.estado === false) return false;
          const n = (e.nombre || '').toLowerCase();
          return nombres.some(x => n.includes(x));
        }).sort((a,b) => {
          const na = (a.nombre||'').toLowerCase();
          const nb = (b.nombre||'').toLowerCase();
          if (na.includes('ciru')) return -1;
          if (nb.includes('ciru')) return 1;
          if (na.includes('gine')) return -1;
          if (nb.includes('gine')) return 1;
          return 0;
        });
        this.cdr.markForCheck();
      },
      error: () => { this.especialidadesFiltro = []; this.cdr.markForCheck(); }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ══════════════════════════════════════════════════════════
  // CARGA HOSPITALIZACIÓN
  // ══════════════════════════════════════════════════════════
  cargarHospitalizacion(): void {
    this.consultasCargando = true;
    const params: any = {
      skip: (this.consultasPagina - 1) * this.consultasPageSize,
      limit: this.consultasPageSize,
      activo: true,
      tipo_consulta: TIPO_HOSPITALIZACION
    };
    if (this.filtroInt.expediente) params.expediente = this.filtroInt.expediente;
    if (this.filtroInt.documento) params.documento = this.filtroInt.documento;
    if (this.filtroInt.nombre) params.q = this.filtroInt.nombre;
    if (this.filtroInt.fecha_desde) params.fecha_desde = this.filtroInt.fecha_desde;
    if (this.filtroInt.fecha_hasta) params.fecha_hasta = this.filtroInt.fecha_hasta;
    if (this.especialidadFiltroSeleccionada) {
      const esp = this.especialidadesFiltro.find(e => e.id === this.especialidadFiltroSeleccionada);
      if (esp?.nombre) params.especialidad = esp.nombre;
    }
    this.consultasApi.getConsultas(params).pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.consultasTotal = res.total;
        this.consultas = res.consultas.filter(c => this.esConsultaActiva(c));
        this.cargarMarcasIntervencion();
        this.cdr.markForCheck();
      },
      error: () => {
        this.consultas = [];
        this.consultasTotal = 0;
        this.consultasConIntervencion = new Set<number>();
        this.cdr.markForCheck();
      },
      complete: () => { this.consultasCargando = false; }
    });
  }

  private esConsultaActiva(c: ConsultaOut): boolean {
    if (!c.ultimo_estado) return true;
    return !ESTADOS_INACTIVOS.has(c.ultimo_estado);
  }

  /** Marca las consultas visibles que ya tienen alguna intervención registrada. */
  private cargarMarcasIntervencion(): void {
    const ids = this.consultas
      .map(c => c.id)
      .filter((id): id is number => id != null);
    if (ids.length === 0) {
      this.consultasConIntervencion = new Set<number>();
      this.cdr.markForCheck();
      return;
    }
    this.api.getIntervenciones({ consulta_ids: ids.join(','), limit: 500, activos: true })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.consultasConIntervencion = new Set(
            res.intervenciones
              .map(i => i.consulta_id)
              .filter((id): id is number => id != null)
          );
          this.cdr.markForCheck();
        },
        error: () => { this.consultasConIntervencion = new Set<number>(); this.cdr.markForCheck(); }
      });
  }

  tieneIntervencion(c: ConsultaOut): boolean {
    return c.id != null && this.consultasConIntervencion.has(c.id);
  }

  // ══════════════════════════════════════════════════════════
  // CARGA INTERVENCIONES
  // ══════════════════════════════════════════════════════════
  cargarIntervenciones(): void {
    this.intervencionesCargando = true;
    const params: any = {
      skip: (this.intPagina - 1) * this.intPageSize,
      limit: this.intPageSize + 1
    };
    if (this.filtroInt.expediente) params.expediente = this.filtroInt.expediente;
    if (this.filtroInt.documento) { params.documento = this.filtroInt.documento; params.hoja_emergencia = this.filtroInt.documento; }
    if (this.filtroInt.nombre) { params.nombre = this.filtroInt.nombre; params.paciente_nombre = this.filtroInt.nombre; }
    if (this.especialidadFiltroSeleccionada) {
      params.especialidad_id = this.especialidadFiltroSeleccionada;
      this.filtroInt.especialidad_id = this.especialidadFiltroSeleccionada;
    } else if (this.filtroInt.especialidad) {
      params.especialidad = this.filtroInt.especialidad;
      this.filtroInt.especialidad_id = null;
    } else {
      this.filtroInt.especialidad_id = null;
    }
    if (this.filtroInt.fecha_desde) params.fecha_desde = this.filtroInt.fecha_desde;
    if (this.filtroInt.fecha_hasta) params.fecha_hasta = this.filtroInt.fecha_hasta;

    this.api.getIntervenciones(params).pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.intervencionesTotal = res.total;
        this.intervenciones = res.intervenciones.slice(0, this.intPageSize);
        this.cdr.markForCheck();
      },
      error: () => {
        this.intervenciones = [];
        this.intervencionesTotal = 0;
        this.cdr.markForCheck();
      },
      complete: () => { this.intervencionesCargando = false; }
    });
  }

  filtrarPorEspecialidad(id: number | null): void {
    this.especialidadFiltroSeleccionada = id;
    this.filtroInt.especialidad_id = id;
    this.intPagina = 1;
    this.consultasPagina = 1;
    this.cargarIntervenciones();
    this.cargarHospitalizacion();
  }

  onFiltroIntervencionChange(): void {
    this.intPagina = 1;
    this.consultasPagina = 1;
    this.cargarIntervenciones();
    this.cargarHospitalizacion();
  }

  // ══════════════════════════════════════════════════════════
  // VISTA / FILTROS
  // ══════════════════════════════════════════════════════════
  setVista(v: 'ambos' | 'hospitalizacion' | 'intervenciones'): void {
    this.vista = v;
  }

  toggleFiltrar(): void { this.filtrar = !this.filtrar; }

  limpiarFiltros(): void {
    this.filtroExpediente = '';
    this.resultadosExpediente = [];
    const fechas = this.fechasPorDefecto();
    this.filtroInt = { expediente: '', documento: '', nombre: '', especialidad: '', especialidad_id: null, fecha_desde: fechas.desde, fecha_hasta: fechas.hasta };
    this.especialidadFiltroSeleccionada = null;
    this.intPagina = 1;
    this.consultasPagina = 1;
    this.cargarHospitalizacion();
    this.cargarIntervenciones();
  }

  buscarIntervenciones(): void {
    this.intPagina = 1;
    this.consultasPagina = 1;
    this.cargarIntervenciones();
    this.cargarHospitalizacion();
  }

  limpiarResultadosBusqueda(): void {
    this.resultadosExpediente = [];
  }

  // ══════════════════════════════════════════════════════════
  // NAVEGACIÓN / ACCIONES
  // ══════════════════════════════════════════════════════════
  /** El rol `sop` puede registrar/editar, pero no eliminar intervenciones. */
  get esSop(): boolean {
    return (this.auth.role() || localStorage.getItem('role') || '').toLowerCase() === 'sop';
  }

  private getBasePath(): string {
    const role = (this.auth.role() || localStorage.getItem('role') || '').toLowerCase();
    if (role === 'enfermeria' || role === 'paramedic' || role === 'read_only') {
      return '/enfermeria';
    }
    if (role === 'medico' || role === 'medic' || role === 'admin' || role === 'sop') {
      const url = this.router.url;
      if (url.includes('/clinica/')) {
        return '/clinica';
      }
      return '/pacientesActivos';
    }
    const url = this.router.url;
    if (url.includes('/enfermeria/')) return '/enfermeria';
    if (url.includes('/clinica/')) return '/clinica';
    return '/clinica';
  }

  nuevaIntervencion(): void { this.router.navigate([`${this.getBasePath()}/quirofano/nueva`]); }

  irAResumen(): void { 
    const url = this.router.url;
    if (url.includes('/enfermeria/')) {
      this.router.navigate(['../quirofano/resumen'], { relativeTo: this.route });
      return;
    }
    if (url.includes('/clinica/')) {
      this.router.navigate(['/clinica/quirofano-resumen']);
      return;
    }
    if (url.includes('/estadistica/')) {
      this.router.navigate(['resumen'], { relativeTo: this.route });
      return;
    }
    const role = (this.auth.role() || localStorage.getItem('role') || '').toLowerCase();
    if (role === 'enfermeria' || role === 'paramedic' || role === 'read_only') {
      this.router.navigate(['/enfermeria/quirofano/resumen']);
      return;
    }
    this.router.navigate(['/clinica/quirofano-resumen']);
  }

  editarIntervencion(id: number): void { this.router.navigate([`${this.getBasePath()}/quirofano/editar`, id]); }

  eliminarIntervencion(id: number): void {
    if (!confirm('¿Eliminar esta intervención quirúrgica?')) return;
    this.api.eliminarIntervencion(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => this.cargarIntervenciones()
    });
  }

  registrarIntervencion(c: ConsultaOut): void {
    const expediente = c.expediente || c.paciente?.expediente || '';
    this.router.navigate([`${this.getBasePath()}/quirofano/nueva`], {
      queryParams: { expediente, consulta_id: c.id ?? undefined }
    });
  }

  buscarExpedienteParaIntervencion(): void {
    const texto = this.filtroExpediente.trim();
    if (!texto || this.buscandoExpediente) return;

    this.buscandoExpediente = true;
    this.resultadosExpediente = [];

    // Atajo: si es un expediente exacto, abrir directamente el formulario.
    // Si no, buscar por expediente parcial, nombre, CUI o pasaporte.
    this.pacientesApi.pacienteExpediente(texto).pipe(
      catchError(() => this.pacientesApi.buscarPaciente({ q: texto, limit: 10 })),
      takeUntil(this.destroy$),
      finalize(() => {
        this.buscandoExpediente = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (res: any) => {
        if (!res || !Array.isArray(res.pacientes)) {
          this.irANuevaIntervencion(texto);
          return;
        }
        const encontrados = (res.pacientes as PacienteResumen[]).filter(p => !!p.expediente);
        if (encontrados.length === 1) {
          this.irANuevaIntervencion(encontrados[0].expediente!);
        } else if (encontrados.length > 1) {
          this.resultadosExpediente = encontrados.slice(0, 10);
        } else {
          alert('No se encontró ningún paciente con ese expediente, nombre o documento');
        }
      },
      error: () => alert('No se pudo buscar el paciente. Intente nuevamente.')
    });
  }

  seleccionarPacienteIntervencion(p: PacienteResumen): void {
    if (!p.expediente) return;
    this.resultadosExpediente = [];
    this.irANuevaIntervencion(p.expediente);
  }

  private irANuevaIntervencion(expediente: string): void {
    this.router.navigate([`${this.getBasePath()}/quirofano/nueva`], { queryParams: { expediente } });
  }

  irAPaciente(c: ConsultaOut): void {
    this.router.navigate(['/detalleAdmision', c.id]);
  }

  // ══════════════════════════════════════════════════════════
  // HELPERS
  // ══════════════════════════════════════════════════════════
  nombrePaciente(c: ConsultaOut): string {
    const n = c.paciente?.nombre;
    if (!n) return c.expediente ?? '—';
    return [n.primer_nombre, n.segundo_nombre, n.primer_apellido, n.segundo_apellido].filter(Boolean).join(' ');
  }

  experienciaPaciente(c: ConsultaOut): string {
    return c.expediente || c.paciente?.expediente || '—';
  }

  ultimoEstadoLabel(estado: string | undefined): string {
    if (!estado) return '—';
    return this.ciclos.find(c => c.value === estado)?.label ?? estado;
  }

  trackById(index: number, item: any): any {
    return item.id ?? item.intervencion_id ?? index;
  }

  // ── Paginación consultas ──
  get consultasTotalPaginas(): number { return Math.ceil(this.consultasTotal / this.consultasPageSize) || 1; }
  get hayPaginaAnteriorConsultas(): boolean { return this.consultasPagina > 1; }
  get hayPaginaSiguienteConsultas(): boolean { return this.consultasPagina < this.consultasTotalPaginas; }
  cambiarPaginaConsulta(paso: number): void {
    const nueva = this.consultasPagina + paso;
    if (nueva < 1 || nueva > this.consultasTotalPaginas) return;
    this.consultasPagina = nueva;
    this.cargarHospitalizacion();
  }

  // ── Paginación intervenciones ──
  get intTotalPaginas(): number { return Math.ceil(this.intervencionesTotal / this.intPageSize) || 1; }
  get intHayPaginaAnterior(): boolean { return this.intPagina > 1; }
  get intHayPaginaSiguiente(): boolean { return this.intPagina < this.intTotalPaginas; }
  cambiarPaginaIntervencion(paso: number): void {
    const nueva = this.intPagina + paso;
    if (nueva < 1 || nueva > this.intTotalPaginas) return;
    this.intPagina = nueva;
    this.cargarIntervenciones();
  }

  volver(): void { this.router.navigate(['/clinica']); }
}
