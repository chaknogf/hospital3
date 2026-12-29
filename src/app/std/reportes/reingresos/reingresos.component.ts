import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '@services/api.service';

interface ReingresoConteo {
  menores_a_8_dias: number;
  por_complicaciones: number;
  total: number;
}

interface ReingresoEspecialidad extends ReingresoConteo {
  especialidad: string;
  por_sexo?: Record<string, ReingresoConteo>;
}

type ClaveConteo = keyof ReingresoConteo;

@Component({
  selector: 'app-reingresos',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './reingresos.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./reingresos.component.css']
})
/** Resume los reingresos hospitalarios detectados por el servidor. */
export class ReingresosComponent implements OnInit {
  private api = inject(ApiService);
  data: any = null;
  datos: any[] = [];
  resumen: any = {};
  porEspecialidad: ReingresoEspecialidad[] = [];
  cargando = false;
  error: string | null = null;
  desde = '';
  hasta = '';

  ngOnInit(): void {
    const hoy = new Date();
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    this.desde = inicio.toISOString().split('T')[0];
    this.hasta = hoy.toISOString().split('T')[0];
    this.cargar();
  }

  /** Columnas de sexo del pivote; "—" solo aparece si hay reingresos sin sexo. */
  get sexos(): string[] {
    const conSinSexo = this.porEspecialidad.some(e => (e.por_sexo?.['-']?.total || 0) > 0);
    return conSinSexo ? ['M', 'F', '-'] : ['M', 'F'];
  }

  conteoSexo(e: ReingresoEspecialidad, sexo: string): ReingresoConteo {
    return e.por_sexo?.[sexo] || { menores_a_8_dias: 0, por_complicaciones: 0, total: 0 };
  }

  sumSexo(sexo: string, key: ClaveConteo): number {
    return this.porEspecialidad.reduce((acc, e) => acc + (this.conteoSexo(e, sexo)[key] || 0), 0);
  }

  sexoLabel(sexo: string): string {
    return sexo === 'M' ? '♂ M' : sexo === 'F' ? '♀ F' : '—';
  }

  sum(key: ClaveConteo): number {
    return this.porEspecialidad.reduce((acc: number, e) => acc + (e[key] || 0), 0);
  }

  cargar(): void {
    this.cargando = true; this.error = null;
    this.api.getReingresos(this.desde, this.hasta).subscribe({
      next: (res) => { this.data = res; this.datos = res.datos || []; this.resumen = res.resumen || {}; this.porEspecialidad = res.por_especialidad || []; this.cargando = false; },
      error: () => { this.error = 'Error al cargar datos'; this.cargando = false; }
    });
  }
}
