import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { StdReportesService } from './std-reportes.service';
import { buscarRecurso, MESES, StdRecursoMeta, StdEstadisticas, stdBasePath } from './std-reportes.interface';

@Component({
  selector: 'app-std-reportes-stats',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink],
  template: `
    <div class="page-container">
      @if (meta; as m) {
        <div class="page-header">
          <a class="btn-back" [routerLink]="[base, m.recurso]">← Volver</a>
          <div class="title-block">
            <h1>Estadísticas de {{ m.nombre }}</h1>
            <p class="page-subtitle">{{ m.descripcion }}</p>
          </div>
        </div>

        <div class="filters-row">
          <div class="filter-group">
            <label for="stats-anio">Año:</label>
            <input
              id="stats-anio"
              type="number"
              min="1900"
              max="2100"
              [(ngModel)]="filtroAnio"
              class="filter-input"
              placeholder="Todos"
            />
          </div>
          @if (m.tienePeriodo) {
            <div class="filter-group">
              <label for="stats-mes">Mes:</label>
              <select id="stats-mes" [(ngModel)]="filtroMes" class="filter-input">
                <option [ngValue]="null">Todos</option>
                @for (mes of MESES; track $index) {
                  <option [ngValue]="$index + 1">{{ mes }}</option>
                }
              </select>
            </div>
          }
          @if (m.tipoCampo) {
            <div class="filter-group">
              <label for="stats-tipo">{{ m.tipoEtiqueta }}:</label>
              <input id="stats-tipo" type="text" [(ngModel)]="filtroTipo" class="filter-input" placeholder="Todos">
            </div>
          }
          <button class="btn-primary" (click)="cargarEstadisticas()">Actualizar</button>
        </div>

        @if (cargando) {
          <div class="state-box spinner" aria-live="polite"></div>
        }

        @if (error) {
          <div class="state-box error">{{ error }}</div>
        }

        @if (estadisticas; as stats) {
          <div class="stats-section">
            <div class="stat-card">
              <div class="stat-value">{{ stats.total_registros }}</div>
              <div class="stat-label">Total Registros</div>
            </div>

            <div class="subsection">
              <h3>Por Tipo</h3>
              @if (stats.por_tipo.length) {
                <table class="stats-table">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Registros</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (item of stats.por_tipo; track item.valor) {
                      <tr>
                        <td>{{ item.valor }}</td>
                        <td class="number">{{ item.registros }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              } @else {
                <p class="no-data">No hay datos por tipo.</p>
              }
            </div>

            <div class="subsection">
              <h3>Por Período</h3>
              @if (stats.por_periodo.length) {
                <div class="periodo-list">
                  @for (p of stats.por_periodo; track p.anio + '-' + p.mes) {
                    <div class="periodo-item">
                      <span class="periodo-label">
                        @if (p.anio && p.mes) {
                          {{ MESES[p.mes - 1] }} {{ p.anio }}
                        } @else {
                          Período indefinido
                        }
                      </span>
                      <span class="registros">{{ p.registros }} registros</span>
                    </div>
                  }
                </div>
              } @else {
                <p class="no-data">No hay datos por período.</p>
              }
            </div>

            <div class="subsection">
              <h3>Conceptos</h3>
              @if (stats.conceptos.length) {
                <table class="stats-table">
                  <thead>
                    <tr>
                      <th>Ruta</th>
                      <th>Total</th>
                      <th>Registros</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (c of stats.conceptos; track c.ruta) {
                      <tr>
                        <td>{{ c.ruta }}</td>
                        <td class="number">{{ c.total }}</td>
                        <td class="number">{{ c.registros }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              } @else {
                <p class="no-data">No hay datos de conceptos.</p>
              }
            </div>
          </div>
        }
      } @else {
        <div class="state-box error">Recurso STD no encontrado.</div>
      }
    </div>
  `,
  styleUrls: ['./std-reportes.shared.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class StdReportesStatsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(StdReportesService);

  readonly base = stdBasePath(this.router.url);
  readonly MESES = MESES;

  meta: StdRecursoMeta | null = null;
  estadisticas: StdEstadisticas | null = null;
  cargando = false;
  error: string | null = null;

  filtroAnio: number | null = null;
  filtroMes: number | null = null;
  filtroTipo: string = '';

  ngOnInit(): void {
    const recursoParam = this.route.snapshot.paramMap.get('recurso') ?? '';
    this.meta = buscarRecurso(recursoParam);

    if (this.meta) {
      this.cargarEstadisticas();
    }
  }

  cargarEstadisticas(): void {
    if (!this.meta) return;

    this.cargando = true;
    this.error = null;

    const tipo = this.filtroTipo || undefined;

    this.api
      .estadisticas(this.meta.recurso, {
        anio: this.filtroAnio,
        mes: this.filtroMes,
        tipo: tipo || null,
      })
      .subscribe({
        next: (res) => {
          this.estadisticas = res;
          this.cargando = false;
        },
        error: () => {
          this.error = 'No se pudieron cargar las estadísticas.';
          this.cargando = false;
        },
      });
  }
}