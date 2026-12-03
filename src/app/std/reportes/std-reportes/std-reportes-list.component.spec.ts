import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';

import { StdReportesListComponent } from './std-reportes-list.component';
import { StdReportesService } from './std-reportes.service';
import { AuthService } from '../../../service/auth.service';

describe('StdReportesListComponent', () => {
  let fixture: ComponentFixture<StdReportesListComponent>;
  let component: StdReportesListComponent;
  let api: jasmine.SpyObj<StdReportesService>;

  const registros = [
    {
      id: 1,
      anio: 2025,
      mes: 3,
      masculino: '3',
      femenino: '2',
      otros_datos: { sala: 'A', edad: 30 },
    },
    {
      id: 2,
      anio: null,
      mes: null,
      masculino: null,
      femenino: '',
      otros_datos: [1, 2, 3],
    },
  ];

  beforeEach(async () => {
    api = jasmine.createSpyObj<StdReportesService>('StdReportesService', [
      'listar',
      'eliminar',
    ]);
    api.listar.and.returnValue(of({ total: 2, registros } as any));
    api.eliminar.and.returnValue(of(void 0));

    await TestBed.configureTestingModule({
      imports: [StdReportesListComponent],
      providers: [
        { provide: StdReportesService, useValue: api },
        { provide: AuthService, useValue: { role: () => 'admin' } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'anestesias' } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StdReportesListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('carga la primera página del recurso de la ruta', () => {
    expect(component.meta?.recurso).toBe('anestesias');
    expect(api.listar).toHaveBeenCalledWith('anestesias', {
      anio: null,
      mes: null,
      tipo: '',
      q: '',
      skip: 0,
      limit: 25,
    });
    expect(component.registros.length).toBe(2);
    expect(component.total).toBe(2);
    expect(component.cargando).toBeFalse();
  });

  it('calcula el período, los valores y el resumen de los JSON', () => {
    expect(component.periodo(registros[0])).toBe('Marzo 2025');
    expect(component.periodo(registros[1])).toBe('—');
    expect(component.valor(registros[0], 'masculino')).toBe('3');
    expect(component.valor(registros[1], 'femenino')).toBe('—');
    expect(component.resumenJson(registros[0])).toContain('Otros datos: 2 conceptos');
    expect(component.resumenJson(registros[1])).toContain('Otros datos: 3 ítems');
    expect(component.tieneDatos(registros[0], 'otros_datos')).toBeTrue();
    expect(component.tieneDatos(registros[1], 'no_existe')).toBeFalse();
  });

  it('limpia los filtros, vuelve a la primera página y recarga', () => {
    component.filtros = { anio: 2024, mes: 2, tipo: 'General', q: 'x' };
    component.pagina = 3;
    api.listar.calls.reset();

    component.limpiarFiltros();

    expect(component.filtros).toEqual({ anio: null, mes: null, tipo: '', q: '' });
    expect(component.pagina).toBe(0);
    expect(api.listar).toHaveBeenCalledTimes(1);
    expect(api.listar.calls.mostRecent().args[1]).toEqual(
      jasmine.objectContaining({ anio: null, mes: null, tipo: '', q: '', skip: 0 })
    );
  });

  it('pagina resultados y genera elipsis cuando hay muchas páginas', () => {
    component.total = 300;
    component.pagina = 5;

    expect(component.totalPaginas).toBe(12);
    expect(component.paginas()).toEqual([0, '...', 3, 4, 5, 6, 7, '...', 11]);
  });

  it('no navega fuera de rango ni con el marcador de elipsis', () => {
    component.total = 100;
    component.pagina = 0;

    component.irPagina('...');
    component.irPagina(-1);
    component.irPagina(1);

    expect(component.pagina).toBe(1);
    expect(api.listar).toHaveBeenCalledTimes(2);
  });

  it('elimina un registro y recarga el listado', () => {
    expect(component.esAdmin).toBeTrue();
    api.listar.calls.reset();

    component.confirmarEliminar(1);
    expect(component.confirmando).toBe(1);
    expect(component.expandido).toBeNull();

    component.eliminar(1);

    expect(api.eliminar).toHaveBeenCalledWith('anestesias', 1);
    expect(api.listar).toHaveBeenCalledTimes(1);
    expect(component.borrando).toBeNull();
    expect(component.confirmando).toBeNull();
  });
});
