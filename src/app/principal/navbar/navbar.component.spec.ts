import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CacheMaintenanceService } from '../../service/cache-maintenance.service';

import { NavbarComponent } from './navbar.component';

describe('NavbarComponent', () => {
  let component: NavbarComponent;
  let fixture: ComponentFixture<NavbarComponent>;
  let maintenanceService: {
    running: () => boolean;
    mensaje: () => string;
    limpiarYActualizar: jasmine.Spy;
    descartarMensaje: jasmine.Spy;
  };

  beforeEach(async () => {
    maintenanceService = {
      running: () => false,
      mensaje: () => '',
      limpiarYActualizar: jasmine.createSpy().and.resolveTo('done'),
      descartarMensaje: jasmine.createSpy()
    };

    await TestBed.configureTestingModule({
      imports: [ NavbarComponent ],
      providers: [
        provideRouter([]),
        { provide: CacheMaintenanceService, useValue: maintenanceService }
      ]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(NavbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('places an accessible cache refresh button beside the theme control', () => {
    const themeButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.d-none.d-md-flex .btn-outline'
    );
    const maintenanceButton = themeButton.nextElementSibling as HTMLButtonElement;

    expect(maintenanceButton.classList).toContain('cache-maintenance-button');
    expect(maintenanceButton.getAttribute('aria-label')).toBe(
      'Limpiar caché y buscar actualizaciones'
    );
    expect(maintenanceButton.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('confirms before starting cache maintenance', async () => {
    spyOn(window, 'confirm').and.returnValue(true);

    await component.limpiarCache();

    expect(window.confirm).toHaveBeenCalled();
    expect(maintenanceService.limpiarYActualizar).toHaveBeenCalled();
  });
});
