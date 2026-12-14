import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, firstValueFrom } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { PacienteResumen } from '../../../interface/interfaces';
import { PacienteService } from '../paciente.service';
import { EdadPipe } from '../../../pipes/edad.pipe';
import { HighlightPipe } from '../../../pipes/highlight.pipe';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { documentoIcon } from '../../../shared/icons/svg-icon';

type Modo = 'recientes' | 'mayores-1anio';

/** Busca expedientes clínicos y permite revisar su actividad reciente. */
@Component({
  selector: 'app-expedientes',
  templateUrl: './expedientes.component.html',
  styleUrls: ['./expedientes.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, EdadPipe, HighlightPipe],
})
export class ExpedientesComponent implements OnInit, OnDestroy {
  private api = inject(PacienteService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);

  documentoIcon!: SafeHtml;
  private destroy$ = new Subject<void>();

  pacientes: PacienteResumen[] = [];
  cargando = false;
  modo: Modo = 'recientes';

  readonly pageSize = 10;
  paginaActual = 1;
  totalDeRegistros = 0;

  get totalPaginas(): number {
    return Math.ceil(this.totalDeRegistros / this.pageSize) || 1;
  }

  get hayPaginaAnterior(): boolean {
    return this.paginaActual > 1;
  }

  get hayPaginaSiguiente(): boolean {
    return this.paginaActual < this.totalPaginas;
  }

  filtros: { q: string; skip: number; limit: number; expediente_desde?: string; expediente_hasta?: string } = {
    q: '',
    skip: 0,
    limit: this.pageSize,
  };

  ngOnInit(): void {
    this.documentoIcon = this.sanitizer.bypassSecurityTrustHtml(documentoIcon);
    this.cargar();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  seleccionarModo(modo: Modo): void {
    if (this.modo === modo) return;
    this.modo = modo;
    this.paginaActual = 1;
    this.filtros.skip = 0;
    this.filtros.q = '';
    this.cargar();
  }

  buscar(): void {
    this.paginaActual = 1;
    this.filtros.skip = 0;
    this.cargar();
  }

  limpiarBusqueda(): void {
    this.filtros.q = '';
    this.filtros.expediente_desde = undefined;
    this.filtros.expediente_hasta = undefined;
    this.paginaActual = 1;
    this.filtros.skip = 0;
    this.cargar();
  }

  cambiarPagina(paso: number): void {
    const nueva = this.paginaActual + paso;
    if (nueva < 1 || nueva > this.totalPaginas) return;
    this.paginaActual = nueva;
    this.filtros.skip = (this.paginaActual - 1) * this.pageSize;
    this.cargar();
  }

  irAPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas) return;
    this.paginaActual = pagina;
    this.filtros.skip = (pagina - 1) * this.pageSize;
    this.cargar();
  }

  get paginas(): number[] {
    const total = this.totalPaginas;
    const actual = this.paginaActual;
    const delta = 2;
    const rango: number[] = [];
    for (let i = Math.max(1, actual - delta); i <= Math.min(total, actual + delta); i++) {
      rango.push(i);
    }
    return rango;
  }

  private cargar(): void {
    this.cargando = true;
    const filtros = { ...this.filtros };

    const obs$ =
      this.modo === 'recientes'
        ? this.api.getPacientesConConsultasRecientes(filtros)
        : this.api.getPacientesSinConsultasRecientes(filtros);

    obs$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.pacientes = res.pacientes;
        this.totalDeRegistros = res.total;
        if (this.paginaActual > this.totalPaginas) {
          this.paginaActual = this.totalPaginas;
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.pacientes = [];
        this.totalDeRegistros = 0;
        this.cdr.markForCheck();
      },
      complete: () => {
        this.cargando = false;
        this.cdr.markForCheck();
      },
    });
  }

  async descargarExcel(): Promise<void> {
    this.cargando = true;
    this.cdr.markForCheck();
    try {
      // El backend limita `limit` a 500, así que se recorren las páginas
      // necesarias para exportar todos los registros del filtro actual.
      const pageSize = 500;
      const pacientes: PacienteResumen[] = [];
      let skip = 0;
      let total = 0;
      do {
        const filtros = { ...this.filtros, skip, limit: pageSize };
        const obs$ =
          this.modo === 'recientes'
            ? this.api.getPacientesConConsultasRecientes(filtros)
            : this.api.getPacientesSinConsultasRecientes(filtros);
        const res = await firstValueFrom(obs$);
        total = res?.total ?? 0;
        const pagina = res?.pacientes ?? [];
        if (!pagina.length) break;
        pacientes.push(...pagina);
        skip += pagina.length;
      } while (skip < total);

      const rows = pacientes.map((p: PacienteResumen) => ({
        Nombre: this.nombreCompleto(p),
        Expediente: p.expediente || '-',
        'Fecha Nacimiento': p.fecha_nacimiento || '-',
        Sexo: p.sexo === 'M' ? 'Masculino' : 'Femenino',
        'Última Consulta': p.ultima_consulta || '-',
        Estado: p.estado || '-',
      }));
      if (!rows.length) { alert('No hay datos para exportar.'); return; }

      const { default: ExcelJS } = await import('exceljs');
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Expedientes');
      ws.columns = Object.keys(rows[0]).map(k => ({ header: k, key: k, width: Math.max(k.length, 18) }));
      ws.addRows(rows);
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const label = this.modo === 'recientes' ? 'con_consulta' : 'sin_consulta';
      a.download = `expedientes_${label}_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      this.cdr.markForCheck();
    } catch {
      alert('No se pudo generar el Excel. Intente de nuevo.');
    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }

  volver(): void {
    this.router.navigate(['/registros/pacientes']);
  }

  verDetalle(id: number): void {
    this.router.navigate(['/detallePaciente', id]);
  }

  nombreCompleto(p: PacienteResumen): string {
    if (!p?.nombre) return '';
    const n = p.nombre;
    const cap = (s: string) => s.toLowerCase().split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    const nombres = [n.primer_nombre, n.segundo_nombre, n.otro_nombre].filter((s): s is string => !!s).map(cap).join(' ');
    let apellidos = [n.primer_apellido, n.segundo_apellido].filter((s): s is string => !!s).map(cap).join(' ');
    if (n.apellido_casada) {
      apellidos += ' de ' + cap(n.apellido_casada);
    }
    return nombres + ' ' + apellidos;
  }

  trackById(_index: number, item: PacienteResumen): number {
    return item.id;
  }
}
