import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { DxZCie10Component } from './dx-z-cie10.component';
import { Sigsa3Service } from '../../sigsa3/sigsa3.service';

describe('DxZCie10Component', () => {
  let component: DxZCie10Component;
  let fixture: ComponentFixture<DxZCie10Component>;
  let apiMock: jasmine.SpyObj<Sigsa3Service>;

  beforeEach(async () => {
    apiMock = jasmine.createSpyObj<Sigsa3Service>('Sigsa3Service', ['sigsa3DxZ34', 'sigsa3DxZ10']);
    apiMock.sigsa3DxZ34.and.returnValue(of({
      titulo: 'Z',
      desde: '2026-01-01',
      hasta: '2026-01-31',
      codigos_filtrados: ['Z34'],
      datos: [
        { tipo_consulta: '1 Primera', codigo_cie_10: 'Z34', total: 2, pacientes: 2 },
        { tipo_consulta: '1 Primera', codigo_cie_10: 'Z762', total: 1, pacientes: 1 },
      ],
      total_general: 3,
      total_pacientes: 3,
      generado_en: '2026-01-31T00:00:00'
    }));
    apiMock.sigsa3DxZ10.and.returnValue(of({
      titulo: 'Z10',
      desde: '2026-01-01',
      hasta: '2026-01-31',
      codigos_filtrados: ['Z10.4'],
      datos: [{ tipo_consulta: '2 Reconsulta', codigo_cie_10: 'Z10.4', total: 4, pacientes: 3 }],
      total_general: 4,
      total_pacientes: 3,
      generado_en: '2026-01-31T00:00:00'
    }));

    await TestBed.configureTestingModule({
      imports: [DxZCie10Component],
      providers: [
        provideRouter([]),
        { provide: Sigsa3Service, useValue: apiMock },
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DxZCie10Component);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('carga con filtros por defecto (sin tipo_consulta ni sexo)', () => {
    expect(apiMock.sigsa3DxZ34).toHaveBeenCalled();
    const args = apiMock.sigsa3DxZ34.calls.mostRecent().args;
    expect(args[2]).toBeUndefined();
    expect(args[3]).toBeUndefined();
  });

  it('envia tipo_consulta y sexo al recargar', () => {
    component.desde = '2026-02-01';
    component.hasta = '2026-02-28';
    component.tipoConsulta = '1 Primera';
    component.sexo = 'F';
    component.cargar();

    expect(apiMock.sigsa3DxZ34).toHaveBeenCalledWith('2026-02-01', '2026-02-28', '1 Primera', 'F');
    expect(apiMock.sigsa3DxZ10).toHaveBeenCalledWith('2026-02-01', '2026-02-28', '1 Primera', 'F');
  });

  it('mapea respuesta Z34', () => {
    expect(component.dataZ34?.total_general).toBe(3);
    expect(component.dataZ34?.datos.length).toBe(2);
  });
});
