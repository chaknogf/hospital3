import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { StdReportesService } from './std-reportes.service';
import { OfflineSyncService } from '../../../service/offline-sync.service';
import { AuthService } from '../../../service/auth.service';

describe('StdReportesService', () => {
  let service: StdReportesService;
  let httpMock: HttpTestingController;
  let auth: { logOut: jasmine.Spy };

  beforeEach(() => {
    auth = { logOut: jasmine.createSpy('logOut') };

    TestBed.configureTestingModule({
      providers: [
        StdReportesService,
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: OfflineSyncService,
          useValue: {
            isOnline: () => true,
            enqueueMutation: jasmine.createSpy('enqueueMutation'),
            cacheKey: (_url: string, params?: any) =>
              `${_url}|${params?.toString?.() ?? ''}`,
            cacheGet: (_key: string, req$: any) => req$,
          },
        },
        { provide: AuthService, useValue: auth },
      ],
    });

    service = TestBed.inject(StdReportesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('carga el catálogo de tablas STD', () => {
    service.catalogo().subscribe((tablas) => {
      expect(tablas.length).toBe(2);
    });

    const req = httpMock.expectOne(`${service.baseUrl}/std-reportes`);
    expect(req.request.method).toBe('GET');
    req.flush([
      { recurso: 'anestesias', tabla: 'std_anestesias', columnas: [], filtros: [], total_registros: 1 },
      { recurso: 'rayosx', tabla: 'std_rayosx', columnas: [], filtros: [], total_registros: 0 },
    ]);
  });

  it('lista un recurso enviando solo los filtros con valor', () => {
    service
      .listar('anestesias', {
        anio: 2025,
        mes: null,
        tipo: '',
        q: 'general',
        skip: 25,
        limit: 25,
      })
      .subscribe((res) => expect(res.total).toBe(1));

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${service.baseUrl}/std-reportes/anestesias` &&
        r.method === 'GET'
    );
    expect(req.request.params.get('anio')).toBe('2025');
    expect(req.request.params.has('mes')).toBeFalse();
    expect(req.request.params.has('tipo')).toBeFalse();
    expect(req.request.params.get('q')).toBe('general');
    expect(req.request.params.get('skip')).toBe('25');
    expect(req.request.params.get('limit')).toBe('25');
    req.flush({ total: 1, registros: [{ id: 1 }] });
  });

  it('obtiene, crea, actualiza y elimina un registro', () => {
    service.obtener('rayosx', 7).subscribe((r) => expect(r.id).toBe(7));
    const get = httpMock.expectOne(`${service.baseUrl}/std-reportes/rayosx/7`);
    expect(get.request.method).toBe('GET');
    get.flush({ id: 7 });

    service.crear('rayosx', { anio: 2025 }).subscribe((r) => expect(r.id).toBe(8));
    const post = httpMock.expectOne(`${service.baseUrl}/std-reportes/rayosx`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ anio: 2025 });
    post.flush({ id: 8 });

    service
      .actualizar('rayosx', 8, { anio: 2026 })
      .subscribe((r) => expect(r.id).toBe(8));
    const put = httpMock.expectOne(`${service.baseUrl}/std-reportes/rayosx/8`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ anio: 2026 });
    put.flush({ id: 8 });

    service.eliminar('rayosx', 8).subscribe();
    const del = httpMock.expectOne(`${service.baseUrl}/std-reportes/rayosx/8`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
  });

  it('consulta las estadísticas con los filtros de período y tipo', () => {
    service
      .estadisticas('anestesias', { anio: 2024, mes: 2, tipo: 'General' })
      .subscribe((stats) => expect(stats.total_registros).toBe(3));

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${service.baseUrl}/std-reportes/anestesias/estadisticas` &&
        r.method === 'GET'
    );
    expect(req.request.params.get('anio')).toBe('2024');
    expect(req.request.params.get('mes')).toBe('2');
    expect(req.request.params.get('tipo')).toBe('General');
    req.flush({
      recurso: 'anestesias',
      tabla: 'std_anestesias',
      total_registros: 3,
      conceptos: [],
      por_periodo: [],
      por_tipo: [],
    });
  });

  it('cierra la sesión cuando el backend responde 401', () => {
    service.catalogo().subscribe({
      error: (error) => expect(error.status).toBe(401),
    });

    const req = httpMock.expectOne(`${service.baseUrl}/std-reportes`);
    req.flush({ detail: 'No autorizado' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.logOut).toHaveBeenCalled();
  });
});
