import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';

import { CitasEspecialidadComponent } from './citasEspecialidad.component';
import { CitaService } from '../cita.service';

describe('CitasEspecialidadComponent', () => {
  let component: CitasEspecialidadComponent;
  let fixture: ComponentFixture<CitasEspecialidadComponent>;
  let api: jasmine.SpyObj<CitaService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<CitaService>('CitaService', ['getCitas']);
    (api as any).citas$ = new BehaviorSubject<any[]>([]);
    api.getCitas.and.returnValue(of({ total: 0, citas: [] } as any));

    await TestBed.configureTestingModule({
      imports: [CitasEspecialidadComponent],
      providers: [
        { provide: CitaService, useValue: api },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CitasEspecialidadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('envía al reporte de clínica la fecha y los filtros que ve el usuario', () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    component.filtros = { expediente: 'EXP-4', especialidad: 'PEDI', fecha_cita: '2026-12-18' };

    component.imprimirCitas();

    expect(navigate).toHaveBeenCalledWith(['/clinica/imprimirCitas'], {
      queryParams: { fecha_cita: '2026-12-18', especialidad: 'PEDI', expediente: 'EXP-4' },
    });
  });
});
