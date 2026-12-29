import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { ApiService } from '@services/api.service';
import { ReingresosComponent } from './reingresos.component';

describe('ReingresosComponent', () => {
  let component: ReingresosComponent;
  let fixture: ComponentFixture<ReingresosComponent>;
  let api: jasmine.SpyObj<ApiService>;

  const respuesta = {
    titulo: 'Reingresos Hospitalarios',
    desde: '2026-12-01',
    hasta: '2026-12-29',
    datos: [{ nombre: { nombres: 'Paciente', apellidos: 'Prueba' }, fecha_consulta: '2026-12-15', especialidad: 'GINE', clasificacion: 'menores a 8 dias', dias_entre_consultas: 3 }],
    resumen: { 'menores a 8 dias': 4, 'por complicaciones': 1 },
    por_especialidad: [
      {
        especialidad: 'GINE',
        menores_a_8_dias: 3,
        por_complicaciones: 1,
        total: 4,
        por_sexo: {
          '-': { menores_a_8_dias: 1, por_complicaciones: 0, total: 1 },
          F: { menores_a_8_dias: 1, por_complicaciones: 1, total: 2 },
          M: { menores_a_8_dias: 1, por_complicaciones: 0, total: 1 },
        },
      },
      {
        especialidad: 'MEDI',
        menores_a_8_dias: 1,
        por_complicaciones: 0,
        total: 1,
        por_sexo: {
          M: { menores_a_8_dias: 1, por_complicaciones: 0, total: 1 },
        },
      },
    ],
    total_general: 5,
    generado_en: '2026-12-29T12:00:00',
  };

  function configurar(res: any) {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['getReingresos']);
    api.getReingresos.and.returnValue(of(res));

    TestBed.configureTestingModule({
      imports: [ReingresosComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
      ]
    });

    fixture = TestBed.createComponent(ReingresosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('muestra la tabla Por Especialidad desglosada por sexo', () => {
    configurar(respuesta);
    expect(component).toBeTruthy();
    expect(component.sexos).toEqual(['M', 'F', '-']);

    const tabla: HTMLTableElement = fixture.nativeElement.querySelector('.table-compact');
    const encabezados = Array.from(tabla.querySelectorAll('thead th')).map(th => th.textContent?.trim());
    expect(encabezados).toContain('♂ M');
    expect(encabezados).toContain('♀ F');
    expect(encabezados).toContain('<8 días');
    expect(encabezados).toContain('Complicaciones');
    expect(encabezados).toContain('Total');

    const filas = Array.from(tabla.querySelectorAll('tbody tr')).map(tr =>
      Array.from(tr.querySelectorAll('td')).map(td => td.textContent?.trim())
    );
    // Especialidad | M,F,- de <8d | Sub | M,F,- de complicaciones | Sub | M,F,- de total | Total
    expect(filas[0]).toEqual(['GINE', '1', '1', '1', '3', '0', '1', '0', '1', '1', '2', '1', '4']);
    expect(filas[1]).toEqual(['MEDI', '1', '0', '0', '1', '0', '0', '0', '0', '1', '0', '0', '1']);

    const total = Array.from(tabla.querySelectorAll('tfoot tr td')).map(td => td.textContent?.trim());
    expect(total).toEqual(['Total', '2', '1', '1', '4', '0', '1', '0', '1', '2', '2', '1', '5']);
  });

  it('oculta la columna sin sexo cuando todos los reingresos tienen sexo', () => {
    configurar({
      ...respuesta,
      por_especialidad: [respuesta.por_especialidad[1]],
    });
    expect(component.sexos).toEqual(['M', 'F']);

    const cabecera = fixture.nativeElement.querySelector('.table-compact thead tr:nth-child(3)').textContent;
    expect(cabecera).not.toContain('—');
  });

  it('sigue funcionando si el backend no envía por_sexo', () => {
    configurar({
      ...respuesta,
      por_especialidad: respuesta.por_especialidad.map(({ por_sexo, ...rest }) => rest),
    });
    expect(component.sexos).toEqual(['M', 'F']);
    expect(component.conteoSexo(component.porEspecialidad[0], 'F').total).toBe(0);
    expect(component.sum('total')).toBe(5);
  });
});
