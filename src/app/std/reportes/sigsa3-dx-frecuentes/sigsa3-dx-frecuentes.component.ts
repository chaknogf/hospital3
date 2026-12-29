// sigsa3-dx-frecuentes.component.ts

import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Sigsa3Service } from '../../sigsa3/sigsa3.service';
import { Sigsa3DxItem } from '../../../interface/sigsa3.interface';

interface DxRow {
  dx: string;
  m: number;
  f: number;
  total: number;
}

interface TablaTC {
  tipoConsulta: string;
  rows: DxRow[];
  totalM: number;
  totalF: number;
  totalTabla: number;
}

interface EspecialidadGrupo {
  especialidad: string;
  tablas: TablaTC[];
  totalEspecialidad: number;
}

@Component({
  selector: 'app-sigsa3-dx-frecuentes',
  imports: [FormsModule, RouterLink],
  templateUrl: './sigsa3-dx-frecuentes.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./sigsa3-dx-frecuentes.component.css']
})
/** Presenta los diagnósticos más frecuentes registrados en SIGSA-3. */
export class Sigsa3DxFrecuentesComponent implements OnInit {

  private api = inject(Sigsa3Service);

  data: any = null;
  datos: Sigsa3DxItem[] = [];
  cargando = false;
  error: string | null = null;
  desde = '';
  hasta = '';
  top = 10;

  tipoConsultaFilter: number | '' = '';
  especialidadFilter = '';
  nombreDxFilter = '';
  codigoCie10Filter = '';
  especialidades: string[] = [];

  grupos: EspecialidadGrupo[] = [];
  totalGeneral = 0;

  /** Solo la última petición puede actualizar la vista. */
  private peticionActual = 0;

  ngOnInit(): void {
    this.mesActual();
  }

  /** Rango del mes en curso: del día 1 a hoy. */
  mesActual(): void {
    const hoy = new Date();
    this.aplicarRango(
      this.fechaLocal(new Date(hoy.getFullYear(), hoy.getMonth(), 1)),
      this.fechaLocal(hoy)
    );
  }

  /** Mes calendario completo anterior (útil para cerrar el reporte mensual). */
  mesAnterior(): void {
    const hoy = new Date();
    this.aplicarRango(
      this.fechaLocal(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)),
      this.fechaLocal(new Date(hoy.getFullYear(), hoy.getMonth(), 0))
    );
  }

  /** Del 1 de enero del año en curso a hoy. */
  esteAnio(): void {
    const hoy = new Date();
    this.aplicarRango(this.fechaLocal(new Date(hoy.getFullYear(), 0, 1)), this.fechaLocal(hoy));
  }

  cambiarDesde(valor: string): void {
    this.desde = valor;
    this.cargar();
  }

  cambiarHasta(valor: string): void {
    this.hasta = valor;
    this.cargar();
  }

  cambiarTop(valor: number): void {
    this.top = valor;
    this.cargar();
  }

  cambiarTipo(valor: number | ''): void {
    this.tipoConsultaFilter = valor;
    this.cargar();
  }

  cambiarEspecialidad(valor: string): void {
    this.especialidadFilter = valor;
    this.cargar();
  }

  /** Limpia solo los filtros de diagnóstico y recarga el reporte. */
  limpiarFiltrosDx(): void {
    this.nombreDxFilter = '';
    this.codigoCie10Filter = '';
    this.cargar();
  }

  cargar(): void {
    if (!this.desde || !this.hasta) {
      this.cargando = false;
      this.error = 'Selecciona las fechas "Desde" y "Hasta".';
      return;
    }
    // Las fechas están en ISO (YYYY-MM-DD): el orden lexicográfico equivale al cronológico.
    if (this.desde > this.hasta) {
      this.cargando = false;
      this.error = 'La fecha "Desde" no puede ser posterior a "Hasta".';
      return;
    }

    this.cargando = true;
    this.error = null;
    const peticion = ++this.peticionActual;
    const tc = this.tipoConsultaFilter !== '' ? Number(this.tipoConsultaFilter) : undefined;
    const esp = this.especialidadFilter || undefined;
    const nombre = this.nombreDxFilter.trim() || undefined;
    const codigo = this.codigoCie10Filter.trim() || undefined;

    this.api.sigsa3DxFrecuentes(this.desde, this.hasta, this.top, tc, esp, nombre, codigo).subscribe({
      next: (res) => {
        if (peticion !== this.peticionActual) return; // respuesta antigua: descartar
        this.data = res;
        this.datos = res.datos || [];
        this.totalGeneral = res.total_general || 0;
        this.extraerEspecialidades();
        this.construirGrupos();
        this.cargando = false;
      },
      error: () => {
        if (peticion !== this.peticionActual) return;
        this.error = 'Error al cargar datos';
        this.cargando = false;
      }
    });
  }

  private aplicarRango(desde: string, hasta: string): void {
    this.desde = desde;
    this.hasta = hasta;
    this.cargar();
  }

  /** Fecha local en YYYY-MM-DD (evita el corrimiento de `toISOString`, que usa UTC). */
  private fechaLocal(fecha: Date): string {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }

  private extraerEspecialidades(): void {
    const set = new Set<string>();
    for (const d of this.datos) {
      if (d.especialidad) set.add(d.especialidad);
    }
    this.especialidades = [...set].sort();
  }

  private construirGrupos(): void {
    const espMap = new Map<string, Map<string, DxRow[]>>();

    for (const d of this.datos) {
      const esp = d.especialidad || 'Sin especialidad';
      const tc = d.tipo_consulta || 'Sin tipo';

      if (!espMap.has(esp)) espMap.set(esp, new Map());
      const tcMap = espMap.get(esp)!;
      if (!tcMap.has(tc)) tcMap.set(tc, []);

      tcMap.get(tc)!.push({
        dx: d.dx || '—',
        m: d.total_m || 0,
        f: d.total_f || 0,
        total: d.total,
      });
    }

    this.grupos = [...espMap.entries()]
      .map(([especialidad, tcMap]) => {
        const tablas: TablaTC[] = [];
        let totalEsp = 0;

        for (const [tc, itemsOriginal] of tcMap) {
          const rows = [...itemsOriginal].sort((a, b) => {
            if (a.dx === 'Resto de causas') return 1;
            if (b.dx === 'Resto de causas') return -1;
            return 0;
          });

          const totalM = rows.reduce((s, r) => s + r.m, 0);
          const totalF = rows.reduce((s, r) => s + r.f, 0);
          const totalTabla = totalM + totalF;
          totalEsp += totalTabla;

          // Sin filtro de tipo el backend agrupa el total de la especialidad.
          const etiqueta =
            tc === 'Todos los tipos' ? 'Total de la especialidad (todos los tipos)' : tc;

          tablas.push({ tipoConsulta: etiqueta, rows, totalM, totalF, totalTabla });
        }

        tablas.sort((a, b) => b.totalTabla - a.totalTabla);

        return { especialidad, tablas, totalEspecialidad: totalEsp };
      })
      .sort((a, b) => b.totalEspecialidad - a.totalEspecialidad);
  }
}
