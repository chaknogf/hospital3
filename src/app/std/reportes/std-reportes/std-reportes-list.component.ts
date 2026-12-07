import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { JsonPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../service/auth.service';
import { MESES, StdRecursoMeta, StdRegistro, buscarRecurso, stdBasePath } from './std-reportes.interface';
import { StdReportesService } from './std-reportes.service';

@Component({
  selector: 'app-std-reportes-list',
  standalone: true,
  imports: [FormsModule, RouterLink, JsonPipe],
  templateUrl: './std-reportes-list.component.html',
  styleUrls: ['./std-reportes.shared.css', './std-reportes-list.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
})
/** Lista paginada y filtrable de una tabla STD; solo admin puede eliminar. */
export class StdReportesListComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(StdReportesService);
  private auth = inject(AuthService);

  readonly base = stdBasePath(this.router.url);
  meta: StdRecursoMeta | null = null;
  registros: StdRegistro[] = [];
  total = 0;
  cargando = false;
  error: string | null = null;
  expandido: number | null = null;
  confirmando: number | null = null;
  borrando: number | null = null;

  filtros: { anio: number | null; mes: number | null; tipo: string; q: string } = {
    anio: null,
    mes: null,
    tipo: '',
    q: '',
  };

  pagina = 0;
  readonly limite = 25;
  readonly meses = MESES;

  ngOnInit(): void {
    const recurso = this.route.snapshot.paramMap.get('recurso') ?? '';
    this.meta = buscarRecurso(recurso);
    if (!this.meta) {
      this.error = `Reporte STD desconocido: ${recurso}`;
      return;
    }
    this.cargar();
  }

  get esAdmin(): boolean {
    return this.auth.role() === 'admin';
  }

  get totalPaginas(): number {
    return Math.max(1, Math.ceil(this.total / this.limite));
  }

  get colspan(): number {
    if (!this.meta) return 4;
    return (
      3 +
      (this.meta.tienePeriodo ? 1 : 0) +
      this.meta.camposTexto.length
    );
  }

  cargar(): void {
    if (!this.meta) return;
    this.cargando = true;
    this.error = null;
    this.expandido = null;
    this.confirmando = null;

    this.api
      .listar(this.meta.recurso, {
        anio: this.filtros.anio,
        mes: this.filtros.mes,
        tipo: this.meta.tipoCampo ? this.filtros.tipo : null,
        q: this.filtros.q,
        skip: this.pagina * this.limite,
        limit: this.limite,
      })
      .subscribe({
        next: (res) => {
          this.registros = res.registros;
          this.total = res.total;
          this.cargando = false;
        },
        error: () => {
          this.error = 'No se pudieron cargar los registros.';
          this.cargando = false;
        },
      });
  }

  aplicarFiltros(): void {
    this.pagina = 0;
    this.cargar();
  }

  limpiarFiltros(): void {
    this.filtros = { anio: null, mes: null, tipo: '', q: '' };
    this.pagina = 0;
    this.cargar();
  }

  irPagina(pagina: number | '...'): void {
    if (pagina === '...' || pagina < 0 || pagina >= this.totalPaginas) return;
    this.pagina = pagina;
    this.cargar();
  }

  paginas(): (number | '...')[] {
    const total = this.totalPaginas;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i);

    const visibles = new Set<number>([0, total - 1, this.pagina]);
    for (let d = 1; d <= 2; d++) {
      if (this.pagina - d >= 0) visibles.add(this.pagina - d);
      if (this.pagina + d < total) visibles.add(this.pagina + d);
    }

    const orden = [...visibles].sort((a, b) => a - b);
    const salida: (number | '...')[] = [];
    let previo = -1;
    for (const numero of orden) {
      if (previo >= 0 && numero - previo > 1) salida.push('...');
      salida.push(numero);
      previo = numero;
    }
    return salida;
  }

  alternarDetalle(id: number): void {
    this.expandido = this.expandido === id ? null : id;
    this.confirmando = null;
  }

  confirmarEliminar(id: number): void {
    this.confirmando = id;
    this.expandido = null;
  }

  cancelarEliminar(): void {
    this.confirmando = null;
  }

  eliminar(id: number): void {
    if (!this.meta) return;
    this.borrando = id;
    this.api.eliminar(this.meta.recurso, id).subscribe({
      next: () => {
        this.borrando = null;
        this.confirmando = null;
        // Si borramos el último de la página, retrocede para no quedar vacío.
        if (this.registros.length === 1 && this.pagina > 0) this.pagina--;
        this.cargar();
      },
      error: () => {
        this.borrando = null;
        this.error = 'No se pudo eliminar el registro.';
      },
    });
  }

  periodo(registro: StdRegistro): string {
    const mes = registro['mes'] as number | null | undefined;
    const anio = registro['anio'] as number | null | undefined;
    if (mes && anio) return `${this.meses[mes - 1] ?? mes} ${anio}`;
    return '—';
  }

  valor(registro: StdRegistro, campo: string): string {
    const v = registro[campo];
    if (v === null || v === undefined || v === '') return '—';
    return String(v);
  }

  resumenJson(registro: StdRegistro): string {
    if (!this.meta) return '';
    return this.meta.camposJson
      .map((campo) => {
        const v = registro[campo.campo];
        if (v === null || v === undefined) return `${campo.etiqueta}: -`;
        if (this.meta?.recurso === 'aliemntacion' && campo.campo === 'raciones') {
          const servicios = Array.isArray((v as any)?.servicios) ? (v as any).servicios.length : 0;
          return `${campo.etiqueta}: ${servicios} servicio(s)`;
        }
        if (Array.isArray(v)) return `${campo.etiqueta}: ${v.length} ítems`;
        if (typeof v === 'object') {
          return `${campo.etiqueta}: ${Object.keys(v as object).length} conceptos`;
        }
        return `${campo.etiqueta}: ${v}`;
      })
      .join(' · ');
  }

  tieneDatos(registro: StdRegistro, campo: string): boolean {
    const v = registro[campo];
    return v !== null && v !== undefined;
  }
}
