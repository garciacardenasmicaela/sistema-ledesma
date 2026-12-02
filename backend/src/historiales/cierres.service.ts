import { BadRequestException, Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { Between, DataSource, In, LessThan, Not } from 'typeorm';
import { RAIZ_ARCHIVOS } from '../common/archivos';
import { hoyISO } from '../common/fechas';
import { anotarTarea } from '../common/registro-tareas';
import { fechaAR, pesosTexto } from '../common/reporte';
import { Actividad, Colegio, Comprobante, Config, Inscripcion, Pago, Persona, Solicitud, Temporada } from '../entidades';
import { detalleInscripcion, exento } from '../personas/estado';
import { HistorialesService } from './historiales.service';

const SERVICIO: Record<string, string> = { actividad: 'Actividad', pileta: 'Pileta', colonia: 'Colonia' };
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Años terminados que todavía no se cerraron (pura: se prueba en los tests). */
export function aniosPorCerrar(anioActual: number, ultimoCerrado: number | null, primerAnioConDatos: number | null): number[] {
  if (primerAnioConDatos == null) return [];
  const desde = Math.max(primerAnioConDatos, (ultimoCerrado ?? primerAnioConDatos - 1) + 1);
  const r: number[] = [];
  for (let a = desde; a < anioActual; a++) r.push(a);
  return r;
}

/** ¿La temporada ya terminó? (el día de fin todavía cuenta como abierta) */
export const temporadaTerminada = (fin: string, hoy: string) => fin.slice(0, 10) < hoy;

/**
 * Cierres automáticos: resumen cada período en un historial (PDF + CSV) y sacan el detalle de la base.
 *  - Temporada de pileta / colonia: al día siguiente de su fecha de fin.
 *  - Año (pagos, actividades, colegios, pedidos de profes, personas sin actividad): el 1 de enero.
 * Corren solos (al arrancar y cada 6 horas); si la compu estaba apagada, se ponen al día al prender.
 */
@Injectable()
export class CierresService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Cierres');
  private timer?: NodeJS.Timeout;
  private trabajando = false;

  constructor(private readonly ds: DataSource, private readonly historiales: HistorialesService) {}

  onApplicationBootstrap() {
    setTimeout(() => this.revisar(), 15_000).unref();
    this.timer = setInterval(() => this.revisar(), 6 * 60 * 60 * 1000);
    this.timer.unref();
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  async revisar() {
    if (this.trabajando) return;
    this.trabajando = true;
    try {
      for (const tipo of ['pileta', 'colonia'] as const) {
        try {
          const r = await this.cerrarTemporada(tipo, false);
          if (r) await anotarTarea(this.ds, `temporada_${tipo}`, true, `Cerrada ${r.periodo}: ${r.registros} inscriptos`);
        } catch (e) {
          this.log.error(`No se pudo cerrar la temporada de ${tipo}: ${(e as Error).message}`);
          await anotarTarea(this.ds, `temporada_${tipo}`, false, (e as Error).message);
        }
      }
      try {
        const cerrados = await this.ponerAlDiaAnios();
        if (cerrados.length) await anotarTarea(this.ds, 'cierre_anual', true, `Cerrado: ${cerrados.join(', ')}`);
        else await anotarTarea(this.ds, 'cierre_anual', true, 'Al día');
      } catch (e) {
        this.log.error(`No se pudo hacer el cierre anual: ${(e as Error).message}`);
        await anotarTarea(this.ds, 'cierre_anual', false, (e as Error).message);
      }
    } finally {
      this.trabajando = false;
    }
  }

  // ================================================================ temporadas
  /**
   * Cierra la temporada si ya terminó: historial con los inscriptos y lo que pagaron, y baja de esas inscripciones.
   * `forzar`: el admin la cierra a mano (solo si ya terminó).
   */
  async cerrarTemporada(tipo: 'pileta' | 'colonia', forzar: boolean) {
    const t = await this.ds.getRepository(Temporada).findOneBy({ tipo });
    if (!t) return null;
    const hoy = hoyISO();
    if (!temporadaTerminada(t.fin, hoy)) {
      if (forzar) throw new BadRequestException(`La temporada de ${tipo} termina el ${fechaAR(t.fin)}: se cierra sola al día siguiente`);
      return null;
    }
    const periodo = `${t.inicio.slice(0, 10)}_${t.fin.slice(0, 10)}`;
    const tipoHist = `temporada_${tipo}`;
    const activas = await this.ds.getRepository(Inscripcion).find({
      where: { servicio: tipo, activa: true },
      relations: { persona: true },
      order: { persona: { apellido: 'ASC', nombre: 'ASC' } },
    });
    const yaCerrada = await this.historiales.existe(tipoHist, periodo);
    if (yaCerrada && !activas.length) {
      if (t.abierta) await this.ds.getRepository(Temporada).update(t.id, { abierta: false });
      return null;
    }

    const pagos = activas.length
      ? await this.ds.getRepository(Pago).find({ where: { inscripcionId: In(activas.map((i) => i.id)), fecha: Between(t.inicio, t.fin) } })
      : [];
    const pagado = new Map<number, number>();
    for (const p of pagos) pagado.set(p.inscripcionId, (pagado.get(p.inscripcionId) ?? 0) + p.monto);
    const total = pagos.reduce((s, p) => s + p.monto, 0);
    const porPlan = new Map<string, number>();
    activas.forEach((i) => porPlan.set(detalleInscripcion(i), (porPlan.get(detalleInscripcion(i)) ?? 0) + 1));
    const nombre = tipo === 'pileta' ? 'Pileta' : 'Colonia de verano';
    const titulo = `${nombre} · temporada ${fechaAR(t.inicio)} al ${fechaAR(t.fin)}`;

    const h = await this.historiales.guardar({
      tipo: tipoHist, periodo, titulo, desde: t.inicio, hasta: t.fin, registros: activas.length,
      resumen: `${activas.length} inscriptos · ${pesosTexto(total)} recaudado`,
      reporte: {
        titulo,
        resumen: [
          `Inscriptos: ${activas.length}   ·   Recaudado en la temporada: ${pesosTexto(total)}   ·   Pagos registrados: ${pagos.length}`,
          `Por plan — ${[...porPlan].map(([p, n]) => `${p}: ${n}`).join('   ·   ') || 'sin inscriptos'}`,
        ],
        columnas: [{ titulo: 'Persona', ancho: 22 }, { titulo: 'DNI', ancho: 10 }, { titulo: 'Plan', ancho: 26 }, { titulo: 'Teléfono', ancho: 13 }, { titulo: 'Pagado', ancho: 11 }, { titulo: 'Último vencimiento', ancho: 13 }],
        secciones: [{ filas: activas.map((i) => [
          `${i.persona.apellido}, ${i.persona.nombre}`, i.persona.dni, detalleInscripcion(i), i.persona.telefono,
          exento(i.persona) ? 'Sin cargo' : pesosTexto(pagado.get(i.id) ?? 0), i.vence ? fechaAR(i.vence) : '—',
        ]) }],
      },
    });
    try {
      await this.ds.transaction(async (m) => {
        await m.getRepository(Inscripcion).update({ servicio: tipo, activa: true }, { activa: false });
        await m.getRepository(Temporada).update(t.id, { abierta: false });
      });
    } catch (e) {
      if (!yaCerrada) await h.deshacer();
      throw e;
    }
    this.log.log(`Temporada de ${tipo} cerrada (${periodo}): ${activas.length} inscripciones dadas de baja`);
    return { periodo, registros: activas.length };
  }

  // ================================================================ año
  private async ponerAlDiaAnios() {
    const anioActual = Number(hoyISO().slice(0, 4));
    const conf = await this.ds.getRepository(Config).findOneBy({ clave: 'cierre_anual' });
    const [{ primero }] = await this.ds.query(
      `SELECT LEAST(
         COALESCE((SELECT MIN(YEAR(fecha)) FROM pagos), 9999),
         COALESCE((SELECT MIN(YEAR(creada_en)) FROM inscripciones), 9999),
         COALESCE((SELECT MIN(YEAR(creada_en)) FROM solicitudes_profesor), 9999)) AS primero`,
    );
    const anios = aniosPorCerrar(anioActual, conf ? Number(conf.valor) : null, Number(primero) === 9999 ? null : Number(primero));
    for (const a of anios) {
      await this.cierreAnual(a);
      await this.ds.getRepository(Config).save({ clave: 'cierre_anual', valor: String(a) });
    }
    return anios;
  }

  /** Cierra un año: cinco historiales y limpieza del detalle. Cada parte es independiente y no se repite. */
  async cierreAnual(anio: number) {
    this.log.log(`Cierre anual ${anio}…`);
    await this.anualPagos(anio);
    await this.anualActividades(anio);
    await this.anualColegios(anio);
    await this.anualSolicitudes(anio);
    await this.anualPersonas(anio);
  }

  private async borrarArchivos(carpeta: string, nombres: (string | null | undefined)[]) {
    for (const n of nombres) if (n) await unlink(join(RAIZ_ARCHIVOS, carpeta, n)).catch(() => {});
  }

  /** Pagos y recaudación del año + comprobantes revisados. Después se borran (y sus fotos). */
  private async anualPagos(anio: number) {
    const periodo = String(anio);
    if (await this.historiales.existe('pagos', periodo)) return;
    const desde = `${anio}-01-01`;
    const hasta = `${anio}-12-31`;
    const pagos = await this.ds.getRepository(Pago).find({
      where: { fecha: Between(desde, hasta) },
      relations: { inscripcion: { persona: true, actividad: true } },
      order: { fecha: 'ASC', id: 'ASC' },
    });
    const comps = await this.ds.getRepository(Comprobante).find({ where: { fecha: Between(desde, hasta), estado: Not('pendiente') } });
    const total = pagos.reduce((s, p) => s + p.monto, 0);
    const suma = (clave: (p: Pago) => string) => {
      const m = new Map<string, number>();
      pagos.forEach((p) => m.set(clave(p), (m.get(clave(p)) ?? 0) + p.monto));
      return [...m].map(([k, v]) => `${k}: ${pesosTexto(v)}`).join('   ·   ');
    };
    const porMes = MESES.map((mes, i) => ({ mes, pagos: pagos.filter((p) => Number(p.fecha.slice(5, 7)) === i + 1) })).filter((x) => x.pagos.length);
    const h = await this.historiales.guardar({
      tipo: 'pagos', periodo, titulo: `Pagos y recaudación ${anio}`, desde, hasta, registros: pagos.length,
      resumen: `${pagos.length} pagos · ${pesosTexto(total)} recaudado`,
      reporte: {
        titulo: `Pagos y recaudación ${anio}`,
        resumen: [
          `Recaudado: ${pesosTexto(total)}   ·   Pagos: ${pagos.length}   ·   Comprobantes revisados: ${comps.length} (${comps.filter((c) => c.estado === 'aprobado').length} aprobados, ${comps.filter((c) => c.estado === 'rechazado').length} rechazados)`,
          `Por servicio — ${suma((p) => SERVICIO[p.inscripcion?.servicio] ?? '—') || 'sin pagos'}`,
          `Por medio — ${suma((p) => p.medio) || 'sin pagos'}`,
          `Por mes — ${porMes.map((x) => `${x.mes.slice(0, 3)}: ${pesosTexto(x.pagos.reduce((s, p) => s + p.monto, 0))}`).join('   ·   ')}`,
        ],
        columnas: [{ titulo: 'Fecha', ancho: 9 }, { titulo: 'Persona', ancho: 20 }, { titulo: 'DNI', ancho: 9 }, { titulo: 'Servicio', ancho: 24 }, { titulo: 'Medio', ancho: 11 }, { titulo: 'Monto', ancho: 10 }, { titulo: 'Registró', ancho: 17 }],
        secciones: porMes.map((x) => ({
          titulo: `${x.mes} ${anio} · ${pesosTexto(x.pagos.reduce((s, p) => s + p.monto, 0))}`,
          filas: x.pagos.map((p) => [fechaAR(p.fecha), p.inscripcion ? `${p.inscripcion.persona.apellido}, ${p.inscripcion.persona.nombre}` : '—', p.inscripcion?.persona.dni ?? '',
            p.inscripcion ? detalleInscripcion(p.inscripcion) : '', p.medio, pesosTexto(p.monto), p.registradoPor ?? '']),
        })),
      },
    });
    try {
      await this.ds.transaction(async (m) => {
        await m.getRepository(Pago).delete({ fecha: Between(desde, hasta) });
        await m.getRepository(Comprobante).delete({ fecha: Between(desde, hasta), estado: Not('pendiente') });
      });
    } catch (e) { await h.deshacer(); throw e; }
    await this.borrarArchivos('pagos', pagos.map((p) => p.comprobanteArchivo));
    await this.borrarArchivos('comprobantes', comps.map((c) => c.archivo));
  }

  /** Quiénes estuvieron en cada clase durante el año. Se borran las bajas (los activos siguen). */
  private async anualActividades(anio: number) {
    const periodo = String(anio);
    if (await this.historiales.existe('actividades', periodo)) return;
    const finAnio = `${anio + 1}-01-01`;
    const acts = await this.ds.getRepository(Actividad).find({ relations: { profesor: true, espacio: true }, order: { nombre: 'ASC' } });
    const ins = await this.ds.getRepository(Inscripcion).find({
      where: { servicio: 'actividad', creadaEn: LessThan(finAnio) },
      relations: { persona: true },
      order: { persona: { apellido: 'ASC', nombre: 'ASC' } },
    });
    // las bajas de años anteriores ya se informaron: solo entran activas o creadas en este año
    const delAnio = ins.filter((i) => i.activa || String(i.creadaEn).slice(0, 4) === periodo);
    const secciones = acts.map((a) => {
      const lista = delAnio.filter((i) => i.actividadId === a.id);
      return {
        titulo: `${a.nombre} · ${a.dias.join(', ')} ${String(a.horaDesde).slice(0, 5)} a ${String(a.horaHasta).slice(0, 5)} · ${a.espacio?.nombre ?? ''}${a.profesor ? ` · Prof. ${a.profesor.nombre} ${a.profesor.apellido}` : ''} · ${lista.length} alumnos${a.activa ? '' : ' (clase dada de baja)'}`,
        filas: lista.map((i) => [`${i.persona.apellido}, ${i.persona.nombre}`, i.persona.dni, i.persona.telefono, fechaAR(String(i.creadaEn)), i.activa ? 'Sigue' : 'Baja', exento(i.persona) ? 'Sin cargo' : i.pagoMes ? 'Pagó' : 'No pagó']),
      };
    }).filter((s) => s.filas.length);
    const h = await this.historiales.guardar({
      tipo: 'actividades', periodo, titulo: `Actividades ${anio}: alumnos por clase`, desde: `${anio}-01-01`, hasta: `${anio}-12-31`, registros: delAnio.length,
      resumen: `${secciones.length} clases · ${delAnio.length} inscripciones`,
      reporte: {
        titulo: `Actividades ${anio}: alumnos por clase`,
        resumen: [`Clases con alumnos: ${secciones.length}   ·   Inscripciones en el año: ${delAnio.length}   ·   Siguen activas: ${delAnio.filter((i) => i.activa).length}`],
        columnas: [{ titulo: 'Alumno', ancho: 26 }, { titulo: 'DNI', ancho: 11 }, { titulo: 'Teléfono', ancho: 15 }, { titulo: 'Alta', ancho: 11 }, { titulo: 'Situación', ancho: 10 }, { titulo: 'Último mes', ancho: 11 }],
        secciones,
      },
    });
    try {
      await this.ds.getRepository(Inscripcion).delete({ servicio: 'actividad', activa: false, creadaEn: LessThan(finAnio) });
    } catch (e) { await h.deshacer(); throw e; }
  }

  /** Colegios con convenio del año y sus alumnos. Se borran los ya aprobados o rechazados. */
  private async anualColegios(anio: number) {
    const periodo = String(anio);
    if (await this.historiales.existe('colegios', periodo)) return;
    const cerrados = (await this.ds.getRepository(Colegio).find({ where: { estado: In(['aprobado', 'rechazado']) }, relations: { alumnos: true }, order: { nombre: 'ASC' } }))
      .filter((c) => (c.aprobadoEn ?? c.enviadoEn ?? `${anio}`).slice(0, 4) <= periodo);
    const alumnos = cerrados.reduce((s, c) => s + c.alumnos.length, 0);
    const h = await this.historiales.guardar({
      tipo: 'colegios', periodo, titulo: `Colegios con convenio ${anio}`, desde: `${anio}-01-01`, hasta: `${anio}-12-31`, registros: alumnos,
      resumen: `${cerrados.length} colegios · ${alumnos} alumnos`,
      reporte: {
        titulo: `Colegios con convenio ${anio}`,
        resumen: [`Colegios: ${cerrados.length} (${cerrados.filter((c) => c.estado === 'aprobado').length} aprobados)   ·   Alumnos: ${alumnos}`],
        columnas: [{ titulo: 'Alumno', ancho: 34 }, { titulo: 'DNI', ancho: 14 }, { titulo: 'Fecha de nacimiento', ancho: 16 }],
        secciones: cerrados.map((c) => ({
          titulo: `${c.nombre} · ${c.codigo} · ${c.estado === 'aprobado' ? `Aprobado ${c.aprobadoEn ? fechaAR(c.aprobadoEn) : ''}` : 'Rechazado'}${c.contacto ? ` · ${c.contacto}` : ''} · ${c.alumnos.length} alumnos`,
          filas: [...c.alumnos].sort((a, b) => a.apellido.localeCompare(b.apellido)).map((a) => [`${a.apellido}, ${a.nombre}`, a.dni, a.fechaNacimiento ? fechaAR(a.fechaNacimiento) : '—']),
        })),
      },
    });
    try {
      if (cerrados.length) await this.ds.getRepository(Colegio).delete({ id: In(cerrados.map((c) => c.id)) });
    } catch (e) { await h.deshacer(); throw e; }
    await this.borrarArchivos('colegios', cerrados.map((c) => c.comprobante));
  }

  /** Pedidos de los profes respondidos en el año. Se borran (los pendientes quedan). */
  private async anualSolicitudes(anio: number) {
    const periodo = String(anio);
    if (await this.historiales.existe('pedidos_profes', periodo)) return;
    const finAnio = `${anio + 1}-01-01`;
    const lista = await this.ds.getRepository(Solicitud).find({
      where: { estado: Not('pendiente'), creadaEn: LessThan(finAnio) },
      relations: { profesor: true, actividad: true },
      order: { creadaEn: 'ASC' },
    });
    const h = await this.historiales.guardar({
      tipo: 'pedidos_profes', periodo, titulo: `Pedidos de los profes ${anio}`, desde: `${anio}-01-01`, hasta: `${anio}-12-31`, registros: lista.length,
      resumen: `${lista.length} pedidos respondidos`,
      reporte: {
        titulo: `Pedidos de los profes ${anio}`,
        resumen: [`Pedidos respondidos: ${lista.length}   ·   Aprobados: ${lista.filter((s) => s.estado === 'aprobada').length}   ·   Rechazados: ${lista.filter((s) => s.estado === 'rechazada').length}`],
        columnas: [{ titulo: 'Fecha', ancho: 9 }, { titulo: 'Profe', ancho: 18 }, { titulo: 'Tipo', ancho: 12 }, { titulo: 'Detalle', ancho: 46 }, { titulo: 'Respuesta', ancho: 10 }],
        secciones: [{ filas: lista.map((s) => [fechaAR(String(s.creadaEn)), `${s.profesor.nombre} ${s.profesor.apellido}`, s.tipo === 'cambio' ? 'Cambio de horario' : 'Nuevo horario', s.detalle, s.estado === 'aprobada' ? 'Aprobado' : 'Rechazado']) }],
      },
    });
    try {
      if (lista.length) await this.ds.getRepository(Solicitud).delete({ id: In(lista.map((s) => s.id)) });
    } catch (e) { await h.deshacer(); throw e; }
  }

  /**
   * Personas sin ninguna inscripción activa al terminar el año (no volvieron): quedan en el historial y se borran,
   * con su cuenta, carnet y archivos. Si vuelven, se las inscribe de nuevo.
   */
  private async anualPersonas(anio: number) {
    const periodo = String(anio);
    if (await this.historiales.existe('personas_inactivas', periodo)) return;
    const finAnio = `${anio + 1}-01-01`;
    const ids: { id: number }[] = await this.ds.query(
      `SELECT p.id FROM personas p
       WHERE p.creada_en < ?
         AND NOT EXISTS (SELECT 1 FROM inscripciones i WHERE i.persona_id = p.id AND (i.activa = 1 OR i.creada_en >= ?))
         AND NOT EXISTS (SELECT 1 FROM comprobantes c JOIN inscripciones i2 ON i2.id = c.inscripcion_id WHERE i2.persona_id = p.id AND c.estado = 'pendiente')`,
      [finAnio, finAnio],
    );
    const personas = ids.length
      ? await this.ds.getRepository(Persona).find({ where: { id: In(ids.map((r) => Number(r.id))) }, relations: { inscripciones: { actividad: true } }, order: { apellido: 'ASC', nombre: 'ASC' } })
      : [];
    const h = await this.historiales.guardar({
      tipo: 'personas_inactivas', periodo, titulo: `Personas que no siguieron (${anio})`, desde: `${anio}-01-01`, hasta: `${anio}-12-31`, registros: personas.length,
      resumen: `${personas.length} personas sin inscripción activa`,
      reporte: {
        titulo: `Personas que no siguieron (${anio})`,
        resumen: [`Personas sin ninguna inscripción activa al cerrar el año: ${personas.length}. Se quitaron del sistema; si vuelven, se las inscribe de nuevo.`],
        columnas: [{ titulo: 'Persona', ancho: 24 }, { titulo: 'DNI', ancho: 10 }, { titulo: 'Teléfono', ancho: 13 }, { titulo: 'Obra social', ancho: 15 }, { titulo: 'Alta', ancho: 10 }, { titulo: 'Último servicio', ancho: 28 }],
        secciones: [{ filas: personas.map((p) => {
          const ultima = [...p.inscripciones].sort((a, b) => String(b.creadaEn).localeCompare(String(a.creadaEn)))[0];
          return [`${p.apellido}, ${p.nombre}`, p.dni, p.telefono, p.obraSocial ?? '', fechaAR(String(p.creadaEn)), ultima ? detalleInscripcion(ultima) : '—'];
        }) }],
      },
    });
    try {
      // las cuentas, carnets, inscripciones, pagos y comprobantes se borran en cascada (claves foráneas)
      for (let i = 0; i < personas.length; i += 500) {
        const tanda = personas.slice(i, i + 500).map((p) => p.id);
        await this.ds.getRepository(Persona).delete({ id: In(tanda) });
      }
    } catch (e) { await h.deshacer(); throw e; }
    await this.borrarArchivos('certificados', personas.map((p) => p.certificadoArchivo));
    await this.borrarArchivos('descuentos', personas.flatMap((p) => p.inscripciones.map((i) => i.descuentoArchivo)));
  }
}
