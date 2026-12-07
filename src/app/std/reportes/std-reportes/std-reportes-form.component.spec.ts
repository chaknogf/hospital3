import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { StdReportesFormComponent } from './std-reportes-form.component';
import { StdReportesService } from './std-reportes.service';

describe('StdReportesFormComponent', () => {
  async function crear(
    recurso = 'anestesias',
    id: string | null = null,
    url: string | null = null
  ): Promise<{
    fixture: ComponentFixture<StdReportesFormComponent>;
    component: StdReportesFormComponent;
    api: jasmine.SpyObj<StdReportesService>;
    router: Router;
  }> {
    const api = jasmine.createSpyObj<StdReportesService>('StdReportesService', [
      'obtener',
      'crear',
      'actualizar',
    ]);
    api.obtener.and.returnValue(
      of({
        id: 7,
        anio: 2024,
        mes: 5,
        masculino: '4',
        femenino: '3',
        otros_datos: { sala: 'A', edad: 30 },
      } as any)
    );
    api.crear.and.returnValue(of({ id: 99 } as any));
    api.actualizar.and.returnValue(of({ id: 7 } as any));

    await TestBed.configureTestingModule({
      imports: [StdReportesFormComponent],
      providers: [
        { provide: StdReportesService, useValue: api },
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) =>
                  key === 'recurso' ? recurso : key === 'id' ? id : null,
              },
            },
          },
        },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    if (url) {
      Object.defineProperty(router, 'url', { configurable: true, value: url });
    }
    spyOn(router, 'navigate');

    const fixture = TestBed.createComponent(StdReportesFormComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    return { fixture, component, api, router };
  }

  it('inicializa un formulario vacío para un recurso conocido', async () => {
    const { component } = await crear();

    expect(component.meta?.recurso).toBe('anestesias');
    expect(component.titulo).toBe('Nuevo Anestesias');
    expect(component.textos['masculino']).toBe('');
    expect(component.pares['otros_datos']).toEqual([{ clave: '', valor: '' }]);
    expect(component.avanzado['otros_datos']).toBeFalse();
  });

  it('construye el payload de creación y navega al listado', async () => {
    const { component, api, router } = await crear();

    component.anio = 2025;
    component.mes = 4;
    component.textos['masculino'] = '5';
    component.textos['femenino'] = '';
    component.pares['otros_datos'] = [
      { clave: 'sala', valor: 'A' },
      { clave: 'edad', valor: '30' },
      { clave: 'activo', valor: 'true' },
      { clave: '  ', valor: 'ignorado' },
    ];

    component.guardar();

    expect(api.crear).toHaveBeenCalledWith('anestesias', {
      anio: 2025,
      mes: 4,
      masculino: '5',
      femenino: null,
      otros_datos: { sala: 'A', edad: 30, activo: true },
    });
    expect(router.navigate).toHaveBeenCalledWith(['/reportes/std', 'anestesias']);
  });

  it('carga un registro existente y lo actualiza', async () => {
    const { component, api, router } = await crear('anestesias', '7');

    expect(api.obtener).toHaveBeenCalledWith('anestesias', 7);
    expect(component.titulo).toBe('Editar Anestesias');
    expect(component.anio).toBe(2024);
    expect(component.mes).toBe(5);
    expect(component.textos['masculino']).toBe('4');
    expect(component.pares['otros_datos']).toContain({ clave: 'sala', valor: 'A' });

    component.textos['masculino'] = '9';
    component.guardar();

    expect(api.actualizar).toHaveBeenCalledWith(
      'anestesias',
      7,
      jasmine.objectContaining({ anio: 2024, mes: 5, masculino: '9' })
    );
    expect(router.navigate).toHaveBeenCalledWith(['/reportes/std', 'anestesias']);
  });

  it('guarda JSON anidado desde el editor avanzado', async () => {
    const { component, api } = await crear();

    component.avanzado['otros_datos'] = true;
    component.jsonTexto['otros_datos'] = '{"sala":"B","nested":{"x":1}}';
    component.guardar();

    expect(api.crear).toHaveBeenCalledWith(
      'anestesias',
      jasmine.objectContaining({
        otros_datos: { sala: 'B', nested: { x: 1 } },
      })
    );
  });

  it('rechaza JSON inválido sin enviar la petición', async () => {
    const { component, api } = await crear();

    component.avanzado['otros_datos'] = true;
    component.jsonTexto['otros_datos'] = '{no es json';
    component.guardar();

    expect(api.crear).not.toHaveBeenCalled();
    expect(component.error).toContain('no es válido');
  });

  it('convierte campos numéricos y mantiene el editor simple', async () => {
    const { component, api } = await crear('metas-fisicas');

    component.textos['ue'] = '12';
    component.pares['programa13'] = [{ clave: 'consultas', valor: '4' }];
    component.guardar();

    expect(api.crear).toHaveBeenCalledWith(
      'metas-fisicas',
      jasmine.objectContaining({
        ue: 12,
        programa13: { consultas: 4 },
      })
    );
  });

  it('alterna entre editor simple y avanzado conservando los pares', async () => {
    const { component } = await crear();

    component.pares['otros_datos'] = [
      { clave: 'sala', valor: 'A' },
      { clave: 'edad', valor: '30' },
    ];

    component.alternarAvanzado('otros_datos');
    expect(component.avanzado['otros_datos']).toBeTrue();
    expect(component.jsonTexto['otros_datos']).toContain('"sala": "A"');

    component.jsonTexto['otros_datos'] = '{"sala":"B","edad":31}';
    component.alternarAvanzado('otros_datos');

    expect(component.avanzado['otros_datos']).toBeFalse();
    expect(component.pares['otros_datos']).toEqual([
      { clave: 'sala', valor: 'B' },
      { clave: 'edad', valor: '31' },
    ]);
  });

  it('vuelve al listado dentro del módulo de estadística', async () => {
    const { component, api, router } = await crear(
      'anestesias',
      null,
      '/estadistica/std/anestesias/nuevo'
    );

    component.anio = 2025;
    component.mes = 1;
    component.textos['masculino'] = '2';
    component.guardar();

    expect(component.base).toBe('/estadistica/std');
    expect(api.crear).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith([
      '/estadistica/std',
      'anestesias',
    ]);
  });

  it('construye el payload de raciones por servicio para alimentación', async () => {
    const { component, api } = await crear('aliemntacion');

    component.anio = 2026;
    component.mes = 5;
    component.racionesServicios = [
      {
        servicio: 'Pediatría',
        desayunos: 10,
        refaccion_matutina: 10,
        almuerzos: 10,
        refaccion_vespertina: 10,
        cenas: 10,
        colacion_nocturna: 0,
        dietas_especiales: 2,
      },
    ];

    component.guardar();

    expect(api.crear).toHaveBeenCalledWith(
      'aliemntacion',
      jasmine.objectContaining({
        anio: 2026,
        mes: 5,
        raciones: {
          servicios: [
            jasmine.objectContaining({
              servicio: 'Pediatría',
              desayunos: 10,
              almuerzos: 10,
              cenas: 10,
              dietas_especiales: 2,
              total: 52,
            }),
          ],
        },
      })
    );
  });
});
