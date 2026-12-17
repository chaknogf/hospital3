import { logoicon2, logoicon } from './../../shared/icons/svg-icon';
import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, Signal, signal, inject, ElementRef, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { ThemeService, ThemeName } from '../../service/theme.service';
import { CacheMaintenanceService } from '../../service/cache-maintenance.service';


@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true
})
/** Barra global con navegación, sesión y selección del tema visual. */
export class NavbarComponent {
  @Input() usuario: string = 'usuario';
  @Input() rol: string = 'rol';
  @Output() cerrarSesion = new EventEmitter<void>();
  private sanitizarSvg(svg: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(svg);
  }

  logoicon: SafeHtml = logoicon
  logoicon2: SafeHtml = logoicon2

  readonly currentTheme: Signal<ThemeName>;

  readonly menuMovilAbierto = signal(false);
  private readonly host = inject(ElementRef<HTMLElement>);

  private readonly THEME_LABELS: Record<string, string> = {
    current: 'Predeterminado',
    hospital: 'Hospital',
    neumorfismo: 'Neumorfismo',
    'cyber-brutalism': 'Cyber',
  };
  constructor(
    private router: Router,
    private sanitizer: DomSanitizer,
    private themeService: ThemeService,
    readonly maintenance: CacheMaintenanceService
  ) {
    this.logoicon = this.sanitizarSvg(logoicon);
    this.logoicon2 = this.sanitizarSvg(logoicon2);
    this.currentTheme = this.themeService.theme;
  }

  toggleTheme() {
    this.themeService.toggleTheme();
  }

  async limpiarCache(): Promise<void> {
    if (this.maintenance.running()) return;

    const confirmado = window.confirm(
      'Se limpiará la caché temporal de la aplicación y se buscarán actualizaciones. ' +
      'Los pacientes y consultas guardados para uso offline, la sesión y los cambios pendientes no se eliminarán. ' +
      'Si hay una actualización, la página se recargará.'
    );
    if (!confirmado) return;

    this.cerrarMenuMovil();
    await this.maintenance.limpiarYActualizar();
  }

  themeLabel(): string {
    return this.THEME_LABELS[this.currentTheme()] ?? this.currentTheme();
  }

  logout() {
    this.cerrarMenuMovil();
    this.cerrarSesion.emit();
  }

  toggleMenuMovil() {
    this.menuMovilAbierto.update((abierto) => !abierto);
  }

  cerrarMenuMovil() {
    this.menuMovilAbierto.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (this.menuMovilAbierto() && !this.host.nativeElement.contains(event.target as Node)) {
      this.cerrarMenuMovil();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.cerrarMenuMovil();
  }

  menu() {
    this.router.navigate(['/dash']);
  }



}
