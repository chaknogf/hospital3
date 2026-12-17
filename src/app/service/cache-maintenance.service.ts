import { Injectable, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

import { FullSyncService } from './full-sync.service';
import { OfflineSyncService } from './offline-sync.service';

/** Resultado de una ejecución del mantenimiento manual de caché. */
export type CacheMaintenanceResult =
  | 'running'
  | 'offline'
  | 'pending'
  | 'syncing'
  | 'done'
  | 'error';

/**
 * Limpia únicamente la caché controlada por la aplicación y busca una nueva
 * versión del service worker. Nunca toca las mutaciones pendientes ni los
 * datos clínicos almacenados para trabajo offline.
 */
@Injectable({ providedIn: 'root' })
export class CacheMaintenanceService {
  readonly running = signal(false);
  readonly mensaje = signal('');

  constructor(
    private readonly sync: OfflineSyncService,
    private readonly fullSync: FullSyncService,
    private readonly swUpdate: SwUpdate
  ) {}

  /** Limpia las cachés descartables y busca una versión nueva. */
  async limpiarYActualizar(): Promise<CacheMaintenanceResult> {
    if (this.running()) {
      this.mensaje.set('Ya hay una limpieza en curso.');
      return 'running';
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.mensaje.set('Sin conexión: no se limpió la caché.');
      return 'offline';
    }

    if (!this.sync.isOnline()) {
      this.mensaje.set('Sin conexión: no se limpió la caché.');
      return 'offline';
    }

    if (
      this.sync.pendingMutations() > 0 ||
      this.sync.pendingMutationsList().some(mutation => mutation.stalled)
    ) {
      this.mensaje.set(
        'Hay datos pendientes de sincronizar: no se limpió la caché.'
      );
      return 'pending';
    }

    if (this.fullSync.isSyncing() || this.fullSync.syncState() !== 'idle') {
      this.mensaje.set(
        'Hay una sincronización en curso: no se limpió la caché.'
      );
      return 'syncing';
    }

    this.running.set(true);
    this.mensaje.set('Limpiando caché y buscando actualizaciones…');

    try {
      await this.sync.clearAllCache();
      await this.limpiarCachesDeDatosDelServiceWorker();

      let nuevaVersion = false;
      if (this.swUpdate.isEnabled) {
        nuevaVersion = await this.swUpdate.checkForUpdate();
        if (nuevaVersion) {
          await this.swUpdate.activateUpdate();
        }
      }

      if (nuevaVersion) {
        this.mensaje.set('Caché limpia. Aplicando la nueva versión…');
        this.recargar();
      } else {
        this.mensaje.set(
          this.swUpdate.isEnabled
            ? 'Caché temporal limpia. No hay actualizaciones disponibles.'
            : 'Caché temporal limpia. El Service Worker no está habilitado.'
        );
      }
      return 'done';
    } catch (error) {
      console.error('Error al limpiar caché o actualizar:', error);
      this.mensaje.set('No se pudo completar la limpieza. Inténtalo de nuevo.');
      return 'error';
    } finally {
      this.running.set(false);
    }
  }

  /**
   * Borra solo las cachés de datos del Service Worker; conserva los recursos
   * versionados de la aplicación para mantener disponible el shell offline.
   */
  private async limpiarCachesDeDatosDelServiceWorker(): Promise<void> {
    if (typeof caches === 'undefined' || typeof document === 'undefined') return;

    const nombres = await caches.keys();
    const prefijoDeEstaApp = `ngsw:${new URL(document.baseURI).pathname}:`;
    await Promise.all(
      nombres
        .filter(
          nombre =>
            nombre.startsWith(prefijoDeEstaApp) && nombre.includes(':data:')
        )
        .map(nombre => caches.delete(nombre))
    );
  }

  /** Aislado para poder verificarlo en tests sin recargar Karma. */
  protected recargar(): void {
    window.location.reload();
  }

  descartarMensaje(): void {
    this.mensaje.set('');
  }
}
