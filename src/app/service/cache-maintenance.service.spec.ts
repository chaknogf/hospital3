import { signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

import { FullSyncService } from './full-sync.service';
import { OfflineSyncService } from './offline-sync.service';
import { CacheMaintenanceService } from './cache-maintenance.service';

describe('CacheMaintenanceService', () => {
  let service: CacheMaintenanceService;
  let sync: jasmine.SpyObj<OfflineSyncService>;
  let fullSync: jasmine.SpyObj<FullSyncService>;
  let swUpdate: jasmine.SpyObj<SwUpdate>;
  let cacheKeysSpy: jasmine.Spy;
  let cacheDeleteSpy: jasmine.Spy;
  let reloadSpy: jasmine.Spy;
  let patientCacheName: string;
  let consultationCacheName: string;

  beforeEach(() => {
    sync = jasmine.createSpyObj<OfflineSyncService>(
      'OfflineSyncService',
      ['clearAllCache'],
      {
        isOnline: signal(true),
        pendingMutations: signal(0),
        pendingMutationsList: signal([])
      }
    );
    sync.clearAllCache.and.resolveTo();

    fullSync = jasmine.createSpyObj<FullSyncService>(
      'FullSyncService',
      [],
      {
        isSyncing: signal(false),
        syncState: signal('idle')
      }
    );

    swUpdate = jasmine.createSpyObj<SwUpdate>(
      'SwUpdate',
      ['checkForUpdate', 'activateUpdate'],
      { isEnabled: true }
    );
    swUpdate.checkForUpdate.and.resolveTo(false);
    swUpdate.activateUpdate.and.resolveTo(true);

    const appScope = new URL(document.baseURI).pathname;
    patientCacheName = `ngsw:${appScope}:1:data:api-pacientes:cache`;
    consultationCacheName = `ngsw:${appScope}:1:data:api-consultas:cache`;
    cacheKeysSpy = spyOn(globalThis.caches, 'keys').and.resolveTo([
      patientCacheName,
      consultationCacheName,
      `ngsw:${appScope}:app:cache`,
      'ngsw:/otra-aplicacion/:1:data:api-externa:cache'
    ]);
    cacheDeleteSpy = spyOn(globalThis.caches, 'delete').and.resolveTo(true);

    service = new CacheMaintenanceService(sync, fullSync, swUpdate);
    reloadSpy = spyOn(service as any, 'recargar');
  });

  it('clears only data caches, then checks for an update without reloading when none exists', async () => {
    const result = await service.limpiarYActualizar();

    expect(result).toBe('done');
    expect(sync.clearAllCache).toHaveBeenCalled();
    expect(cacheKeysSpy).toHaveBeenCalled();
    expect(cacheDeleteSpy).toHaveBeenCalledTimes(2);
    expect(cacheDeleteSpy).toHaveBeenCalledWith(patientCacheName);
    expect(cacheDeleteSpy).toHaveBeenCalledWith(consultationCacheName);
    expect(cacheDeleteSpy).not.toHaveBeenCalledWith(
      'ngsw:/otra-aplicacion/:1:data:api-externa:cache'
    );
    expect(swUpdate.checkForUpdate).toHaveBeenCalled();
    expect(swUpdate.activateUpdate).not.toHaveBeenCalled();
    expect(reloadSpy).not.toHaveBeenCalled();
    expect(service.mensaje()).toContain('No hay actualizaciones');
  });

  it('activates and reloads when a new version is available', async () => {
    swUpdate.checkForUpdate.and.resolveTo(true);

    await service.limpiarYActualizar();

    expect(swUpdate.activateUpdate).toHaveBeenCalled();
    expect(reloadSpy).toHaveBeenCalled();
  });

  it('does not clear cache when offline', async () => {
    sync.isOnline.set(false);

    const result = await service.limpiarYActualizar();

    expect(result).toBe('offline');
    expect(sync.clearAllCache).not.toHaveBeenCalled();
    expect(swUpdate.checkForUpdate).not.toHaveBeenCalled();
  });

  it('does not clear cache while offline mutations are pending', async () => {
    sync.pendingMutations.set(1);

    const result = await service.limpiarYActualizar();

    expect(result).toBe('pending');
    expect(sync.clearAllCache).not.toHaveBeenCalled();
    expect(swUpdate.checkForUpdate).not.toHaveBeenCalled();
  });

  it('does not clear cache while a full sync is running', async () => {
    fullSync.isSyncing.set(true);

    const result = await service.limpiarYActualizar();

    expect(result).toBe('syncing');
    expect(sync.clearAllCache).not.toHaveBeenCalled();
    expect(swUpdate.checkForUpdate).not.toHaveBeenCalled();
  });
});
