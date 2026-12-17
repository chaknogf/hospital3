import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';

import { CitadosComponent } from './citados.component';
import { CitaService } from '../cita.service';

describe('CitadosComponent', () => {
  let component: CitadosComponent;
  let fixture: ComponentFixture<CitadosComponent>;
  let api: jasmine.SpyObj<CitaService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<CitaService>('CitaService', ['getCitas']);
    (api as any).citas$ = new BehaviorSubject<any[]>([]);
    api.getCitas.and.returnValue(of({ total: 0, citas: [] } as any));

    await TestBed.configureTestingModule({
      imports: [CitadosComponent],
      providers: [
        { provide: CitaService, useValue: api },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CitadosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('envía al reporte la fecha y los filtros que ve el usuario', () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    component.filtros = { expediente: 'EXP-9', especialidad: 'MEDI', fecha_cita: '2026-12-17' };

    component.imprimirCitas();

    expect(navigate).toHaveBeenCalledWith(['/registros/imprimirCitas'], {
      queryParams: { fecha_cita: '2026-12-17', especialidad: 'MEDI', expediente: 'EXP-9' },
    });
  });

  it('calcula hoy en fecha local, no en UTC', () => {
    jasmine.clock().install();
    try {
      // 20:00 local del 16/12 ya es 17/12 en UTC.
      jasmine.clock().mockDate(new Date(2026, 11, 16, 20));
      expect((component as any).hoy()).toBe('2026-12-16');
    } finally {
      jasmine.clock().uninstall();
    }
  });
});
