import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';

import { ImprimirCitasComponent } from './imprimirCitas.component';
import { CitaService } from '../cita.service';

describe('ImprimirCitasComponent', () => {
  let component: ImprimirCitasComponent;
  let fixture: ComponentFixture<ImprimirCitasComponent>;
  let api: jasmine.SpyObj<CitaService>;
  let queryParams$: BehaviorSubject<any>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<CitaService>('CitaService', ['getCitas']);
    api.getCitas.and.returnValue(of({ total: 0, citas: [] } as any));
    queryParams$ = new BehaviorSubject<any>({});

    await TestBed.configureTestingModule({
      imports: [ImprimirCitasComponent],
      providers: [
        provideRouter([]),
        { provide: CitaService, useValue: api },
        { provide: ActivatedRoute, useValue: { queryParams: queryParams$ } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ImprimirCitasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('usa la fecha, especialidad y expediente recibidos en la URL', () => {
    queryParams$.next({
      fecha_cita: '2026-12-17',
      especialidad: 'MEDI',
      expediente: 'EXP-9',
    });
    fixture.detectChanges();

    expect(component.filtros).toEqual(jasmine.objectContaining({
      fecha_cita: '2026-12-17',
      especialidad: 'MEDI',
      expediente: 'EXP-9',
    }));
    expect(api.getCitas).toHaveBeenCalledWith(jasmine.objectContaining({
      fecha_cita: '2026-12-17',
      especialidad: 'MEDI',
      expediente: 'EXP-9',
    }));
  });

  it('calcula hoy en fecha local, no en UTC', () => {
    jasmine.clock().install();
    try {
      jasmine.clock().mockDate(new Date(2026, 11, 16, 20));
      expect((component as any).hoy()).toBe('2026-12-16');
    } finally {
      jasmine.clock().uninstall();
    }
  });
});
