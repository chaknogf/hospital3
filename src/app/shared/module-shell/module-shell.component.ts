import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SafeHtml } from '@angular/platform-browser';
import { IconService } from '../../service/icon.service';
import { AuthService } from '../../service/auth.service';
import { menuColor } from '../module-menu';
import { ModuleNavConfig, ModuleNavItem } from '../module-nav';

/** Secciones visibles para el rol `sop` dentro del módulo de clínica. */
const SOP_NAV_RUTAS = new Set(['pacientes-activos', 'quirofano', 'quirofano-resumen']);

const EMPTY_NAV: ModuleNavConfig = {
  title: 'Módulo',
  subtitle: '',
  accent: '#5f72ed',
  items: [],
};

/** Layout compartido de módulos: barra lateral fija y rutas hijas. */
@Component({
  selector: 'app-module-shell',
  templateUrl: './module-shell.component.html',
  styleUrls: ['./module-shell.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterModule],
})
export class ModuleShellComponent {
  private route = inject(ActivatedRoute);
  private iconS = inject(IconService);
  private auth = inject(AuthService);

  readonly config: ModuleNavConfig = this.route.snapshot.data['module'] ?? EMPTY_NAV;
  readonly menuColor = menuColor;
  readonly sidebarAbierta = signal(false);
  readonly icons: Record<string, SafeHtml> = {};

  /** El rol `sop` solo ve las secciones que tiene permitidas. */
  get esSop(): boolean {
    const rol = (this.auth.role() || localStorage.getItem('role') || '').toLowerCase();
    return rol === 'sop';
  }

  get items(): ModuleNavItem[] {
    if (!this.esSop) return this.config.items;
    return this.config.items.filter((item) => SOP_NAV_RUTAS.has(item.ruta));
  }

  constructor() {
    this.icons['menu'] = this.iconS.getIcon('menuIcon');
    this.icons['regresar'] = this.iconS.getIcon('backIcon');

    for (const item of this.config.items) {
      this.icons[item.icon] = this.iconS.getIcon(item.icon);
    }
  }

  alternarSidebar(): void {
    this.sidebarAbierta.update((abierta) => !abierta);
  }

  cerrarSidebar(): void {
    this.sidebarAbierta.set(false);
  }
}
