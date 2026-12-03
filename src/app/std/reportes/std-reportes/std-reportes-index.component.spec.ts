import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { StdReportesIndexComponent } from './std-reportes-index.component';
import {
  STD_RECURSOS,
  buscarRecurso,
  etiquetaConcepto,
  stdBasePath,
} from './std-reportes.interface';

describe('StdReportesIndexComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StdReportesIndexComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('muestra las once tablas STD del catálogo', () => {
    const fixture = TestBed.createComponent(StdReportesIndexComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.recursos.length).toBe(11);
    expect(fixture.nativeElement.textContent).toContain('Reportes STD');
    expect(fixture.nativeElement.textContent).toContain('Laboratorio');
    expect(fixture.nativeElement.textContent).toContain('Trabajo social');
  });

  it('resuelve recursos por su slug y devuelve null para desconocidos', () => {
    expect(buscarRecurso('anestesias')?.tabla).toBe('std_anestesias');
    expect(buscarRecurso('no-existe')).toBeNull();
    expect(new Set(STD_RECURSOS.map((r) => r.recurso)).size).toBe(STD_RECURSOS.length);
  });

  it('genera etiquetas legibles para rutas de conceptos JSON', () => {
    const meta = buscarRecurso('aliemntacion');
    expect(etiquetaConcepto('raciones.racion_normal', meta)).toBe(
      'Raciones · Racion normal'
    );
    expect(etiquetaConcepto('variables[0].total', meta)).toBe(
      'Variables 0 · Total'
    );
  });

  it('calcula la base del módulo según la URL actual', () => {
    expect(stdBasePath('/reportes/std/anestesias')).toBe('/reportes/std');
    expect(stdBasePath('/estadistica/std')).toBe('/estadistica/std');
    expect(stdBasePath('/estadistica/std/rayosx/editar/7')).toBe(
      '/estadistica/std'
    );
    expect(stdBasePath('/otra/ruta')).toBe('/reportes/std');
  });

  it('enlaza los recursos dentro del módulo de estadística cuando corresponde', () => {
    const router = TestBed.inject(Router);
    Object.defineProperty(router, 'url', {
      configurable: true,
      value: '/estadistica/std',
    });

    const fixture = TestBed.createComponent(StdReportesIndexComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.base).toBe('/estadistica/std');
    const primerEnlace = fixture.nativeElement.querySelector(
      'a.recurso-card'
    ) as HTMLAnchorElement;
    expect(primerEnlace.getAttribute('href')).toBe(
      '/estadistica/std/aliemntacion'
    );
  });
});
