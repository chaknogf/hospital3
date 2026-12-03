import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { StdReportesStatsComponent } from './std-reportes-stats.component';
import { StdReportesService } from './std-reportes.service';

describe('StdReportesStatsComponent', () => {
  let fixture: ComponentFixture<StdReportesStatsComponent>;
  let component: StdReportesStatsComponent;
  let api: jasmine.SpyObj<StdReportesService>;

  const estadisticas = {
    recurso: 'anestesias',
    tabla: 'std_anestesias',
    total_registros: 12,
    conceptos: [{ ruta: 'otros_datos.sala', total: 4, registros: 3 }],
    por_periodo: [{ anio: 2025, mes: 3, registros: 5, totales: {} }],
    por_tipo: [{ valor: 'General', registros: 7 }],
  };

  async function crear(recurso = 'anestesias'): Promise<void> {
    api = jasmine.createSpyObj<StdReportesService>('StdReportesService', [
      'estadisticas',
    ]);
    api.estadisticas.and.returnValue(of(estadisticas as any));

    await TestBed.configureTestingModule({
      imports: [StdReportesStatsComponent],
      providers: [
        { provide: StdReportesService, useValue: api },
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => recurso } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StdReportesStatsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('carga las estadísticas del recurso usando los filtros por defecto', async () => {
    await crear();

    expect(component.meta?.recurso).toBe('anestesias');
    expect(api.estadisticas).toHaveBeenCalledWith('anestesias', {
      anio: null,
      mes: null,
      tipo: null,
    });
    expect(component.estadisticas?.total_registros).toBe(12);
    expect(component.cargando).toBeFalse();
  });

  it('reenvía año, mes y tipo al actualizar', async () => {
    await crear();
    api.estadisticas.calls.reset();

    component.filtroAnio = 2025;
    component.filtroMes = 3;
    component.filtroTipo = 'General';
    component.cargarEstadisticas();

    expect(api.estadisticas).toHaveBeenCalledWith('anestesias', {
      anio: 2025,
      mes: 3,
      tipo: 'General',
    });
  });

  it('muestra un error cuando falla la consulta', async () => {
    await crear();
    api.estadisticas.and.returnValue(
      throwError(() => new Error('fallo de red'))
    );

    component.cargarEstadisticas();

    expect(component.error).toBe('No se pudieron cargar las estadísticas.');
    expect(component.cargando).toBeFalse();
  });

  it('no consulta si el recurso de la ruta no existe', async () => {
    await crear('no-existe');

    expect(component.meta).toBeNull();
    expect(api.estadisticas).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Recurso STD no encontrado'
    );
  });
});
