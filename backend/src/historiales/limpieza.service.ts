import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { existsSync } from 'fs';
import { readdir, stat, unlink } from 'fs/promises';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { RAIZ_ARCHIVOS } from '../common/archivos';
import { anotarTarea } from '../common/registro-tareas';

/** Carpeta de archivos subidos → consulta que devuelve los nombres que todavía se usan. */
const REFERENCIAS: Record<string, string> = {
  comprobantes: 'SELECT archivo AS n FROM comprobantes',
  pagos: 'SELECT comprobante_archivo AS n FROM pagos WHERE comprobante_archivo IS NOT NULL',
  certificados: 'SELECT certificado_archivo AS n FROM personas WHERE certificado_archivo IS NOT NULL',
  descuentos: 'SELECT descuento_archivo AS n FROM inscripciones WHERE descuento_archivo IS NOT NULL',
  fotos: 'SELECT foto AS n FROM profesores WHERE foto IS NOT NULL',
  colegios: 'SELECT comprobante AS n FROM colegios WHERE comprobante IS NOT NULL',
  alquileres: `SELECT nota_archivo AS n FROM alquileres WHERE nota_archivo IS NOT NULL
               UNION SELECT comprobante_archivo FROM alquileres WHERE comprobante_archivo IS NOT NULL`,
};
const GRACIA_MS = 2 * 24 * 60 * 60 * 1000; // un archivo recién subido nunca se toca

/**
 * Limpieza automática (una vez por día): borra los archivos subidos que ya no usa ningún registro
 * (por ejemplo, fotos de comprobantes de años cerrados, reservas archivadas o personas que ya no están).
 * Las carpetas de historiales y respaldos no se tocan nunca.
 */
@Injectable()
export class LimpiezaService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Limpieza');
  private timer?: NodeJS.Timeout;

  constructor(private readonly ds: DataSource) {}

  onApplicationBootstrap() {
    setTimeout(() => this.limpiar(), 60_000).unref();
    this.timer = setInterval(() => this.limpiar(), 24 * 60 * 60 * 1000);
    this.timer.unref();
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  async limpiar() {
    let borrados = 0;
    let bytes = 0;
    try {
      for (const [carpeta, sql] of Object.entries(REFERENCIAS)) {
        const dir = join(RAIZ_ARCHIVOS, carpeta);
        if (!existsSync(dir)) continue;
        const usados = new Set<string>((await this.ds.query(sql)).map((r: { n: string }) => r.n));
        const r = await this.recorrer(dir, '', usados);
        borrados += r.borrados;
        bytes += r.bytes;
      }
      const detalle = borrados ? `${borrados} archivos sin uso borrados (${Math.round(bytes / 1048576)} MB)` : 'Nada para borrar';
      if (borrados) this.log.log(detalle);
      await anotarTarea(this.ds, 'limpieza', true, detalle);
    } catch (e) {
      this.log.error(`No se pudo limpiar: ${(e as Error).message}`);
      await anotarTarea(this.ds, 'limpieza', false, (e as Error).message);
    }
  }

  /** Recorre la carpeta (incluidas las subcarpetas por mes, 2026-11/…). */
  private async recorrer(dir: string, prefijo: string, usados: Set<string>) {
    let borrados = 0;
    let bytes = 0;
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const ruta = join(dir, e.name);
      if (e.isDirectory()) {
        if (/^\d{4}-\d{2}$/.test(e.name) || e.name === 'historial') {
          if (e.name === 'historial') continue; // PDF anuales de alquileres
          const r = await this.recorrer(ruta, `${e.name}/`, usados);
          borrados += r.borrados;
          bytes += r.bytes;
        }
        continue;
      }
      if (!e.isFile() || e.name.startsWith('ejemplo')) continue;
      const nombre = prefijo + e.name;
      if (usados.has(nombre)) continue;
      const s = await stat(ruta);
      if (Date.now() - s.mtimeMs < GRACIA_MS) continue;
      await unlink(ruta).catch(() => {});
      borrados++;
      bytes += s.size;
    }
    return { borrados, bytes };
  }
}
