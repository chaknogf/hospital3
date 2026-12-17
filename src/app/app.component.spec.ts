import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { SwUpdate } from '@angular/service-worker';
import { CacheMaintenanceService } from './service/cache-maintenance.service';

import { AppComponent } from './app.component';

describe('AppComponent', () => {
  let component: AppComponent;
  let fixture: ComponentFixture<AppComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ AppComponent ],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: SwUpdate, useValue: { isEnabled: false } },
        {
          provide: CacheMaintenanceService,
          useValue: {
            running: () => false,
            mensaje: () => '',
            limpiarYActualizar: jasmine.createSpy().and.resolveTo('done'),
            descartarMensaje: jasmine.createSpy()
          }
        },
      ]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
