import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  MESES,
  RACIONES_CAMPOS,
  StdRacionServicio,
  StdRecursoMeta,
  buscarRecurso,
  crearRacionServicio,
  stdBasePath,
} from './std-reportes.interface';
import { StdReportesService } from './std-reportes.service';

interface ParConcepto {
  clave: string;
  valor: string;
}

@Component({
  selector: 'app-std-reportes-form',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './std-reportes-form.component.html',
  styleUrls: ['./std-reportes.shared.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
})
/** Formulario dinámico para crear o actualizar un registro de cualquier tabla STD. */
export class StdReportesFormComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(StdReportesService);

  readonly meses = MESES;
  readonly base = stdBasePath(this.router.url);

  meta: StdRecursoMeta | null = null;
  registroId: number | null = null;
  cargando = false;
  guardando = false;
  error: string | null = null;

  anio: number | null = null;
  mes: number | null = null;
  textos: Record<string, string | number | null> = {};
  pares: Record<string, ParConcepto[]> = {};
  avanzado: Record<string, boolean> = {};
  jsonTexto: Record<string, string> = {};

  readonly racionesCampos = RACIONES_CAMPOS;
  racionesServicios: StdRacionServicio[] = [crearRacionServicio()];

  ngOnInit(): void {
    const recurso = this.route.snapshot.paramMap.get('recurso') ?? '';
    const meta = buscarRecurso(recurso);
    if (!meta) {
      this.error = `Reporte STD desconocido: ${recurso}`;
      return;
    }
    this.meta = meta;

    for (const campo of meta.camposTexto) {
      this.textos[campo.campo] = campo.tipo === 'number' ? null : '';
    }
    for (const campo of meta.camposJson) {
      this.inicializarJson(campo.campo, null);
    }

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (Number.isFinite(id) && id > 0) {
      this.registroId = id;
      this.cargar(id);
    }
  }

  get titulo(): string {
    if (!this.meta) return 'Reporte STD';
    return this.registroId ? `Editar ${this.meta.nombre}` : `Nuevo ${this.meta.nombre}`;
  }

  get esAlimentacion(): boolean {
    return this.meta?.recurso === 'aliemntacion';
  }

  cargar(id: number): void {
    if (!this.meta) return;
    this.cargando = true;
    this.error = null;
    this.api.obtener(this.meta.recurso, id).subscribe({
      next: (registro) => {
        this.anio = (registro['anio'] as number | null) ?? null;
        this.mes = (registro['mes'] as number | null) ?? null;
        for (const campo of this.meta!.camposTexto) {
          const valor = registro[campo.campo];
          this.textos[campo.campo] =
            valor === null || valor === undefined
              ? campo.tipo === 'number'
                ? null
                : ''
              : (valor as string | number);
        }
        for (const campo of this.meta!.camposJson) {
          this.inicializarJson(campo.campo, registro[campo.campo]);
        }
        this.cargarRacionesDesdeRegistro(registro as Record<string, unknown>);
        this.cargando = false;
      },
      error: () => {
        this.error = 'No se pudo cargar el registro.';
        this.cargando = false;
      },
    });
  }

  agregarRacionServicio(): void {
    this.racionesServicios = [...this.racionesServicios, crearRacionServicio()];
  }

  quitarRacionServicio(indice: number): void {
    if (this.racionesServicios.length === 1) {
      this.racionesServicios = [crearRacionServicio()];
      return;
    }
    this.racionesServicios = this.racionesServicios.filter((_, i) => i !== indice);
  }

  totalRacion(servicio: StdRacionServicio): number {
    return this.racionesCampos.reduce((acc, campo) => acc + (Number(servicio[campo.key]) || 0), 0);
  }

  totalRacionesColumna(key: keyof Omit<StdRacionServicio, 'servicio' | 'total'>): number {
    return this.racionesServicios.reduce((acc, s) => acc + (Number(s[key]) || 0), 0);
  }

  totalRacionesGeneral(): number {
    return this.racionesServicios.reduce((acc, s) => acc + this.totalRacion(s), 0);
  }

  agregarPar(campo: string): void {
    (this.pares[campo] ??= []).push({ clave: '', valor: '' });
  }

  quitarPar(campo: string, indice: number): void {
    const lista = this.pares[campo] ?? [];
    lista.splice(indice, 1);
    if (lista.length === 0) lista.push({ clave: '', valor: '' });
  }

  alternarAvanzado(campo: string): void {
    this.error = null;
    if (this.avanzado[campo]) {
      const texto = (this.jsonTexto[campo] ?? '').trim();
      if (!texto) {
        this.pares[campo] = [{ clave: '', valor: '' }];
        this.avanzado[campo] = false;
        return;
      }
      try {
        const valor = JSON.parse(texto);
        if (valor !== null && !this.esPlano(valor)) {
          this.error = 'El JSON tiene objetos o listas anidadas; edítalo en el editor avanzado.';
          return;
        }
        this.pares[campo] =
          valor && typeof valor === 'object'
            ? Object.entries(valor as Record<string, unknown>).map(([clave, v]) => ({
                clave,
                valor: v === null ? '' : String(v),
              }))
            : [{ clave: '', valor: '' }];
        if (this.pares[campo].length === 0) {
          this.pares[campo] = [{ clave: '', valor: '' }];
        }
        this.avanzado[campo] = false;
      } catch {
        this.error = 'El JSON no es válido; corrige el texto antes de cambiar de modo.';
      }
    } else {
      const objeto = this.construirJsonSimple(campo) ?? {};
      this.jsonTexto[campo] = JSON.stringify(objeto, null, 2);
      this.avanzado[campo] = true;
    }
  }

  guardar(): void {
    const meta = this.meta;
    if (!meta || this.guardando) return;
    this.error = null;

    const payload: Record<string, unknown> = {};
    if (meta.tienePeriodo) {
      payload['anio'] = this.anio;
      payload['mes'] = this.mes;
    }

    for (const campo of meta.camposTexto) {
      const valor = this.textos[campo.campo];
      const vacio = valor === null || valor === undefined || valor === '';
      if (campo.tipo === 'number') {
        payload[campo.campo] = vacio ? null : Number(valor);
      } else {
        payload[campo.campo] = vacio ? null : String(valor);
      }
    }

    for (const campo of meta.camposJson) {
      const nombre = campo.campo;
      if (this.esAlimentacion && nombre === 'raciones') {
        payload[nombre] = this.construirRacionesPayload();
        continue;
      }
      if (this.avanzado[nombre]) {
        const texto = (this.jsonTexto[nombre] ?? '').trim();
        if (!texto) {
          payload[nombre] = null;
          continue;
        }
        try {
          payload[nombre] = JSON.parse(texto);
        } catch {
          this.error = `El JSON de "${campo.etiqueta}" no es válido.`;
          return;
        }
      } else {
        payload[nombre] = this.construirJsonSimple(nombre);
      }
    }

    this.guardando = true;
    const peticion = this.registroId
      ? this.api.actualizar(meta.recurso, this.registroId, payload)
      : this.api.crear(meta.recurso, payload);

    peticion.subscribe({
      next: () => {
        this.guardando = false;
        this.router.navigate([this.base, meta.recurso]);
      },
      error: (err) => {
        this.guardando = false;
        this.error = this.mensajeError(err);
      },
    });
  }

  private cargarRacionesDesdeRegistro(registro: Record<string, unknown>): void {
    if (!this.esAlimentacion) return;
    const raciones = registro['raciones'] as any;
    const servicios = Array.isArray(raciones?.servicios) ? raciones.servicios : null;
    if (!servicios || servicios.length === 0) {
      this.racionesServicios = [crearRacionServicio()];
      return;
    }
    this.racionesServicios = servicios.map((s: any) => ({
      servicio: String(s?.servicio ?? ''),
      desayunos: Number(s?.desayunos ?? 0) || 0,
      refaccion_matutina: Number(s?.refaccion_matutina ?? 0) || 0,
      almuerzos: Number(s?.almuerzos ?? 0) || 0,
      refaccion_vespertina: Number(s?.refaccion_vespertina ?? 0) || 0,
      cenas: Number(s?.cenas ?? 0) || 0,
      colacion_nocturna: Number(s?.colacion_nocturna ?? 0) || 0,
      dietas_especiales: Number(s?.dietas_especiales ?? 0) || 0,
    }));
  }

  private construirRacionesPayload(): { servicios: StdRacionServicio[] } | null {
    const servicios = this.racionesServicios
      .map((s) => ({
        servicio: (s.servicio ?? '').trim(),
        desayunos: Number(s.desayunos) || 0,
        refaccion_matutina: Number(s.refaccion_matutina) || 0,
        almuerzos: Number(s.almuerzos) || 0,
        refaccion_vespertina: Number(s.refaccion_vespertina) || 0,
        cenas: Number(s.cenas) || 0,
        colacion_nocturna: Number(s.colacion_nocturna) || 0,
        dietas_especiales: Number(s.dietas_especiales) || 0,
      }))
      .filter((s) => {
        const tieneServicio = s.servicio.length > 0;
        const tieneValores = this.racionesCampos.some((c) => (Number(s[c.key]) || 0) !== 0);
        return tieneServicio || tieneValores;
      })
      .map((s) => ({ ...s, total: this.totalRacion(s) }));

    return servicios.length ? { servicios } : null;
  }

  private inicializarJson(campo: string, valor: unknown): void {
    this.pares[campo] = [{ clave: '', valor: '' }];
    this.jsonTexto[campo] = '';

    if (valor === null || valor === undefined) {
      this.avanzado[campo] = false;
      return;
    }
    if (this.esPlano(valor)) {
      this.avanzado[campo] = false;
      const pares = Object.entries(valor as Record<string, unknown>).map(([clave, v]) => ({
        clave,
        valor: v === null ? '' : String(v),
      }));
      this.pares[campo] = pares.length ? pares : [{ clave: '', valor: '' }];
    } else {
      this.avanzado[campo] = true;
      this.jsonTexto[campo] = JSON.stringify(valor, null, 2);
    }
  }

  private esPlano(valor: unknown): boolean {
    if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
      return false;
    }
    return Object.values(valor as Record<string, unknown>).every(
      (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v)
    );
  }

  private construirJsonSimple(campo: string): Record<string, unknown> | null {
    const objeto: Record<string, unknown> = {};
    for (const par of this.pares[campo] ?? []) {
      const clave = par.clave.trim();
      if (!clave) continue;
      objeto[clave] = this.convertirValor(par.valor);
    }
    return Object.keys(objeto).length ? objeto : null;
  }

  private convertirValor(valor: string): string | number | boolean | null {
    const texto = valor.trim();
    if (!texto) return null;

    const numero = Number(texto);
    if (!Number.isNaN(numero)) return numero;
    if (texto.toLowerCase() === 'true') return true;
    if (texto.toLowerCase() === 'false') return false;
    return valor;
  }

  private mensajeError(err: unknown): string {
    const detalle = (err as { error?: { detail?: unknown } })?.error?.detail;
    if (typeof detalle === 'string') return detalle;
    if (Array.isArray(detalle)) {
      return detalle.map((d) => (d as { msg?: string })?.msg ?? 'Dato inválido').join('. ');
    }
    return 'No se pudo guardar el registro.';
  }
}
