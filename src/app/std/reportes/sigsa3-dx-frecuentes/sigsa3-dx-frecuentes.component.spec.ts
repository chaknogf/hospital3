import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { Sigsa3Service } from '../../sigsa3/sigsa3.service';
import { Sigsa3DxFrecuentesComponent } from './sigsa3-dx-frecuentes.component';

describe('Sigsa3DxFrecuentesComponent', () => {
  let component: Sigsa3DxFrecuentesComponent;
  let fixture: ComponentFixture<Sigsa3DxFrecuentesComponent>;
  let api: jasmine.SpyObj<Sigsa3Service>;

  const respuesta = {
    titulo: 'Diagnósticos Más Frecuentes por Especialidad',
    desde: '2026-12-01',
    hasta: '2026-12-27',
    top: 10,
    datos: [
      { especialidad: 'Medicina Interna', tipo_consulta: 'Todos los tipos', dx: 'I10 Hipertensión esencial', total_m: 2, total_f: 3, total: 5 },
    ],
    totales_por_grupo: [],
    total_general: 5,
    generado_en: '2026-12-27T12:00:00',
  };

  beforeEach(async () => {
    api = jasmine.createSpyObj<Sigsa3Service>('Sigsa3Service', ['sigsa3DxFrecuentes']);
    api.sigsa3DxFrecuentes.and.returnValue(of(respuesta));

    await TestBed.configureTestingModule({
      imports: [Sigsa3DxFrecuentesComponent],
      providers: [
        provideRouter([]),
        { provide: Sigsa3Service, useValue: api },
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Sigsa3DxFrecuentesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create y mostrar los filtros de diagnóstico', () => {
    expect(component).toBeTruthy();
    const etiquetas = Array.from(fixture.nativeElement.querySelectorAll('label')).map((l: any) => l.textContent.trim());
    expect(etiquetas.some(t => t.includes('Nombre diagnóstico'))).toBeTrue();
    expect(etiquetas.some(t => t.includes('Código CIE-10'))).toBeTrue();
  });

  it('envía nombre_dx y codigo_cie_10 recortados junto al resto de filtros', () => {
    api.sigsa3DxFrecuentes.calls.reset();
    component.desde = '2026-12-01';
    component.hasta = '2026-12-27';
    component.top = 15;
    component.tipoConsultaFilter = 1;
    component.especialidadFilter = 'Medicina Interna';
    component.nombreDxFilter = '  hipertensión  ';
    component.codigoCie10Filter = ' i10 ';

    component.cargar();

    expect(api.sigsa3DxFrecuentes).toHaveBeenCalledWith(
      '2026-12-01',
      '2026-12-27',
      15,
      1,
      'Medicina Interna',
      'hipertensión',
      'i10'
    );
  });

  it('limpiarFiltrosDx borra solo los filtros de diagnóstico y recarga', () => {
    api.sigsa3DxFrecuentes.calls.reset();
    component.tipoConsultaFilter = 2;
    component.especialidadFilter = 'Pediatría';
    component.nombreDxFilter = 'hipertensión';
    component.codigoCie10Filter = 'I10';

    component.limpiarFiltrosDx();

    expect(component.nombreDxFilter).toBe('');
    expect(component.codigoCie10Filter).toBe('');
    expect(component.tipoConsultaFilter).toBe(2);
    expect(component.especialidadFilter).toBe('Pediatría');
    expect(api.sigsa3DxFrecuentes.calls.mostRecent().args[5]).toBeUndefined();
    expect(api.sigsa3DxFrecuentes.calls.mostRecent().args[6]).toBeUndefined();
  });

  it('Enter en el campo de texto dispara la recarga con el filtro escrito', () => {
    api.sigsa3DxFrecuentes.calls.reset();
    const inputs: NodeListOf<HTMLInputElement> = fixture.nativeElement.querySelectorAll('.filtros-bar input[type="text"]');
    expect(inputs.length).toBe(2);

    inputs[1].value = 'I10';
    inputs[1].dispatchEvent(new Event('input'));
    inputs[1].dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }));
    fixture.detectChanges();

    expect(api.sigsa3DxFrecuentes.calls.mostRecent().args[6]).toBe('I10');
  });
});
