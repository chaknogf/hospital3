import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { BaseApiService } from '../../../service/base-api.service';
import {
  StdEstadisticas,
  StdFiltros,
  StdListResponse,
  StdRegistro,
  StdTablaInfo,
} from './std-reportes.interface';

/** Acceso al CRUD genérico y a los totales de las tablas STD. */
@Injectable({ providedIn: 'root' })
export class StdReportesService extends BaseApiService {
  constructor() {
    super(inject(HttpClient), inject(Router));
  }

  private url(recurso: string): string {
    return `${this.baseUrl}/std-reportes/${recurso}`;
  }

  catalogo(): Observable<StdTablaInfo[]> {
    return this.http
      .get<StdTablaInfo[]>(`${this.baseUrl}/std-reportes`)
      .pipe(catchError((e) => this.manejarError(e, 'cargar el catálogo STD')));
  }

  listar(recurso: string, filtros: StdFiltros): Observable<StdListResponse> {
    return this.http
      .get<StdListResponse>(this.url(recurso), {
        params: this.limpiarParametros(filtros),
      })
      .pipe(catchError((e) => this.manejarError(e, `listar ${recurso}`)));
  }

  obtener(recurso: string, id: number): Observable<StdRegistro> {
    return this.http
      .get<StdRegistro>(`${this.url(recurso)}/${id}`)
      .pipe(catchError((e) => this.manejarError(e, `obtener ${recurso}`)));
  }

  crear(recurso: string, payload: Record<string, unknown>): Observable<StdRegistro> {
    return this.http
      .post<StdRegistro>(this.url(recurso), payload)
      .pipe(catchError((e) => this.manejarError(e, `crear ${recurso}`)));
  }

  actualizar(
    recurso: string,
    id: number,
    payload: Record<string, unknown>
  ): Observable<StdRegistro> {
    return this.http
      .put<StdRegistro>(`${this.url(recurso)}/${id}`, payload)
      .pipe(catchError((e) => this.manejarError(e, `actualizar ${recurso}`)));
  }

  eliminar(recurso: string, id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.url(recurso)}/${id}`)
      .pipe(catchError((e) => this.manejarError(e, `eliminar ${recurso}`)));
  }

  estadisticas(
    recurso: string,
    filtros: StdFiltros
  ): Observable<StdEstadisticas> {
    return this.http
      .get<StdEstadisticas>(`${this.url(recurso)}/estadisticas`, {
        params: this.limpiarParametros(filtros),
      })
      .pipe(catchError((e) => this.manejarError(e, `estadísticas ${recurso}`)));
  }
}
