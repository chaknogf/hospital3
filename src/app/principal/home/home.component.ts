
import { Component, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { LoginComponent } from '../login/login.component';
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { svgHome } from '../svg-home/svg';
import { logoicon } from '../../shared/icons/svg-icon';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [LoginComponent],
})
/** Página pública que integra el formulario de acceso y la identidad visual. */
export class HomeComponent implements OnInit {
  private sanitizarSvg(svg: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(svg);
  }

  svgHome: SafeHtml = svgHome
  logoicon: SafeHtml = logoicon
  /** Acceso directo a CajaQR (qr_data) para escanear etiquetas de cajas. */
  qrDataUrl = environment.qrDataUrl
  constructor(
    private sanitizer: DomSanitizer
  ) {
    this.svgHome = this.sanitizarSvg(svgHome);
    this.logoicon = this.sanitizarSvg(logoicon);
  }

  ngOnInit() {
  }

  visible = signal(false);

  open() {
    this.visible.set(true);
  }

  close() {
    this.visible.set(false);
  }

}
