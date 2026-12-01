import { Component, OnInit, OnDestroy, HostListener, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { SafeHtml, DomSanitizer } from '@angular/platform-browser';
import { catchError, tap, map, takeUntil } from 'rxjs/operators';
import { of, Observable, Subject } from 'rxjs';
import { ConsultaService } from '../../consultas/consultas.service';
import { ApiService } from '../../../service/api.service';
import { ConsultaUtilService } from '../../../service/consulta-util.service';
import { Dict, ciclos, tipoConsulta, especialidades, servicios } from '../../../enum/diccionarios';
import { Paciente } from '../../../interface/interfaces';
import {
  ConsultaOut, ConsultaUpdate, RegistroConsultaCreate,
  CicloClinico, EstadoCiclo, Indicador, Egreso, Dx
} from '../../../interface/consultas';
import { EdadPipe } from '../../../pipes/edad.pipe';
import { DatosExtraPipe } from '../../../pipes/datos-extra.pipe';
import { CuiPipe } from '../../../pipes/cui.pipe';
import { addIcon, removeIcon, saveIcon, cancelIcon, findIcon, manIcon, womanIcon } from '../../../shared/icons/svg-icon';
import { PacienteService } from '../../patient/paciente.service';
import { PacienteUtilService } from '../../../service/paciente-util.service';

/** Captura o modifica los datos base de una consulta durante la admisión. */
@Component({
  selector: 'app-formConsulta',
  templateUrl: './formConsulta.component.html',
  styleUrls: ['./formConsulta.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, EdadPipe, DatosExtraPipe, CuiPipe]
})
export class FormConsultaComponent implements OnInit, OnDestroy {

  form: FormGroup = new FormGroup({});
  paciente: Paciente = {} as Paciente;
  consultaActual?: ConsultaOut;
  private consultaId?: number;
  historialCiclos: CicloClinico[] = [];
  enEdicion = false;
  usuarioActual = '';
  esAdmin = false;
  guardando = false;
  mensaje = signal<{ texto: string; tipo: 'success' | 'info' | 'error' } | null>(null);

  get pacienteMayorDe16(): boolean {
    return this.pacienteUtil.esMayorDe16(this.paciente?.fecha_nacimiento);
  }
  private destroy$ = new Subject<void>();

  tipoConsulta: Dict[] = tipoConsulta;
  ciclos: Dict[] = ciclos;
  especialidades: Dict[] = especialidades;
  servicios: Dict[] = servicios;

  condicionesEgreso = [
    { value: 'recuperado', label: 'Recuperado' },
    { value: 'mismo_estado', label: 'Mismo estado' },
    { value: 'referido', label: 'Referido' },
    { value: 'fallecido', label: 'Fallecido' },
    { value: 'contraindicado', label: 'Contraindicado' },
    { value: 'fugado', label: 'Fugado' },
  ];

  addIcon!: SafeHtml; removeIcon!: SafeHtml; saveIcon!: SafeHtml;
  cancelIcon!: SafeHtml; findIcon!: SafeHtml; womanIcon!: SafeHtml; manIcon!: SafeHtml;

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private api: ConsultaService,
    private apis: ApiService,
    private apip: PacienteService,
    private consultaUtil: ConsultaUtilService,
    private pacienteUtil: PacienteUtilService,
    private sanitizer: DomSanitizer
  ) {
    this.inicializarFormulario();
    this.inicializarSVG();
  }

  ngOnInit(): void {
    const usuario = this.apis.getUsuarioActual();
    this.usuarioActual = usuario.username;
    this.esAdmin = usuario.role === 'admin';
    // Deshabilitar orden si no es admin
    if (!this.esAdmin) {
      this.form.get('orden')?.disable();
    }

    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (id && !isNaN(id) && id !== 0) {
      this.consultaId = id;
      this.enEdicion = true;
      this.cargarConsulta(id);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ══════════════════════════════════════════════════════════
  // FORMULARIO
  // ══════════════════════════════════════════════════════════
  private inicializarFormulario(): void {
    this.form = this.fb.group({
      // Solo lectura
      id: [{ value: null, disabled: true }],
      expediente: [{ value: '', disabled: true }],
      documento: [{ value: '', disabled: true }],
      fecha_consulta: [{ value: '', disabled: true }],
      hora_consulta: [{ value: '', disabled: true }],
      orden: [null],

      // Editables
      paciente_id: [0],
      tipo_consulta: [0],
      especialidad: [''],
      servicio: [''],

      // Indicadores
      indicadores: this.fb.group({
        estudiante_publico: [false], personal_hospital: [false],
        accidente_laboral: [false], discapacidad: [false],
        accidente_transito: [false], arma_fuego: [false],
        arma_blanca: [false], ambulancia: [false],
        embarazo: [false],
        viene_referido: [''], fue_referido: [''],
      }),

      // Nuevo ciclo
      nuevo_estado: [''],
      nuevo_servicio: [''],
      nuevo_comentario: [''],

      // Egreso — campo propio de la consulta (fuera del ciclo)
      egreso: this.fb.group({
        condicion: [''],
        referencia: [''],
        medico: [''],
        registro: [''],   // datetime-local → se convierte a ISO al guardar
        codigo: [''],   // código del diagnóstico (opcional)
        descripcion: [''],   // descripción del diagnóstico
      }),
    });
  }

  private inicializarSVG(): void {
    this.addIcon = this.sanitizer.bypassSecurityTrustHtml(addIcon);
    this.removeIcon = this.sanitizer.bypassSecurityTrustHtml(removeIcon);
    this.saveIcon = this.sanitizer.bypassSecurityTrustHtml(saveIcon);
    this.cancelIcon = this.sanitizer.bypassSecurityTrustHtml(cancelIcon);
    this.findIcon = this.sanitizer.bypassSecurityTrustHtml(findIcon);
    this.womanIcon = this.sanitizer.bypassSecurityTrustHtml(womanIcon);
    this.manIcon = this.sanitizer.bypassSecurityTrustHtml(manIcon);
  }

  // ══════════════════════════════════════════════════════════
  // CARGA
  // ══════════════════════════════════════════════════════════
  cargarConsulta(id: number): void {
    this.api.getConsultaId(id)
      .pipe(catchError(err => { this.mostrarError('cargar consulta', err); return of(null); }))
      .subscribe(data => {
        if (!data) return;
        this.consultaActual = data;

        this.form.patchValue({
          id: data.id,
          expediente: data.expediente,
          documento: data.documento,
          paciente_id: data.paciente_id,
          tipo_consulta: data.tipo_consulta,
          especialidad: data.especialidad,
          servicio: data.servicio,
          fecha_consulta: data.fecha_consulta,
          hora_consulta: data.hora_consulta,
          orden: data.orden,
          indicadores: data.indicadores,

          // ✅ Egreso desde data.egreso (campo raíz de la consulta, no del ciclo)
          egreso: {
            condicion: data.egreso?.condicion ?? '',
            referencia: data.egreso?.referencia ?? '',
            medico: data.egreso?.medico ?? '',
            registro: data.egreso?.registro
              ? new Date(data.egreso.registro).toISOString().slice(0, 16)
              : '',
            diagnostico: data.egreso?.diagnosticos ?? ''
          },
        });

        this.historialCiclos = [...(data.ciclo ?? [])];
        if (data.paciente_id) this.cargarPaciente(data.paciente_id);
      });
  }

  cargarPaciente(idP: number): void {
    this.apip.getPaciente(idP)
      .pipe(catchError(err => { this.mostrarError('cargar paciente', err); return of(null); }))
      .subscribe(data => {
        if (!data) return;
        this.paciente = data;
        this.form.patchValue({ paciente_id: idP });
      });
  }

  // ══════════════════════════════════════════════════════════
  // GUARDAR
  // ══════════════════════════════════════════════════════════
  guardar(): void {
    if (this.guardando) return;
    this.mensaje.set(null);

    if (this.pacienteMayorDe16 && this.form.get('indicadores.estudiante_publico')?.value) {
      this.mensaje.set({
        texto: 'No se puede registrar como estudiante público a un paciente mayor de 16 años.',
        tipo: 'error'
      });
      return;
    }

    this.guardando = true;

    const obs$ = this.enEdicion
      ? this.actualizarConsulta()
      : this.registrarNuevaAdmision();

    obs$.pipe(takeUntil(this.destroy$)).subscribe(res => {
      this.guardando = false;
      // Error → permanece en el formulario (no se pierde lo escrito)
      if (!res) return;
      // Guardado local (offline) → aviso visible y salida
      if (res.queued) {
        this.mostrarExito('Guardado localmente, se sincronizará cuando haya conexión.', 'info');
        setTimeout(() => this.volver(), 1400);
        return;
      }
      if (res.id) this.router.navigate(['/detalleAdmision', res.id]);
      else this.volver();
    });
  }

  private registrarNuevaAdmision(): Observable<{ id?: number; queued?: boolean } | null> {
    const v = this.form.getRawValue();
    return this.api.registrarAdmision({
      paciente_id: v.paciente_id,
      tipo_consulta: v.tipo_consulta,
      especialidad: v.especialidad,
      servicio: v.servicio,
      indicadores: v.indicadores,
      ciclo: [],
    }).pipe(
      tap(r => { if (!(r as any)?.queued) this.mostrarExito('Admisión registrada', 'success'); }),
      map(r => ((r as any)?.queued ? { queued: true } : { id: r?.id ?? undefined })),
      catchError(err => { this.mostrarError('registrar', err); return of(null); })
    );
  }

  private actualizarConsulta(): Observable<{ id?: number; queued?: boolean } | null> {
    if (!this.consultaId) return of(null);
    const v = this.form.getRawValue();

    // ── Payload base ───────────────────────────────────────
    const payload: ConsultaUpdate = {
      especialidad: v.especialidad || undefined,
      servicio: v.servicio || undefined,
      indicadores: v.indicadores as Indicador,
    };

    // ── Orden (solo admin) ──────────────────────────────────
    if (this.esAdmin && v.orden !== null && v.orden !== undefined) {
      payload.orden = v.orden;
    }

    // ── Ciclo: solo si se eligió un nuevo estado ───────────
    if (v.nuevo_estado) {
      payload.ciclo = {
        estado: v.nuevo_estado as EstadoCiclo,
        especialidad: v.especialidad || undefined,
        servicio: v.nuevo_servicio || v.servicio || undefined,
        comentario: v.nuevo_comentario || undefined,
      } as CicloClinico;
    }

    // ── Egreso: campo propio de la consulta ────────────────
    if (v.egreso?.condicion) {
      payload.egreso = {
        registro: v.egreso.registro
          ? new Date(v.egreso.registro).toISOString()
          : new Date().toISOString(),
        condicion: v.egreso.condicion,
        referencia: v.egreso.referencia || undefined,
        medico: v.egreso.medico || undefined,
        diagnosticos: v.egreso.descripcion
      } as Egreso;
    }

    // ── Request ────────────────────────────────────────────
    return this.api.updateConsulta(this.consultaId, payload).pipe(
      tap(r => {
        if (!(r as any)?.queued) {
          this.mostrarExito('Consulta actualizada', 'success');
          this.form.patchValue({ nuevo_estado: '', nuevo_servicio: '', nuevo_comentario: '' });
          this.cargarConsulta(this.consultaId!);
        }
      }),
      map(r => ((r as any)?.queued ? { queued: true } : { id: r?.id ?? this.consultaId })),
      catchError(err => { this.mostrarError('actualizar', err); return of(null); })
    );
  }

  actualizarIndicadores(): void {
    if (!this.consultaId) return;
    if (this.pacienteMayorDe16 && this.form.get('indicadores.estudiante_publico')?.value) {
      this.mensaje.set({
        texto: 'No se puede registrar como estudiante público a un paciente mayor de 16 años.',
        tipo: 'error'
      });
      return;
    }
    this.api.updateConsulta(this.consultaId, {
      indicadores: this.form.get('indicadores')?.value as Indicador,
    }).pipe(
      tap(() => this.mostrarExito('Indicadores actualizados', 'success')),
      catchError(err => { this.mostrarError('actualizar indicadores', err); return of(null); })
    ).subscribe();
  }

  // ══════════════════════════════════════════════════════════
  // GETTERS TEMPLATE
  // ══════════════════════════════════════════════════════════
  get estadoActual(): EstadoCiclo | null {
    if (!this.consultaActual?.ciclo?.length) return null;
    return this.consultaActual.ciclo[this.consultaActual.ciclo.length - 1].estado;
  }

  get ultimoCiclo(): CicloClinico | null {
    if (!this.consultaActual?.ciclo?.length) return null;
    return this.consultaActual.ciclo[this.consultaActual.ciclo.length - 1];
  }

  get egresoForm(): FormGroup {
    return this.form.get('egreso') as FormGroup;
  }

  // Egreso se incluye cuando condicion tiene valor
  get tieneEgreso(): boolean {
    return !!this.egresoForm.get('condicion')?.value;
  }

  volver(): void { this.router.navigate(['/registros/consultas']); }

  editarPaciente(id: number): void { this.router.navigate(['/pacienteEdit', id]); }
  private mostrarError(accion: string, error: any): void {
    console.error(`❌ Error al ${accion}:`, error);
    this.mensaje.set({
      texto: `Error al ${accion}. ${error?.error?.detail || error?.message || 'Consulte la consola'}`,
      tipo: 'error'
    });
    setTimeout(() => this.mensaje.set(null), 6000);
  }
  private mostrarExito(m: string, tipo: 'success' | 'info' = 'success'): void {
    console.log(`✅ ${m}`);
    this.mensaje.set({ texto: m, tipo });
    setTimeout(() => this.mensaje.set(null), 4000);
  }

  // Evita perder datos si el usuario recarga o cierra con cambios sin guardar.
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.form.dirty) {
      event.preventDefault();
      event.returnValue = true;
    }
  }
}
