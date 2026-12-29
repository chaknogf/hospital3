import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { ResumenReporteResponse } from '../../../interface/quirofano.interface';
import { EspecialidadesService } from '../../../service/especialidades.service';
import { QuirofanoService } from '../quirofano.service';
import { QuirofanoResumenComponent } from './quirofano-resumen.component';

describe('QuirofanoResumenComponent', () => {
  let component: QuirofanoResumenComponent;
  let fixture: ComponentFixture<QuirofanoResumenComponent>;
  let api: jasmine.SpyObj<QuirofanoService>;

  const kpi = {
    nombre: 'Global',
    es_fallback: false,
    dias_abiertos: 1,
    tiempo_disponible_seg: 36000,
    horas_activo_seg: 0,
    total_intervenciones: 7,
    finalizadas: 7,
    canceladas: 0,
    reprogramadas: 0,
    procedimientos_total: 7,
    porcentaje_uso: 0,
    tasa_cancelacion: 0,
    tasa_cancelacion_con_reprogramadas: 0,
  };

  const respuestaBase: ResumenReporteResponse = {
    fecha_desde: '2026-12-01',
    fecha_hasta: '2026-12-31',
    generado_en: '2026-12-29T12:00:00',
    filtros: {},
    kpi_global: kpi,
    por_quirofano: [],
    procedimientos: [],
    advertencias: [],
    por_servicio: [
      {
        servicio: 'GINE',
        nombre: 'Ginecología',
        total: 4,
        por_sexo_edad: {
          M: { adulto: 1, pedias: 0, total: 1 },
          F: { adulto: 2, pedias: 1, total: 3 },
        },
      },
      {
        servicio: 'CIRU',
        nombre: 'Cirugía',
        total: 2,
        por_sexo_edad: {
          M: { adulto: 0, pedias: 1, total: 1 },
          F: { adulto: 1, pedias: 0, total: 1 },
        },
      },
      {
        servicio: 'TRAU',
        nombre: 'Traumatología',
        total: 1,
        por_sexo_edad: {
          M: { adulto: 0, pedias: 1, total: 1 },
          F: { adulto: 0, pedias: 0, total: 0 },
        },
      },
    ],
  };

  function configurar(res: ResumenReporteResponse) {
    api = jasmine.createSpyObj<QuirofanoService>(
      'QuirofanoService',
      ['getResumenReporte', 'getQuirofanosNumero', 'getConfigPeriodo', 'actualizarConfigPeriodo']
    );
    api.getResumenReporte.and.returnValue(of(res));
    api.getQuirofanosNumero.and.returnValue(of([]));
    api.getConfigPeriodo.and.returnValue(of([]));

    const especialidadesApi = jasmine.createSpyObj<EspecialidadesService>(
      'EspecialidadesService',
      ['getEspecialidades']
    );
    especialidadesApi.getEspecialidades.and.returnValue(of([]));

    TestBed.configureTestingModule({
      imports: [QuirofanoResumenComponent],
      providers: [
        provideRouter([]),
        { provide: QuirofanoService, useValue: api },
        { provide: EspecialidadesService, useValue: especialidadesApi },
      ],
    });

    fixture = TestBed.createComponent(QuirofanoResumenComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('muestra la tabla agrupada por servicio, sexo y edad', () => {
    configurar(respuestaBase);
    expect(component).toBeTruthy();
    expect(component.sexosServicio()).toEqual(['M', 'F']);
    expect(component.edadesServicio()).toEqual(['adulto', 'pedias']);

    const tabla: HTMLTableElement = fixture.nativeElement.querySelector('.tabla-pivote');
    expect(tabla).toBeTruthy();

    const cabecera1 = Array.from(tabla.querySelectorAll('thead tr:first-child th')).map(th => th.textContent?.trim());
    expect(cabecera1).toEqual(['Servicio', '♂ M', '♀ F', 'Total']);
    const cabecera2 = Array.from(tabla.querySelectorAll('thead tr:nth-child(2) th')).map(th => th.textContent?.trim());
    expect(cabecera2).toEqual([
      'Adulto (≥13)', 'Pediátrico (≤12)',
      'Adulto (≥13)', 'Pediátrico (≤12)',
    ]);

    const filas = Array.from(tabla.querySelectorAll('tbody tr')).map(tr =>
      Array.from(tr.querySelectorAll('td')).map(td => td.textContent?.replace(/\s+/g, ' ').trim())
    );
    expect(filas).toEqual([
      ['GinecologíaGINE', '1', '0', '2', '1', '4'],
      ['CirugíaCIRU', '0', '1', '1', '0', '2'],
      ['TraumatologíaTRAU', '0', '1', '0', '0', '1'],
    ]);

    const total = Array.from(tabla.querySelectorAll('tfoot tr td')).map(td => td.textContent?.trim());
    expect(total).toEqual(['Total', '1', '2', '3', '1', '7']);
    expect(component.sumTotalServicio()).toBe(7);
  });

  it('añade columnas para sexo y edad desconocidos solo cuando existen', () => {
    configurar({
      ...respuestaBase,
      por_servicio: [
        {
          servicio: 'GINE',
          nombre: 'Ginecología',
          total: 3,
          por_sexo_edad: {
            M: { adulto: 0, pedias: 0, total: 0 },
            F: { adulto: 1, pedias: 0, sin_edad: 1, total: 2 },
            '-': { adulto: 1, pedias: 0, total: 1 },
          },
        },
      ],
    });

    expect(component.sexosServicio()).toEqual(['M', 'F', '-']);
    expect(component.edadesServicio()).toEqual(['adulto', 'pedias', 'sin_edad']);

    const tabla: HTMLTableElement = fixture.nativeElement.querySelector('.tabla-pivote');
    const cabecera1 = Array.from(tabla.querySelectorAll('thead tr:first-child th')).map(th => th.textContent?.trim());
    expect(cabecera1).toEqual(['Servicio', '♂ M', '♀ F', '—', 'Total']);
    const fila = Array.from(tabla.querySelectorAll('tbody tr:first-child td')).map(td => td.textContent?.replace(/\s+/g, ' ').trim());
    expect(fila).toEqual([
      'GinecologíaGINE',
      '0', '0', '0',  // ♂ M: adulto, pediátrico, sin edad
      '1', '0', '1',  // ♀ F
      '1', '0', '0',  // —
      '3',
    ]);
  });

  it('sigue funcionando si el backend no envía por_servicio', () => {
    configurar({ ...respuestaBase, por_servicio: undefined });
    expect(component.sexosServicio()).toEqual(['M', 'F']);
    expect(component.edadesServicio()).toEqual(['adulto', 'pedias']);
    expect(component.sumTotalServicio()).toBe(0);

    const vacio = fixture.nativeElement.querySelector('.tabla-pivote tbody td.vacio');
    expect(vacio.textContent.trim()).toContain('Sin intervenciones');
  });

  it('pasa los filtros del formulario al backend', () => {
    configurar(respuestaBase);
    component.filtros.patchValue({ especialidad_id: 3, quirofano_numero_id: 2 });
    component.generar();
    expect(api.getResumenReporte).toHaveBeenCalledWith(jasmine.objectContaining({
      especialidad_id: 3,
      quirofano_numero_id: 2,
    }));
  });
});
