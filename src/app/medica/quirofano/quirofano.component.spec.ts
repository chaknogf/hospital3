import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { QuirofanoComponent } from './quirofano.component';
import { QuirofanoService } from './quirofano.service';
import { ConsultaService } from '../../registros/consultas/consultas.service';
import { PacienteService } from '../../registros/patient/paciente.service';

describe('QuirofanoComponent', () => {
  let component: QuirofanoComponent;
  let fixture: ComponentFixture<QuirofanoComponent>;

  const quirofanoServiceMock = {
    getIntervenciones: () => of({ total: 0, intervenciones: [] }),
    getEspecialidades: () => of([]),
    getFormatos: () => of([]),
    getEstadosCirugia: () => of([]),
    getRangosEspecialista: () => of([]),
    getProcedencias: () => of([]),
    getQuirofanosNumero: () => of([]),
    getProcedimientosQuirofano: () => of([]),
    eliminarIntervencion: () => of({}),
  };

  const consultaServiceMock = {
    getConsultas: (filtros: any) => of({ total: 0, consultas: [] }),
  };

  const pacienteServiceMock = {
    pacienteExpediente: (expediente: string) => of<any>({}),
    buscarPaciente: (filtros: any) => of<any>({ total: 0, pacientes: [] }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuirofanoComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: QuirofanoService, useValue: quirofanoServiceMock },
        { provide: ConsultaService, useValue: consultaServiceMock },
        { provide: PacienteService, useValue: pacienteServiceMock },
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(QuirofanoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize dates to yesterday and today in local time', () => {
    const hoy = new Date();
    const ayer = new Date(hoy);
    ayer.setDate(hoy.getDate() - 1);
    const toLocalIso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    expect(component.filtroInt.fecha_desde).toBe(toLocalIso(ayer));
    expect(component.filtroInt.fecha_hasta).toBe(toLocalIso(hoy));
  });

  it('should send every active filter to the hospitalization list', () => {
    const spy = spyOn(consultaServiceMock, 'getConsultas').and.returnValue(of({ total: 0, consultas: [] }));
    component.filtroInt = {
      expediente: 'EXP-1', documento: '1234', nombre: 'Juan Perez',
      especialidad: '', especialidad_id: null,
      fecha_desde: '2026-12-01', fecha_hasta: '2026-12-15',
    };
    component.especialidadesFiltro = [{ id: 7, nombre: 'Cirugía' } as any];
    component.especialidadFiltroSeleccionada = 7;

    component.cargarHospitalizacion();

    expect(spy.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      expediente: 'EXP-1', documento: '1234', q: 'Juan Perez',
      fecha_desde: '2026-12-01', fecha_hasta: '2026-12-15',
      especialidad: 'Cirugía',
    }));
  });

  it('should filter by specialidad by buttons', () => {
    spyOn(component, 'cargarIntervenciones');
    spyOn(component, 'cargarHospitalizacion');
    component.filtrarPorEspecialidad(1);
    expect(component.especialidadFiltroSeleccionada).toBe(1);
    expect(component.intPagina).toBe(1);
    expect(component.consultasPagina).toBe(1);
  });

  it('should auto filter on change', () => {
    spyOn(component, 'cargarIntervenciones');
    spyOn(component, 'cargarHospitalizacion');
    component.onFiltroIntervencionChange();
    expect(component.intPagina).toBe(1);
    expect(component.consultasPagina).toBe(1);
  });

  it('should clear filters', () => {
    component.filtroInt.expediente = '123';
    component.limpiarFiltros();
    expect(component.filtroInt.expediente).toBe('');
    expect(component.especialidadFiltroSeleccionada).toBeNull();
  });

  it('should open a new intervention for an exact expediente', () => {
    const router = TestBed.inject(Router);
    spyOnProperty(router, 'url', 'get').and.returnValue('/clinica/quirofano');
    const navigate = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    component.filtroExpediente = 'EXP-2026-000123';

    component.buscarExpedienteParaIntervencion();

    expect(navigate).toHaveBeenCalledWith(['/clinica/quirofano/nueva'], {
      queryParams: { expediente: 'EXP-2026-000123' },
    });
  });

  it('should fall back to searching by name when the expediente is not exact', () => {
    const router = TestBed.inject(Router);
    spyOnProperty(router, 'url', 'get').and.returnValue('/clinica/quirofano');
    const navigate = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    spyOn(pacienteServiceMock, 'pacienteExpediente').and.returnValue(throwError(() => new Error('404')));
    const search = spyOn(pacienteServiceMock, 'buscarPaciente').and.returnValue(of({
      total: 1,
      pacientes: [{ id: 1, expediente: 'EXP-9', nombre_completo: 'Juan Perez' } as any],
    }));
    component.filtroExpediente = 'Juan';

    component.buscarExpedienteParaIntervencion();

    expect(search).toHaveBeenCalledWith({ q: 'Juan', limit: 10 });
    expect(navigate).toHaveBeenCalledWith(['/clinica/quirofano/nueva'], {
      queryParams: { expediente: 'EXP-9' },
    });
  });

  it('should offer a picker when several patients match', () => {
    spyOn(pacienteServiceMock, 'pacienteExpediente').and.returnValue(throwError(() => new Error('404')));
    spyOn(pacienteServiceMock, 'buscarPaciente').and.returnValue(of({
      total: 2,
      pacientes: [
        { id: 1, expediente: 'EXP-1', nombre_completo: 'Juan Perez' } as any,
        { id: 2, expediente: 'EXP-2', nombre_completo: 'Maria Perez' } as any,
      ],
    }));
    component.filtroExpediente = 'Perez';

    component.buscarExpedienteParaIntervencion();

    expect(component.resultadosExpediente.length).toBe(2);
    expect(component.buscandoExpediente).toBeFalse();
  });
});