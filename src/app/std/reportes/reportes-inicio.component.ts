import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { SafeHtml } from '@angular/platform-browser';
import { IconService } from '../../service/icon.service';
import { menuColor } from '../../shared/module-menu';

@Component({
  selector: 'app-reportes-inicio',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './reportes-inicio.component.html',
  styleUrls: ['./reportes-inicio.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
})
/** Muestra el índice de reportes disponibles. */
export class ReportesInicioComponent implements OnInit {
  title = 'Reportes';
  subtitle = 'Reportes y estadísticas del hospital';
  accent = '#22d3ee';
  menuColor = menuColor;

  options: { nombre: string; descripcion: string; ruta: string; icon: string }[] = [];
  icons: { [key: string]: SafeHtml } = {};

  constructor(
    private router: Router,
    private iconService: IconService
  ) {
    this.icons = {
      consultas: this.iconService.getIcon('consultasIcon'),
      baby: this.iconService.getIcon('babyIcon'),
      calendar: this.iconService.getIcon('calendarIcon'),
      doctor: this.iconService.getIcon('doctorIcon'),
      paciente: this.iconService.getIcon('patientIcon'),
      ingreso: this.iconService.getIcon('ingresoIcon'),
      archivo: this.iconService.getIcon('archivoIcon'),
      enfermo: this.iconService.getIcon('enfermoIcon'),
      compartir: this.iconService.getIcon('compartirIcon'),
      datos: this.iconService.getIcon('datosIcon'),
      medical: this.iconService.getIcon('medicalServiceIcon'),
    };
  }

  ngOnInit() {
    const stdBase = this.router.url.startsWith('/estadistica')
      ? '/estadistica/std'
      : '/reportes/std';
    this.options = [
      { nombre: 'Reportes STD', descripcion: 'Tablas estadísticas mensuales del hospital', ruta: stdBase, icon: 'datos' },
      { nombre: 'Pacientes Atendidos', descripcion: 'Por tipo consulta, especialidad y sexo', ruta: '/reportes/pacientes-atendidos', icon: 'consultas' },
      { nombre: 'Hospitalización Infantil', descripcion: '>28 días y <5 años por especialidad', ruta: '/reportes/hospitalizacion-infantil', icon: 'baby' },
      { nombre: 'Promedio Diario', descripcion: 'Promedio de consultas por especialidad', ruta: '/reportes/promedio-diario', icon: 'calendar' },
      { nombre: 'Personal del Hospital', descripcion: 'Consultas de personal del hospital', ruta: '/reportes/personal-hospital', icon: 'doctor' },
      { nombre: 'Estudiantes Públicos', descripcion: 'Consultas de estudiantes públicos', ruta: '/reportes/estudiante-publico', icon: 'paciente' },
      { nombre: 'Reingresos', descripcion: 'Reingresos hospitalarios con clasificación', ruta: '/reportes/reingresos', icon: 'ingreso' },
      { nombre: 'Reingresos Tipo 3', descripcion: 'Listado de reingresos tipo 3', ruta: '/reportes/reingresos-tipo3', icon: 'archivo' },
      { nombre: 'Activos >7 Días', descripcion: 'Consultas activas mayores a 7 días', ruta: '/reportes/activos-mayores-7-dias', icon: 'enfermo' },
      { nombre: 'Estadísticas Nacimientos', descripcion: 'Estadísticas de nacimientos', ruta: '/reportes/estadisticas-nacimientos', icon: 'compartir' },
      { nombre: 'Procedimientos', descripcion: 'Reporte por especialidad, servicio, sexo y resumen', ruta: '/reportes/procedimientos', icon: 'datos' },
      { nombre: 'SIGSA-3 por Especialidad', descripcion: 'Consultas por especialidad, tipo y sexo', ruta: '/reportes/sigsa3-estadistica', icon: 'consultas' },
      { nombre: 'SIGSA-3 Dx Frecuentes', descripcion: 'Top 10 diagnósticos más frecuentes', ruta: '/reportes/sigsa3-dx-frecuentes', icon: 'datos' },
      { nombre: 'Diagnósticos CIE-10 Z', descripcion: 'Filtrar por códigos Z:34 y Z:10', ruta: '/reportes/dx-z-cie10', icon: 'archivo' },
      { nombre: 'Indicadores Consultas', descripcion: 'Banderas del jsonb indicadores por período', ruta: '/reportes/indicadores-consultas', icon: 'datos' },
      { nombre: 'Referencias Consultas', descripcion: 'Viene referido de / va referido a', ruta: '/reportes/referencias-consultas', icon: 'compartir' },
    ];
  }

  navegar(ruta: string) {
    this.router.navigate([ruta]);
  }
}
