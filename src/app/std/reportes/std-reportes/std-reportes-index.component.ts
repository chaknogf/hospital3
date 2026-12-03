import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { STD_RECURSOS, StdRecursoMeta, stdBasePath } from './std-reportes.interface';

@Component({
  selector: 'app-std-reportes-index',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1>Reportes STD</h1>
        <p class="page-subtitle">Seleccione un tipo de reporte para ver los registros</p>
      </div>

      <div class="recurso-grid">
        @for (recurso of recursos; track recurso.recurso) {
          <a
            class="recurso-card"
            [routerLink]="[base, recurso.recurso]"
          >
            <div class="recurso-head">
              <span class="recurso-icon">📊</span>
              <h3 class="recurso-name">{{ recurso.nombre }}</h3>
            </div>
            <p class="recurso-desc">{{ recurso.descripcion }}</p>
          </a>
        }
      </div>
    </div>
  `,
  styleUrls: ['./std-reportes.shared.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class StdReportesIndexComponent {
  private router = inject(Router);

  recursos: StdRecursoMeta[] = STD_RECURSOS;
  readonly base = stdBasePath(this.router.url);
}