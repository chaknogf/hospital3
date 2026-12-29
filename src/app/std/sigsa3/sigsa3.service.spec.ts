import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { Sigsa3Service } from './sigsa3.service';

describe('Service: Sigsa3Service', () => {
  let service: Sigsa3Service;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        Sigsa3Service,
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ]
    });
    service = TestBed.inject(Sigsa3Service);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('sigsa3DxFrecuentes envía nombre_dx y codigo_cie_10 cuando se proporcionan', () => {
    let resultado: any = null;
    service.sigsa3DxFrecuentes('2026-12-01', '2026-12-27', 10, 1, 'Medicina Interna', 'hipertensión', 'I10')
      .subscribe(r => resultado = r);

    const req = httpMock.expectOne(r => r.url.includes('/estadisticas/sigsa3/dx-frecuentes'));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('desde')).toBe('2026-12-01');
    expect(req.request.params.get('hasta')).toBe('2026-12-27');
    expect(req.request.params.get('top')).toBe('10');
    expect(req.request.params.get('tipo_consulta')).toBe('1');
    expect(req.request.params.get('especialidad')).toBe('Medicina Interna');
    expect(req.request.params.get('nombre_dx')).toBe('hipertensión');
    expect(req.request.params.get('codigo_cie_10')).toBe('I10');
    req.flush({ total_general: 3, datos: [], totales_por_grupo: [] });

    expect(resultado.total_general).toBe(3);
  });

  it('sigsa3DxFrecuentes omite los filtros opcionales vacíos', () => {
    service.sigsa3DxFrecuentes('2026-12-01', '2026-12-27', 5, undefined, undefined, '', '  ')
      .subscribe();

    const req = httpMock.expectOne(r => r.url.includes('/estadisticas/sigsa3/dx-frecuentes'));
    expect(req.request.params.has('nombre_dx')).toBeFalse();
    expect(req.request.params.has('codigo_cie_10')).toBeFalse();
    expect(req.request.params.has('tipo_consulta')).toBeFalse();
    expect(req.request.params.has('especialidad')).toBeFalse();
    req.flush({ total_general: 0, datos: [], totales_por_grupo: [] });
  });
});
