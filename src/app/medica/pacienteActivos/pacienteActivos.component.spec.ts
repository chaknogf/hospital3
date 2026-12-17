import { TestBed, ComponentFixture, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';

import { PacienteActivosComponent } from './pacienteActivos.component';
import { ConsultaService } from '../../registros/consultas/consultas.service';
import { CicloService } from '../ciclo.service';

describe('PacienteActivosComponent', () => {
  let fixture: ComponentFixture<PacienteActivosComponent>;
  let component: PacienteActivosComponent;
  let consultaService: jasmine.SpyObj<ConsultaService>;
  let cicloService: jasmine.SpyObj<CicloService>;

  const consulta = (id: number, estado: string, especialidad: string) => ({
    id,
    especialidad,
    paciente_id: id + 1000,
    paciente: { id: id + 1000, nombre: { primer_nombre: 'Ana', primer_apellido: 'Lopez' } },
    ciclo: [{ estado }],
  });

  beforeEach(async () => {
    consultaService = jasmine.createSpyObj<ConsultaService>('ConsultaService', ['getConsultas']);
    cicloService = jasmine.createSpyObj<CicloService>('CicloService', ['getHistoriaClinica']);
    cicloService.getHistoriaClinica.and.returnValue(of({
      paciente_id: 1001,
      paciente_nombre: 'Ana Lopez',
      paciente_expediente: 'EXP-1',
      total_consultas: 1,
      total_ciclos: 1,
      consultas: [{
        consulta: { id: 77, fecha_consulta: '2026-12-10', hora_consulta: '08:30', especialidad: 'MEDI', ultimo_estado: 'evolucion' },
        ciclos: [{ id: 5, numero: 1, registro: '2026-12-10 08:40:00', resumen: 'Dolor abdominal', usuario: 'medico' }],
        total_ciclos: 1,
      }],
    } as any));
    consultaService.getConsultas.and.returnValue(of({
      total: 4,
      consultas: [
        consulta(1, 'consulta', 'MEDI'),
        consulta(2, 'egreso', 'MEDI'),
        consulta(3, 'archivo', 'PEDI'),
        consulta(4, 'evolucion', 'PEDI'),
      ] as any,
    } as any));

    await TestBed.configureTestingModule({
      imports: [PacienteActivosComponent],
      providers: [
        { provide: ConsultaService, useValue: consultaService },
        { provide: CicloService, useValue: cicloService },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PacienteActivosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('solo lista pacientes cuyo último estado no es egreso ni archivo', () => {
    expect(component.visibles.map((c) => c.id)).toEqual([1, 4]);
  });

  it('filtra por especialidad recargando con el filtro', () => {
    consultaService.getConsultas.calls.reset();
    consultaService.getConsultas.and.returnValue(of({ total: 0, consultas: [] } as any));

    component.seleccionarEspecialidad('PEDI');

    expect(consultaService.getConsultas).toHaveBeenCalledWith(jasmine.objectContaining({ especialidad: 'PEDI', activo: true }));
    expect(component.especialidadSeleccionada).toBe('PEDI');
  });

  it('navega a la nota médica y a la historia por consulta', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    const c = component.visibles[0];

    component.nota(c);
    component.historia(c);

    expect(router.navigate).toHaveBeenCalledWith(['/enfermeria/notas-medicas', c.id]);
    expect(router.navigate).toHaveBeenCalledWith(['/enfermeria/historia-clinica', c.paciente_id], { queryParams: { by: 'paciente' } });
  });

  it('pagina la lista: muestra pageSize y avanza con siguiente()', () => {
    const muchas = Array.from({ length: 15 }, (_, i) => consulta(i + 1, 'consulta', 'MEDI'));
    consultaService.getConsultas.and.returnValue(of({ total: 15, consultas: muchas } as any));
    component.cargar();

    expect(component.visibles.length).toBe(15);
    expect(component.totalPaginas).toBe(2);
    expect(component.paginados.length).toBe(12);

    component.siguiente();
    expect(component.paginaActual()).toBe(2);
    expect(component.paginados.length).toBe(3);

    component.anterior();
    expect(component.paginaActual()).toBe(1);
  });

  it('abre el formulario de quirófano con el expediente de la consulta', () => {
    const router = TestBed.inject(Router);
    spyOnProperty(router, 'url', 'get').and.returnValue('/clinica/pacientes-activos');
    const navigate = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    const c = component.visibles[0];
    (c as any).expediente = 'EXP-77';

    component.intervenir(c);

    expect(navigate).toHaveBeenCalledWith(['/clinica/quirofano/nueva'], {
      queryParams: { expediente: 'EXP-77' },
    });
  });

  it('muestra el resumen del paciente, sus consultas y la nota clínica en el modal', () => {
    const c = component.visibles[0];

    component.verDetalle(c);
    fixture.detectChanges();

    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector('dialog.pa-dialog');
    expect(dialog.open).toBeTrue();
    expect(cicloService.getHistoriaClinica).toHaveBeenCalledWith(c.paciente_id ?? c.paciente?.id);
    expect(component.detalle()?.nombre).toBe('Ana Lopez');
    expect(component.detalle()?.consultas.length).toBe(1);
    expect(component.detalle()?.consultas[0].nota).toBe('Dolor abdominal');
    expect(fixture.nativeElement.textContent).toContain('Dolor abdominal');
  });

  it('muestra detalles quirúrgicos solo para consultas con estado quirofano', () => {
    cicloService.getHistoriaClinica.and.returnValue(of({
      paciente_id: 1001,
      paciente_nombre: 'Ana Lopez',
      paciente_expediente: 'EXP-1',
      total_consultas: 2,
      total_ciclos: 2,
      consultas: [
        {
          consulta: {
            id: 77,
            fecha_consulta: '2026-12-10',
            hora_consulta: '08:30',
            especialidad: 'CIRU',
            ultimo_estado: 'quirofano',
          },
          ciclos: [{
            id: 5,
            numero: 1,
            registro: '2026-12-10 08:40:00',
            usuario: 'medico',
            quirofano: {
              fecha: '2026-12-10',
              procedimiento_principal_catalogo_nombre: 'Colecistectomía laparoscópica',
              area_cuerpo_intervenida_nombre: 'Abdomen',
              estado_cirugia_nombre: 'Realizada',
              quirofano_numero_nombre: 'Quirófano 1',
              personal_atencion_nombre: 'Dra. López',
              especialidad_nombre: 'Cirugía general',
              hora_inicio_anestesia: '08:00',
              hora_inicio_intervencion: '08:30',
              hora_finaliza_intervencion: '10:00',
              hora_finaliza_limpieza_prepara_quirofano: '10:30',
              datos_extra: { equipo: { instrumentista: 'María Pérez' } },
            },
          }],
          total_ciclos: 1,
        },
        {
          consulta: {
            id: 76,
            fecha_consulta: '2026-12-09',
            hora_consulta: '09:00',
            especialidad: 'MEDI',
            ultimo_estado: 'evolucion',
          },
          ciclos: [{
            id: 4,
            numero: 1,
            registro: '2026-12-09 09:10:00',
            usuario: 'medico',
            quirofano: { procedimiento_principal: 'No mostrar en evolución' },
          }],
          total_ciclos: 1,
        },
      ],
    } as any));

    component.verDetalle(component.visibles[0]);
    fixture.detectChanges();

    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector('dialog.pa-dialog');
    const detallesQuirofano = dialog.querySelectorAll('.pa-detalle__quirofano');

    expect(detallesQuirofano.length).toBe(1);
    expect(detallesQuirofano[0].textContent).toContain('Colecistectomía laparoscópica');
    expect(detallesQuirofano[0].textContent).toContain('Quirófano 1');
    expect(detallesQuirofano[0].textContent).toContain('María Pérez');
    expect(dialog.textContent).not.toContain('No mostrar en evolución');
  });

  it('cierra el modal de detalle', () => {
    component.verDetalle(component.visibles[0]);
    fixture.detectChanges();
    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector('dialog.pa-dialog');
    expect(dialog.open).toBeTrue();

    component.cerrarDetalle();

    expect(dialog.open).toBeFalse();
  });

  it('muestra Intervenir también para el rol sop', () => {
    localStorage.setItem('role', 'sop');
    fixture.detectChanges();

    const botones = Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('.pa-card__actions button')
    );
    expect(botones.some((b) => b.textContent?.includes('Intervenir'))).toBeTrue();
    expect(botones.some((b) => b.textContent?.includes('Nota'))).toBeFalse();

    localStorage.removeItem('role');
  });

  it('al buscar por expediente muestra también consultas inactivas', fakeAsync(() => {
    const inactiva = consulta(9, 'egreso', 'MEDI');
    (inactiva as any).expediente = 'EXP-9';
    consultaService.getConsultas.and.callFake((filtros: any) => of({
      total: 1,
      consultas: filtros.activo ? [consulta(1, 'consulta', 'MEDI')] : [inactiva],
    } as any));

    component.busqueda = 'EXP-9';
    component.alBuscar();
    tick(300);
    fixture.detectChanges();

    expect(consultaService.getConsultas).toHaveBeenCalledWith(jasmine.objectContaining({
      activo: false, q: 'EXP-9',
    }));
    expect(component.visibles.map((c) => c.id)).toContain(9);
  }));

  it('permite intervenir inactivos hasta el 07/01/2027; después solo se consultan', () => {
    const inactiva = consulta(2, 'egreso', 'MEDI') as any;
    inactiva.expediente = 'EXP-2';
    const activa = component.visibles[0] as any;
    activa.expediente = 'EXP-1';

    jasmine.clock().install();
    try {
      jasmine.clock().mockDate(new Date(2027, 0, 7, 12));
      expect(component.puedeIntervenir(inactiva)).toBeTrue();

      jasmine.clock().mockDate(new Date(2027, 0, 8, 12));
      expect(component.puedeIntervenir(inactiva)).toBeFalse();
      expect(component.puedeIntervenir(activa)).toBeTrue();

      component.consultas = [inactiva];
      fixture.detectChanges();
      const botones = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('.pa-card__actions button')
      );
      expect(botones.find((b) => b.textContent?.includes('Intervenir'))?.disabled).toBeTrue();
      expect(botones.find((b) => b.textContent?.includes('Detalle'))?.disabled).toBeFalse();
    } finally {
      jasmine.clock().uninstall();
    }
  });
});
