import {
  BadRequestException, Controller, Get, Injectable, Logger, NotFoundException, OnApplicationBootstrap, OnApplicationShutdown, Param, ParseIntPipe, Post, Res, UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { existsSync, mkdirSync } from 'fs';
import { rename, unlink, writeFile } from 'fs/promises';
import { join } from 'path';
import { Between, DataSource } from 'typeorm';
import { enviarArchivo, RAIZ_ARCHIVOS } from '../common/archivos';
import { hhmm, hoyISO } from '../common/fechas';
import { JwtAuthGuard } from '../common/jwt.guards';
import { DocumentoPdf } from '../common/pdf';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { Alquiler, AlquilerAnual } from '../entidades';
import { HistorialesService } from '../historiales/historiales.service';

const CARPETA = 'alquileres/historial';
const fechaAR = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const ESTADO_PDF = { confirmada: 'Realizada', falta_comprobante: 'Realizada · sin comprobante', cancelada: 'Cancelada' } as const;

/**
 * Cierre anual de alquileres.
 * Cuando termina un año, todas sus reservas se pasan a un PDF descargable y se borran de la tabla:
 * queda un solo registro por año. Así la lista de alquileres nunca crece más que el año en curso.
 */
@Injectable()
export class HistorialAlquileresService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Historial de alquileres');
  private timer?: NodeJS.Timeout;
  private trabajando = false;

  constructor(private readonly ds: DataSource, private readonly historiales: HistorialesService) {}

  /** Al arrancar (y cada 6 horas) cierra los años terminados que todavía no se archivaron. */
  onApplicationBootstrap() {
    setTimeout(() => this.cerrarPendientes(), 5000).unref();
    this.timer = setInterval(() => this.cerrarPendientes(), 6 * 60 * 60 * 1000);
    this.timer.unref();
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  async cerrarPendientes() {
    if (this.trabajando) return;
    this.trabajando = true;
    try {
      // los años archivados antes de que existiera la sección Historiales también se listan ahí
      for (const a of await this.ds.getRepository(AlquilerAnual).find()) {
        if (await this.historiales.existe('alquileres', String(a.anio))) continue;
        await this.historiales.registrarExterno({
          tipo: 'alquileres', periodo: String(a.anio), titulo: `Alquileres de canchas y espacios ${a.anio}`, desde: `${a.anio}-01-01`, hasta: `${a.anio}-12-31`,
          pdf: a.archivo, registros: a.cantidad, resumen: `${a.cantidad} reservas · ${a.canceladas} canceladas`,
        });
      }
      const anioActual = Number(hoyISO().slice(0, 4));
      const filas: { anio: number }[] = await this.ds.query(
        `SELECT DISTINCT YEAR(fecha) AS anio FROM alquileres WHERE fecha < ? ORDER BY anio`, [`${anioActual}-01-01`],
      );
      for (const { anio } of filas) {
        try {
          const r = await this.cerrarAnio(Number(anio));
          this.log.log(`Año ${anio} archivado: ${r.cantidad} reservas en ${r.archivo}`);
        } catch (e) {
          this.log.error(`No se pudo archivar ${anio}: ${(e as Error).message}`);
        }
      }
    } catch (e) {
      this.log.warn(`No se pudieron revisar los años a archivar: ${(e as Error).message}`);
    } finally {
      this.trabajando = false;
    }
  }

  /** Genera el PDF del año y borra sus reservas. Solo para años ya terminados. */
  async cerrarAnio(anio: number) {
    const anioActual = Number(hoyISO().slice(0, 4));
    if (!Number.isInteger(anio) || anio < 2000 || anio >= anioActual) throw new BadRequestException('Solo se pueden archivar años ya terminados');

    const desde = `${anio}-01-01`;
    const hasta = `${anio}-12-31`;
    const lista = await this.ds.getRepository(Alquiler).find({
      where: { fecha: Between(desde, hasta) },
      relations: { espacio: true },
      order: { fecha: 'ASC', horaDesde: 'ASC', id: 'ASC' },
    });
    const anterior = await this.ds.getRepository(AlquilerAnual).findOneBy({ anio });
    if (!lista.length && anterior) return anterior;
    if (!lista.length) throw new BadRequestException(`No hay alquileres de ${anio}`);

    // si ya había un historial (por ejemplo, reservas cargadas tarde), el PDF nuevo suma ambas cosas: se avisa en el título
    const canceladas = lista.filter((x) => x.estado === 'cancelada').length;
    const pdf = this.armarPdf(anio, lista, anterior);

    // 1) se escribe el PDF (primero con nombre temporal, para no dejar archivos a medias)
    const dir = join(RAIZ_ARCHIVOS, CARPETA);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const nombre = `alquileres-${anio}${anterior ? `-${Date.now()}` : ''}.pdf`;
    const ruta = join(dir, nombre);
    await writeFile(`${ruta}.tmp`, pdf);
    await rename(`${ruta}.tmp`, ruta);

    // 2) en una sola transacción: se guarda el registro del año y se borran las reservas
    try {
      await this.ds.transaction(async (m) => {
        await m.getRepository(AlquilerAnual).save({
          anio,
          archivo: nombre,
          cantidad: lista.length + (anterior?.cantidad ?? 0),
          realizadas: lista.length - canceladas + (anterior?.realizadas ?? 0),
          canceladas: canceladas + (anterior?.canceladas ?? 0),
          generadoEn: new Date().toISOString().slice(0, 19).replace('T', ' '),
        });
        await m.getRepository(Alquiler).delete({ fecha: Between(desde, hasta) });
      });
    } catch (e) {
      await unlink(ruta).catch(() => {});
      throw e;
    }
    await this.historiales.registrarExterno({
      tipo: 'alquileres', periodo: String(anio), titulo: `Alquileres de canchas y espacios ${anio}`, desde, hasta, pdf: nombre,
      registros: lista.length + (anterior?.cantidad ?? 0), resumen: `${lista.length + (anterior?.cantidad ?? 0)} reservas · ${canceladas + (anterior?.canceladas ?? 0)} canceladas`,
    }).catch((e) => this.log.warn(`No se pudo registrar en Historiales: ${(e as Error).message}`));
    return { anio, archivo: nombre, cantidad: lista.length };
  }

  listar() {
    return this.ds.getRepository(AlquilerAnual).find({ order: { anio: 'DESC' } });
  }

  async archivo(anio: number) {
    const a = await this.ds.getRepository(AlquilerAnual).findOneBy({ anio });
    if (!a) throw new NotFoundException(`No hay historial de ${anio}`);
    return a.archivo;
  }

  // ---------------------------------------------------------------- PDF
  private armarPdf(anio: number, lista: Alquiler[], anterior: AlquilerAnual | null) {
    const doc = new DocumentoPdf(true);
    const azul: [number, number, number] = [0.039, 0.165, 0.42];
    const gris: [number, number, number] = [0.36, 0.4, 0.51];
    const M = 36; // margen
    const cols = [
      { t: 'Fecha', w: 62 }, { t: 'Horario', w: 70 }, { t: 'Espacio', w: 140 }, { t: 'Nombre o institución', w: 190 },
      { t: 'DNI / CUIT', w: 74 }, { t: 'Contacto', w: 92 }, { t: 'Estado', w: 142 },
    ];
    const generado = fechaAR(hoyISO());

    const encabezado = (primera: boolean) => {
      doc.nuevaPagina();
      doc.rect(0, 0, doc.ancho, 54, azul);
      doc.texto(M, 24, 'Municipalidad de San Miguel de Tucumán · Dirección de Deportes y Recreación', 9, 'normal', [0.85, 0.9, 1]);
      doc.texto(M, 42, `Complejo Deportivo Ledesma · Historial de alquileres ${anio}`, 15, 'negrita', [1, 1, 1]);
      let y = 76;
      if (primera) {
        const canceladas = lista.filter((x) => x.estado === 'cancelada').length;
        const sinComp = lista.filter((x) => x.estado === 'falta_comprobante').length;
        doc.texto(M, y, `Reservas del año: ${lista.length}   ·   Realizadas: ${lista.length - canceladas}   ·   Sin comprobante: ${sinComp}   ·   Canceladas: ${canceladas}`, 10, 'negrita');
        y += 16;
        const porEspacio = new Map<string, number>();
        lista.filter((x) => x.estado !== 'cancelada').forEach((x) => porEspacio.set(x.espacio?.nombre ?? '—', (porEspacio.get(x.espacio?.nombre ?? '—') ?? 0) + 1));
        const resumen = [...porEspacio].sort((a, b) => b[1] - a[1]).map(([e, n]) => `${e}: ${n}`).join('   ·   ');
        doc.texto(M, y, doc.recortar(`Por espacio — ${resumen || 'sin reservas realizadas'}`, doc.ancho - 2 * M, 9), 9, 'normal', gris);
        y += 14;
        if (anterior) {
          doc.texto(M, y, `Incluye ${anterior.cantidad} reservas archivadas antes (${anterior.archivo}).`, 9, 'normal', gris);
          y += 14;
        }
        y += 6;
      }
      // cabecera de la tabla
      doc.rect(M, y, doc.ancho - 2 * M, 20, [0.953, 0.965, 0.984]);
      let x = M + 6;
      for (const c of cols) {
        doc.texto(x, y + 13.5, c.t.toUpperCase(), 7.5, 'negrita', gris);
        x += c.w;
      }
      return y + 20;
    };

    let y = encabezado(true);
    const ALTO_FILA = 18;
    for (const r of lista) {
      if (y + ALTO_FILA > doc.alto - 40) y = encabezado(false);
      const celdas = [
        fechaAR(r.fecha), `${hhmm(r.horaDesde)} a ${hhmm(r.horaHasta)}`, r.espacio?.nombre ?? '—', r.nombre, r.dni, r.contacto, ESTADO_PDF[r.estado],
      ];
      let x = M + 6;
      celdas.forEach((t, i) => {
        const color: [number, number, number] = i === 6 && r.estado === 'cancelada' ? [0.54, 0.11, 0.07] : [0.1, 0.14, 0.25];
        doc.texto(x, y + 12.5, doc.recortar(String(t ?? ''), cols[i].w - 8, 8.5), 8.5, i === 3 ? 'negrita' : 'normal', color);
        x += cols[i].w;
      });
      doc.linea(M, y + ALTO_FILA, doc.ancho - M, y + ALTO_FILA);
      y += ALTO_FILA;
    }

    // pie con número de página en todas las hojas (se agrega al final, cuando ya se sabe el total)
    doc.enCadaPagina((n, total) => {
      doc.texto(M, doc.alto - 20, `Generado automáticamente el ${generado} por el Sistema de gestión del Complejo Deportivo Ledesma`, 7.5, 'normal', gris);
      doc.texto(doc.ancho - M - 70, doc.alto - 20, `Página ${n} de ${total}`, 7.5, 'negrita', gris);
    });
    return doc.generar(`Historial de alquileres ${anio}`);
  }
}

@Controller('alquileres/historial')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class HistorialAlquileresController {
  constructor(private readonly svc: HistorialAlquileresService) {}

  /** Años archivados, del más nuevo al más viejo. */
  @Get() listar() { return this.svc.listar(); }

  /** Archivar a mano un año terminado (normalmente lo hace solo el sistema). */
  @Post(':anio') cerrar(@Param('anio', ParseIntPipe) anio: number) { return this.svc.cerrarAnio(anio); }

  @Get(':anio/pdf')
  async pdf(@Param('anio', ParseIntPipe) anio: number, @Res() res: Response) {
    res.setHeader('Content-Type', 'application/pdf');
    enviarArchivo(res, CARPETA, await this.svc.archivo(anio));
  }
}
