// guards/role.guard.ts
import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router, UrlTree } from '@angular/router';
import { AuthService } from './service/auth.service';

/** Ruta de inicio del rol `sop` (módulo de quirófano dentro de clínica). */
export const SOP_HOME = '/clinica/quirofano';

/**
 * Crea un guard que permite navegar a los roles indicados.
 * El rol 'read_only' siempre puede acceder a las vistas (solo lectura),
 * pero el backend retornará 403 en cualquier POST/PUT/PATCH/DELETE.
 * @param rolesPermitidos Roles autorizados para la ruta (además de read_only).
 */
export const roleGuard = (rolesPermitidos: string[]): CanActivateFn => {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    const rolUsuario = (auth.role() || localStorage.getItem('role') || '').toLowerCase();

    // El rol de solo lectura puede ingresar a cualquier módulo para ver,
    // pero no puede editar/crear/eliminar (backend retorna 403).
    if (rolUsuario === 'read_only') {
      return true;
    }

    if (rolUsuario && rolesPermitidos.includes(rolUsuario)) {
      return true;
    }

    router.navigate([rolUsuario === 'sop' ? SOP_HOME : '/dash']);
    return false;
  };
};

/**
 * Rutas permitidas para el rol `sop`: únicamente el listado y formulario de
 * quirófano, el resumen quirúrgico y pacientes activos dentro de `/clinica`.
 */
export function esRutaPermitidaSop(url: string): boolean {
  const path = url.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  return (
    path === '/clinica/pacientes-activos' ||
    path === '/clinica/quirofano' ||
    path === '/clinica/quirofano/nueva' ||
    path.startsWith('/clinica/quirofano/editar/') ||
    path === '/clinica/quirofano-resumen' ||
    path === '/clinica/quirofano/resumen'
  );
}

/**
 * Guard de alcance global para el rol `sop`: cualquier ruta fuera del módulo
 * de quirófano/pacientes activos se redirige a su vista de inicio.
 */
export const sopScopeGuard: CanActivateChildFn = (_childRoute, state): boolean | UrlTree => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const rolUsuario = (auth.role() || localStorage.getItem('role') || '').toLowerCase();

  if (rolUsuario !== 'sop') {
    return true;
  }

  if (esRutaPermitidaSop(state.url)) {
    return true;
  }

  return router.createUrlTree([SOP_HOME]);
};
