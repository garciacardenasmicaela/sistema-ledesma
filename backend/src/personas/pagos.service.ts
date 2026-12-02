import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { CatalogoService } from '../catalogo/catalogo.service';
import { hoyISO, sumarMes } from '../common/fechas';
import { Comprobante, Config, Inscripcion, Pago, Persona } from '../entidades';
import { detalleInscripcion, estadoInscripcion, exento } from './estado';
import { calcularVencimiento } from './reglas';
import { cteEstados } from './consulta';
import { FiltroPagosDto } from './dto';

@Injectable()
export class PagosService {
  constructor(private readonly ds: DataSource, private readonly catalogo: CatalogoService) {}

  private async inscripcion(id: number, m?: EntityManager, bloquear = false) {
    const repo = (m ?? this.ds.manager).getRepository(Inscripcion);
    // con bloqueo: se toma la fila primero (sin relaciones, MariaDB no bloquea con LEFT JOIN) y después se completa
    if (bloquear) await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    const i = await repo.findOne({ where: { id }, relations: { persona: true, actividad: true } });
    if (!i) throw new NotFoundException('No se encontró la inscripción');
    if (!i.activa) throw new BadRequestException('La inscripción está dada de baja');
    return i;
  }

  // ---------------------------------------------------------------- actividades (talonario)
  /** Compatibilidad: marcar desde una inscripción marca la cuota básica de esa persona. */
  async marcarPagoMes(inscripcionId: number, pago: boolean, quien = 'Administración') {
    const i = await this.ds.getRepository(Inscripcion).findOneBy({ id: inscripcionId });
    if (!i) throw new NotFoundException('No se encontró la inscripción');
    const r = await this.marcarCuota(i.personaId, pago, quien);
    return { id: i.id, pagoMes: pago, estado: r.estado };
  }

  /**
   * Cuota básica mensual de la persona (la pagan todos, incluye sus actividades; pileta y colonia van aparte).
   * "Pagó" registra el cobro del mes (cuenta en la recaudación); volver a "No pagó" lo anula.
   */
  async marcarCuota(personaId: number, pago: boolean, quien = 'Administración', medio = 'Efectivo', m?: EntityManager) {
    const trabajo = async (tx: EntityManager) => {
      // fila bloqueada: dos clics seguidos no registran dos cobros
      const p = await tx.getRepository(Persona).findOne({ where: { id: personaId }, lock: { mode: 'pessimistic_write' } });
      if (!p) throw new NotFoundException('No se encontró la persona');
      if (exento(p)) throw new BadRequestException('Tiene carnet sin cargo: no paga la cuota');
      const activas = (await tx.getRepository(Inscripcion).find({ where: { personaId: p.id, activa: true } })).sort((a, b) => a.id - b.id);
      if (!activas.length) throw new BadRequestException('No tiene ninguna inscripción activa');
      if (pago && !p.cuotaMes) {
        const total = CatalogoService.cuotaBasica(activas, false, await this.catalogo.precios()).total;
        if (total > 0) {
          // el pago queda asociado a su primera inscripción (preferentemente una actividad)
          const base = activas.find((i) => i.servicio === 'actividad') ?? activas[0];
          await tx.getRepository(Pago).save({
            inscripcionId: base.id, fecha: hoyISO(), monto: total, medio: `${medio} (cuota)`.slice(0, 30), comprobanteArchivo: null, registradoPor: quien,
          });
        }
      } else if (!pago && p.cuotaMes) {
        await tx.createQueryBuilder().delete().from(Pago)
          .where('inscripcion_id IN (:...ids) AND fecha >= :desde AND (medio LIKE :c OR medio LIKE :t)', {
            ids: activas.map((i) => i.id), desde: `${hoyISO().slice(0, 7)}-01`, c: '%(cuota)%', t: '%talonario%',
          })
          .execute();
      }
      await tx.getRepository(Persona).update(p.id, { cuotaMes: pago });
      // las actividades reflejan la cuota (talonario)
      await tx.getRepository(Inscripcion).update({ personaId: p.id, servicio: 'actividad', activa: true }, { pagoMes: pago });
      return { personaId: p.id, cuotaMes: pago, estado: pago ? 'pago' : 'nopago' };
    };
    return m ? trabajo(m) : this.ds.transaction(trabajo);
  }

  async nuevoMes(anotarMes = true) {
    const r = await this.ds.getRepository(Inscripcion).update({ servicio: 'actividad', activa: true }, { pagoMes: false });
    // cuota básica: todos vuelven a "No pagó el mes"
    await this.ds.getRepository(Persona).update({ cuotaMes: true }, { cuotaMes: false });
    // si lo hace el admin a mano, se anota el mes para que la tarea automática no lo repita
    if (anotarMes) await this.ds.getRepository(Config).save({ clave: 'talonario_mes', valor: hoyISO().slice(0, 7) });
    return { actualizadas: r.affected ?? 0 };
  }

  // ---------------------------------------------------------------- pileta y colonia
  /** Registra el pago y calcula el vencimiento nuevo. */
  async registrarPago(
    inscripcionId: number,
    datos: { monto: number; medio?: string; fecha?: string; archivo?: string | null; quien: string },
    m?: EntityManager,
  ) {
    const trabajo = async (tx: EntityManager) => {
      // bloqueada: dos pagos simultáneos no pueden calcular el vencimiento desde la misma fecha
      const i = await this.inscripcion(inscripcionId, tx, true);
      if (i.servicio === 'actividad') throw new BadRequestException('Las actividades se marcan con "Pagó / No pagó"');
      if (exento(i.persona)) throw new BadRequestException('Esta persona tiene carnet sin cargo');
      const hoy = hoyISO();
      const temporada = i.servicio === 'colonia' || i.plan?.endsWith('t') ? await this.catalogo.temporada(i.servicio === 'colonia' ? 'colonia' : 'pileta') : null;
      const vence = calcularVencimiento(i, hoy, temporada?.fin ?? null);
      await tx.getRepository(Pago).save({
        inscripcionId: i.id, fecha: (datos.fecha ?? hoy).slice(0, 10), monto: datos.monto, medio: datos.medio ?? 'Transferencia',
        comprobanteArchivo: datos.archivo ?? null, registradoPor: datos.quien,
      });
      await tx.getRepository(Inscripcion).update(i.id, { estadoPago: 'ok', vence, importe: datos.monto });
      // si había comprobantes esperando, quedan aprobados con este pago
      await tx.getRepository(Comprobante).update({ inscripcionId: i.id, estado: 'pendiente' }, { estado: 'aprobado' });
      return { id: i.id, vence };
    };
    return m ? trabajo(m) : this.ds.transaction(trabajo);
  }

  async archivoPago(pagoId: number) {
    return (await this.ds.getRepository(Pago).findOneBy({ id: pagoId }))?.comprobanteArchivo ?? null;
  }

  /** Cantidad de inscripciones en cada pestaña de Pagos (todo en la base, una sola consulta). */
  async resumen() {
    const cte = cteEstados(hoyISO());
    const [filas, [cuota]]: [{ est: string; servicio: string; n: string }[], { debe: string; pago: string }[]] = await Promise.all([
      this.ds.query(`${cte.sql} SELECT est, servicio, COUNT(*) AS n FROM ie GROUP BY est, servicio`, cte.params),
      // cuota básica: personas (no inscripciones) que pagan
      this.ds.query(`SELECT COALESCE(SUM(p.cuota_mes = 0), 0) AS debe, COALESCE(SUM(p.cuota_mes = 1), 0) AS pago FROM personas p
        WHERE p.discapacidad = 0 AND p.autorizada_director = 0 AND EXISTS (SELECT 1 FROM inscripciones i WHERE i.persona_id = p.id AND i.activa = 1)`),
    ]);
    const n = (est: string) => filas.filter((f) => f.est === est && f.servicio !== 'actividad').reduce((s, f) => s + Number(f.n), 0);
    return { talonario: Number(cuota.debe), pagaron: Number(cuota.pago), proximo: n('proximo'), vencido: n('vencido'), pendiente: n('pendiente'), aldia: n('aldia') };
  }

  /**
   * Una pestaña de Pagos, filtrada y paginada en la base.
   *  - talonario: actividades (filtro pagó / no pagó y por actividad), ordenado por apellido.
   *  - proximo / vencido / pendiente / aldia: pileta y colonia en ese estado, por vencimiento.
   */
  async pagina(f: FiltroPagosDto) {
    const cte = cteEstados(hoyISO());
    const donde: string[] = [];
    const params: unknown[] = [...cte.params];
    if (f.tab === 'talonario') {
      // cuota básica: una fila por persona (su primera inscripción activa), sin las que no pagan
      donde.push("ie.est <> 'exento'", 'ie.id = (SELECT MIN(i2.id) FROM inscripciones i2 WHERE i2.persona_id = ie.persona_id AND i2.activa = 1)');
      if (f.pagoMes) { donde.push('p.cuota_mes = ?'); params.push(f.pagoMes === 'pago' ? 1 : 0); }
      if (f.actividadId) { donde.push('EXISTS (SELECT 1 FROM inscripciones i3 WHERE i3.persona_id = ie.persona_id AND i3.activa = 1 AND i3.actividad_id = ?)'); params.push(f.actividadId); }
    } else {
      donde.push("ie.servicio <> 'actividad'", 'ie.est = ?');
      params.push(f.tab);
    }
    const q = (f.q ?? '').trim().replace(/\./g, '');
    if (q) {
      const dig = q.replace(/\D/g, '');
      if (dig && dig.length === q.length) { donde.push('p.dni LIKE ?'); params.push(`${dig}%`); }
      else for (const palabra of q.split(/\s+/).slice(0, 5)) { donde.push('(p.apellido LIKE ? OR p.nombre LIKE ?)'); params.push(`%${palabra}%`, `%${palabra}%`); }
    }
    const desde = `${cte.sql} SELECT {campos} FROM ie JOIN inscripciones i ON i.id = ie.id JOIN personas p ON p.id = ie.persona_id WHERE ${donde.join(' AND ')}`;
    const orden = f.tab === 'talonario' ? 'p.apellido, p.nombre, ie.id' : 'ie.vence IS NULL, ie.vence, p.apellido, ie.id';
    const porPagina = Math.min(Math.max(f.porPagina ?? 25, 1), 200);
    const pagina = Math.max(f.pagina ?? 1, 1);
    const [[{ total }], ids] = await Promise.all([
      this.ds.query(desde.replace('{campos}', 'COUNT(*) AS total'), params),
      this.ds.query(`${desde.replace('{campos}', 'ie.id')} ORDER BY ${orden} LIMIT ? OFFSET ?`, [...params, porPagina, (pagina - 1) * porPagina]),
    ]);
    const orden_ids: number[] = ids.map((r: { id: number }) => Number(r.id));
    const [lista, precios] = await Promise.all([
      orden_ids.length ? this.ds.getRepository(Inscripcion).find({ where: { id: In(orden_ids) }, relations: { persona: true, actividad: true } }) : Promise.resolve([]),
      this.catalogo.precios(),
    ]);
    const porId = new Map(lista.map((i) => [i.id, i]));
    let items = orden_ids.flatMap((id) => {
      const i = porId.get(id);
      return i ? [this.fila(i, precios)] : [];
    });
    if (f.tab === 'talonario' && items.length) {
      // la fila muestra la cuota básica de la persona y todo lo que hace
      const todas = await this.ds.getRepository(Inscripcion).find({ where: { personaId: In(items.map((x) => x.personaId)), activa: true }, relations: { actividad: true } });
      items = items.map((x) => {
        const suyas = todas.filter((i) => i.personaId === x.personaId);
        const persona = porId.get(x.inscripcionId)!.persona;
        return {
          ...x, servicio: 'actividad' as const, detalle: suyas.map((i) => detalleInscripcion(i)).join(' · '),
          total: CatalogoService.cuotaBasica(suyas, false, precios).total, pagoMes: persona.cuotaMes, estado: persona.cuotaMes ? 'pago' as const : 'nopago' as const,
        };
      });
    }
    return { items, total: Number(total), pagina, porPagina };
  }

  private fila(i: Inscripcion, precios: Record<string, number>) {
    return {
      inscripcionId: i.id, personaId: i.personaId, dni: i.persona.dni, apellido: i.persona.apellido, nombre: i.persona.nombre, telefono: i.persona.telefono,
      servicio: i.servicio, actividadId: i.actividadId, detalle: detalleInscripcion(i), estado: estadoInscripcion(i, exento(i.persona)),
      total: CatalogoService.importe(i, exento(i.persona), precios).total, vence: i.vence, pagoMes: i.pagoMes, descuento: i.descuento,
    };
  }

  // ---------------------------------------------------------------- comprobantes
  async comprobantes(estado?: string) {
    const [lista, precios] = await Promise.all([
      this.ds.getRepository(Comprobante).find({
        where: estado ? { estado: estado as Comprobante['estado'] } : {},
        relations: { inscripcion: { persona: true, actividad: true } },
        order: { creadoEn: 'DESC', id: 'DESC' },
        // los pendientes se ven todos; el historial, los últimos 300
        take: estado === 'pendiente' ? undefined : 300,
      }),
      this.catalogo.precios(),
    ]);
    return lista.map((c) => ({
      id: c.id,
      monto: c.monto,
      fecha: c.fecha,
      estado: c.estado,
      motivo: c.motivo,
      esPdf: c.archivo.toLowerCase().endsWith('.pdf'),
      inscripcionId: c.inscripcionId,
      detalle: detalleInscripcion(c.inscripcion),
      corresponde: CatalogoService.importe(c.inscripcion, exento(c.inscripcion.persona), precios).total,
      persona: { id: c.inscripcion.persona.id, dni: c.inscripcion.persona.dni, apellido: c.inscripcion.persona.apellido, nombre: c.inscripcion.persona.nombre },
    }));
  }

  async aprobar(id: number, quien: string) {
    return this.ds.transaction(async (m) => {
      // bloqueado: si dos personas aprueban a la vez, solo una registra el pago
      const c = await m.getRepository(Comprobante).findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!c) throw new NotFoundException('No existe el comprobante');
      if (c.estado !== 'pendiente') throw new BadRequestException('Ese comprobante ya fue revisado');
      const r = await this.registrarPago(c.inscripcionId, { monto: c.monto, medio: 'Transferencia', fecha: c.fecha, archivo: null, quien }, m);
      await m.getRepository(Comprobante).update(c.id, { estado: 'aprobado' });
      return r;
    });
  }

  async rechazar(id: number, motivo: string, mensaje?: string) {
    // actualización condicional: si ya lo revisó otra persona, no se pisa
    const r = await this.ds.getRepository(Comprobante).update({ id, estado: 'pendiente' }, { estado: 'rechazado', motivo, mensaje: mensaje || null });
    if (!r.affected) {
      if (!(await this.ds.getRepository(Comprobante).existsBy({ id }))) throw new NotFoundException('No existe el comprobante');
      throw new BadRequestException('Ese comprobante ya fue revisado');
    }
    return { ok: true };
  }

  async archivoComprobante(id: number, personaId?: number | null) {
    const c = await this.ds.getRepository(Comprobante).findOne({ where: { id }, relations: { inscripcion: true } });
    if (!c) throw new NotFoundException('No existe el comprobante');
    if (personaId != null && c.inscripcion.personaId !== personaId) throw new ForbiddenException();
    return c.archivo;
  }

  /** La persona sube el comprobante desde su cuenta. */
  async subir(personaId: number, datos: { inscripcionId: number; monto: number; fecha: string }, archivo: string) {
    const i = await this.inscripcion(datos.inscripcionId);
    if (i.personaId !== personaId) throw new ForbiddenException('Esa inscripción no es tuya');
    if (i.servicio === 'actividad') throw new BadRequestException('La cuota de actividades se paga en el complejo');
    const p = await this.ds.getRepository(Persona).findOneBy({ id: personaId });
    if (exento(p)) throw new BadRequestException('Tu carnet es sin cargo: no tenés que pagar');
    if (datos.fecha.slice(0, 10) > hoyISO()) throw new BadRequestException('La fecha del pago no puede ser futura');
    if (await this.ds.getRepository(Comprobante).existsBy({ inscripcionId: i.id, estado: 'pendiente' })) {
      throw new BadRequestException('Ya enviaste un comprobante que está en revisión. Esperá la respuesta antes de mandar otro.');
    }
    const c = await this.ds.getRepository(Comprobante).save({ inscripcionId: i.id, monto: datos.monto, fecha: datos.fecha.slice(0, 10), archivo });
    return { id: c.id };
  }

  async misComprobantes(personaId: number) {
    const lista = await this.ds.getRepository(Comprobante).find({
      where: { inscripcion: { personaId } },
      relations: { inscripcion: true },
      order: { id: 'DESC' },
    });
    return lista.map((c) => ({ id: c.id, inscripcionId: c.inscripcionId, monto: c.monto, fecha: c.fecha, estado: c.estado, motivo: c.motivo, mensaje: c.mensaje }));
  }
}
