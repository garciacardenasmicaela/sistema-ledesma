import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { existsSync, mkdirSync } from 'fs';
import { rename, unlink, writeFile } from 'fs/promises';
import { join } from 'path';
import { DataSource, EntityManager } from 'typeorm';
import { RAIZ_ARCHIVOS } from '../common/archivos';
import { Reporte, reporteCsv, reportePdf } from '../common/reporte';
import { Historial } from '../entidades';

export const CARPETA_HISTORIALES = 'historiales';

export interface NuevoHistorial {
  tipo: string;
  periodo: string;
  titulo: string;
  desde: string;
  hasta: string;
  resumen: string;
  registros: number;
  reporte: Reporte;
}

/** Guarda y entrega los historiales (un PDF + un CSV por período cerrado). */
@Injectable()
export class HistorialesService {
  private readonly log = new Logger('Historiales');
  constructor(private readonly ds: DataSource) {}

  existe(tipo: string, periodo: string) {
    return this.ds.getRepository(Historial).existsBy({ tipo, periodo });
  }

  /**
   * Escribe el PDF y el CSV y registra el historial.
   * Los archivos se escriben primero (con nombre temporal): si después algo falla, se borran.
   * Devuelve una función para deshacer los archivos si la transacción que sigue falla.
   */
  async guardar(h: NuevoHistorial, m?: EntityManager) {
    const dir = join(RAIZ_ARCHIVOS, CARPETA_HISTORIALES);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const base = `${h.tipo}-${h.periodo}`.replace(/[^\w.-]+/g, '_');
    const pdf = `${base}.pdf`;
    const csv = `${base}.csv`;
    await escribirSeguro(join(dir, pdf), reportePdf(h.reporte));
    await escribirSeguro(join(dir, csv), reporteCsv(h.reporte));
    try {
      const repo = (m ?? this.ds.manager).getRepository(Historial);
      const previo = await repo.findOneBy({ tipo: h.tipo, periodo: h.periodo });
      await repo.save({ ...(previo ?? {}), tipo: h.tipo, periodo: h.periodo, titulo: h.titulo, desde: h.desde, hasta: h.hasta, pdf, csv, resumen: h.resumen.slice(0, 500), registros: h.registros });
    } catch (e) {
      await unlink(join(dir, pdf)).catch(() => {});
      await unlink(join(dir, csv)).catch(() => {});
      throw e;
    }
    this.log.log(`Historial generado: ${h.titulo} (${h.registros} registros)`);
    return { pdf, csv, deshacer: async () => { await unlink(join(dir, pdf)).catch(() => {}); await unlink(join(dir, csv)).catch(() => {}); } };
  }

  /** Registra un historial ya generado por otro módulo (por ejemplo, el PDF anual de alquileres). */
  async registrarExterno(h: Omit<NuevoHistorial, 'reporte'> & { pdf: string }) {
    const repo = this.ds.getRepository(Historial);
    const previo = await repo.findOneBy({ tipo: h.tipo, periodo: h.periodo });
    await repo.save({ ...(previo ?? {}), tipo: h.tipo, periodo: h.periodo, titulo: h.titulo, desde: h.desde, hasta: h.hasta, pdf: h.pdf, csv: null, resumen: h.resumen.slice(0, 500), registros: h.registros });
  }

  listar() {
    return this.ds.getRepository(Historial).find({ order: { hasta: 'DESC', tipo: 'ASC' } });
  }

  async archivo(id: number, formato: 'pdf' | 'csv') {
    const h = await this.ds.getRepository(Historial).findOneBy({ id });
    const nombre = h ? (formato === 'pdf' ? h.pdf : h.csv) : null;
    if (!h || !nombre) throw new NotFoundException('No existe ese historial');
    // los PDF anuales de alquileres viven en su propia carpeta
    const carpeta = h.tipo === 'alquileres' ? 'alquileres/historial' : CARPETA_HISTORIALES;
    return { carpeta, nombre, descarga: `${h.tipo}_${h.periodo}.${formato}` };
  }
}

async function escribirSeguro(ruta: string, datos: Buffer) {
  await writeFile(`${ruta}.tmp`, datos);
  await rename(`${ruta}.tmp`, ruta);
}
