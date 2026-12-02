import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CarnetPadron, Verificacion } from '@core/models';
import { CarnetsService } from './carnets.service';

const BASE = 'ledesma-padron';
const STORE = 'carnets';
const META = 'meta';

/** Abre (o crea) la base local del navegador. */
function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore(STORE, { keyPath: 't' });
      r.result.createObjectStore(META);
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}

const terminar = (tx: IDBTransaction) => new Promise<void>((ok, mal) => { tx.oncomplete = () => ok(); tx.onerror = () => mal(tx.error); tx.onabort = () => mal(tx.error); });
const pedir = <T>(r: IDBRequest<T>) => new Promise<T>((ok, mal) => { r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });

/** Borra el padrón del dispositivo (al cerrar sesión). */
export function borrarPadronLocal() {
  try { indexedDB.deleteDatabase(BASE); } catch { /* sin IndexedDB */ }
}

/**
 * Padrón de carnets guardado en el celular (IndexedDB) para verificar sin señal.
 * Se actualiza solo cuando hay conexión; la verificación en línea sigue siendo la principal.
 */
@Injectable({ providedIn: 'root' })
export class PadronService {
  private carnets = inject(CarnetsService);
  /** Fecha del padrón guardado y cantidad de carnets. */
  readonly info = signal<{ generado: string; cantidad: number } | null>(null);
  readonly actualizando = signal(false);
  /** false si la cuenta no puede descargar el padrón (por ejemplo, profes). */
  readonly disponible = signal(true);

  async cargarInfo() {
    try {
      const db = await abrir();
      const info = await pedir(db.transaction(META, 'readonly').objectStore(META).get('info'));
      db.close();
      this.info.set(info ?? null);
    } catch {
      this.info.set(null);
    }
  }

  /** Descarga el padrón y reemplaza el guardado. Devuelve false si no se pudo. */
  async actualizar(): Promise<boolean> {
    if (this.actualizando() || !navigator.onLine) return false;
    this.actualizando.set(true);
    try {
      const p = await firstValueFrom(this.carnets.padron());
      const db = await abrir();
      const tx = db.transaction([STORE, META], 'readwrite');
      const st = tx.objectStore(STORE);
      st.clear();
      for (const c of p.carnets) st.put(c);
      const info = { generado: p.generado, cantidad: p.carnets.length };
      tx.objectStore(META).put(info, 'info');
      await terminar(tx);
      db.close();
      this.info.set(info);
      return true;
    } catch (e) {
      if ((e as { status?: number })?.status === 403) this.disponible.set(false);
      return false;
    } finally {
      this.actualizando.set(false);
    }
  }

  /** Verifica un token con el padrón guardado. */
  async verificar(token: string): Promise<Verificacion | null> {
    try {
      const db = await abrir();
      const c: CarnetPadron | undefined = await pedir(db.transaction(STORE, 'readonly').objectStore(STORE).get(token));
      db.close();
      const generado = this.info()?.generado;
      if (!generado) return null; // nunca se descargó: no se puede decir nada
      if (!c) return { valido: false, mensaje: 'No figura en el padrón guardado en este celular', sinConexion: generado };
      return {
        valido: true,
        habilitado: c.h,
        estado: c.e,
        persona: { apellido: c.a, nombre: c.n, dni: c.d, discapacidad: c.x },
        sinConexion: generado,
      };
    } catch {
      return null;
    }
  }
}
