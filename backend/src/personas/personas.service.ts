import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { DataSource, EntityManager, In } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { CatalogoService, clavePct, nombrePlan, TablaPrecios } from '../catalogo/catalogo.service';
import { PagosService } from './pagos.service';
import { edad, hhmm, hoyISO } from '../common/fechas';
import { cteEstados, enTandas } from './consulta';
import { validarCupoActividad, validarCupoColonia } from './reglas';
import { Actividad, Carnet, Comprobante, Inscripcion, Persona, Temporada } from '../entidades';
import { ActualizarPersonaDto, AgregarInscripcionDto, CrearPersonaDto, FiltroPersonasDto } from './dto';
import { detalleInscripcion, estadoInscripcion, estadoPersona, exento, HABILITADOS } from './estado';

export const nuevoToken = () => randomBytes(12).toString('base64url'); // 16 caracteres
interface FilaResumen {
  id: number; dni: string; apellido: string; nombre: string; telefono: string; obra_social: string | null; fecha_nacimiento: string;
  discapacidad: number; autorizada_director: number; cuota_mes: number; creada_en: string; token: string | null;
  iid: number | null; servicio: Inscripcion['servicio']; actividad_id: number | null; plan: string | null; hermanos: number; descuento: string;
  pago_mes: number; estado_pago: Inscripcion['estadoPago']; vence: string | null; actividad: string | null;
}

const lineas = (t?: string | null) => (t ?? '').split('\n').map((x) => x.trim()).filter(Boolean);

@Injectable()
export class PersonasService {
  constructor(
    private readonly ds: DataSource,
    private readonly auth: AuthService,
    private readonly catalogo: CatalogoService,
    private readonly pagos: PagosService,
  ) {}

  // ================================================================ listado
  /**
   * Listado de personas con su estado de pago.
   * Filtra, cuenta y pagina en la base de datos: solo se traen a memoria las personas de la página pedida.
   * Sin `pagina` devuelve la lista completa filtrada (para exportaciones e impresiones).
   */
  async listar(f: FiltroPersonasDto = {}) {
    return this.consultar(f, false);
  }

  private listarIds(f: FiltroPersonasDto) {
    return this.consultar(f, true) as Promise<number[]>;
  }

  private async consultar(f: FiltroPersonasDto, soloIds: boolean) {
    const hoy = hoyISO();
    const cte = cteEstados(hoy);
    const donde: string[] = ['1 = 1'];
    const params: unknown[] = [...cte.params];

    const q = (f.q ?? '').trim().replace(/\./g, '');
    if (q) {
      const dig = q.replace(/\D/g, '');
      if (dig && dig.length === q.length) {
        donde.push('p.dni LIKE ?');
        params.push(`${dig}%`);
      } else {
        // cada palabra tiene que aparecer en el apellido o en el nombre (la intercalación ignora mayúsculas y acentos)
        for (const palabra of q.split(/\s+/).slice(0, 5)) {
          donde.push('(p.apellido LIKE ? OR p.nombre LIKE ?)');
          params.push(`%${palabra}%`, `%${palabra}%`);
        }
      }
    }
    if (f.servicio) {
      donde.push('EXISTS (SELECT 1 FROM inscripciones s WHERE s.persona_id = p.id AND s.activa = 1 AND s.servicio = ?)');
      params.push(f.servicio);
    }
    if (f.estado) {
      donde.push(`COALESCE(pe.estado, 'pendiente') = ?`);
      params.push(f.estado);
    }
    if (f.habilitados) donde.push(`pe.estado IN (${cte.habilitados})`);

    // el cálculo de estados (que recorre todas las inscripciones) solo se usa si se filtra por estado
    const conEstado = !!(f.estado || f.habilitados);
    if (!conEstado) params.splice(0, cte.params.length);
    const desde = conEstado ? `${cte.sql} SELECT {campos} FROM personas p LEFT JOIN pe ON pe.persona_id = p.id` : 'SELECT {campos} FROM personas p';
    const base = `${desde.replace('{campos}', 'p.id')} WHERE ${donde.join(' AND ')}`;
    const orden = f.orden === 'apellido' ? 'p.apellido, p.nombre, p.id' : 'p.id DESC';

    if (soloIds) return (await this.ds.query(`${base} ORDER BY ${orden}`, params)).map((r: { id: number }) => Number(r.id)) as number[];
    if (!f.pagina) {
      const ids = (await this.ds.query(`${base} ORDER BY ${orden}`, params)).map((r: { id: number }) => Number(r.id));
      return this.resumenes(ids);
    }

    const porPagina = Math.min(Math.max(f.porPagina ?? 25, 1), 200);
    const pagina = Math.max(f.pagina, 1);
    const [{ total }] = await this.ds.query(`${desde.replace('{campos}', 'COUNT(*) AS total')} WHERE ${donde.join(' AND ')}`, params);
    const ids = (await this.ds.query(`${base} ORDER BY ${orden} LIMIT ? OFFSET ?`, [...params, porPagina, (pagina - 1) * porPagina]))
      .map((r: { id: number }) => Number(r.id));
    return { items: await this.resumenes(ids), total: Number(total), pagina, porPagina };
  }

  /**
   * Exporta el listado a CSV escribiendo de a tandas de 500 personas: la memoria no crece con la cantidad.
   * Abre bien en Excel (separado por ; y con BOM para los acentos).
   */
  async exportarCsv(f: FiltroPersonasDto, escribir: (texto: string) => Promise<void>) {
    const ids = await this.idsFiltrados(f);
    const celda = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    await escribir('\uFEFF' + ['DNI', 'Apellido', 'Nombre', 'Servicio', 'Detalle', 'Teléfono', 'Obra social', 'Vence', 'Estado'].map(celda).join(';') + '\r\n');
    const TEXTO: Record<string, string> = { aldia: 'Al día', proximo: 'Vence pronto', vencido: 'Vencido', pendiente: 'Pago pendiente', pago: 'Pagó el mes', nopago: 'No pagó el mes', exento: 'Sin cargo' };
    const SERV: Record<string, string> = { actividad: 'Actividad', pileta: 'Pileta', colonia: 'Colonia' };
    for (const tanda of enTandas(ids, 500)) {
      const filas = (await this.resumenes(tanda)).map((p) =>
        [p.dni, p.apellido, p.nombre, p.servicio ? SERV[p.servicio] : '', p.detalle, p.telefono, p.obraSocial ?? '', p.vence ? p.vence.split('-').reverse().join('/') : '', TEXTO[p.estado] ?? p.estado]
          .map(celda).join(';'));
      if (filas.length) await escribir(filas.join('\r\n') + '\r\n');
    }
  }

  /** Ids que cumplen el filtro, sin paginar (para exportar). */
  private async idsFiltrados(f: FiltroPersonasDto): Promise<number[]> {
    const r = (await this.listarIds({ ...f, pagina: undefined }));
    return r;
  }

  /**
   * Arma el resumen de varias personas con UNA consulta liviana (sin hidratar entidades),
   * respetando el orden de los ids recibidos.
   */
  async resumenes(ids: number[]) {
    if (!ids.length) return [];
    const precios = await this.catalogo.precios();
    const porId = new Map<number, Persona>();
    for (const tanda of enTandas(ids)) {
      const filas: FilaResumen[] = await this.ds.query(
        `SELECT p.id, p.dni, p.apellido, p.nombre, p.telefono, p.obra_social, p.fecha_nacimiento, p.discapacidad, p.autorizada_director, p.cuota_mes, p.creada_en,
                c.token,
                i.id AS iid, i.servicio, i.actividad_id, i.plan, i.hermanos, i.descuento, i.pago_mes, i.estado_pago, i.vence,
                a.nombre AS actividad
         FROM personas p
         LEFT JOIN carnets c ON c.persona_id = p.id AND c.activo = 1
         LEFT JOIN inscripciones i ON i.persona_id = p.id AND i.activa = 1
         LEFT JOIN actividades a ON a.id = i.actividad_id
         WHERE p.id IN (?)
         ORDER BY p.id, i.id`,
        [tanda],
      );
      for (const r of filas) {
        let p = porId.get(Number(r.id));
        if (!p) {
          p = {
            id: Number(r.id), dni: r.dni, apellido: r.apellido, nombre: r.nombre, telefono: r.telefono, obraSocial: r.obra_social,
            fechaNacimiento: r.fecha_nacimiento, discapacidad: !!Number(r.discapacidad), autorizadaDirector: !!Number(r.autorizada_director), cuotaMes: !!Number(r.cuota_mes), creadaEn: r.creada_en, inscripciones: [],
            token: r.token ?? null,
          } as unknown as Persona;
          porId.set(p.id, p);
        }
        if (r.iid != null) {
          p.inscripciones.push({
            id: Number(r.iid), activa: true, servicio: r.servicio, actividadId: r.actividad_id, plan: r.plan, hermanos: Number(r.hermanos),
            descuento: r.descuento, pagoMes: !!Number(r.pago_mes), estadoPago: r.estado_pago, vence: r.vence,
            actividad: r.actividad ? { nombre: r.actividad } : null,
          } as unknown as Inscripcion);
        }
      }
    }
    return ids.filter((id) => porId.has(id)).map((id) => {
      const p = porId.get(id)! as Persona & { token: string | null };
      return this.resumen(p, precios, p.token);
    });
  }

  /** Estado de una sola persona (para los avisos de su cuenta) sin cargar a nadie más. */
  async estadoDe(personaId: number) {
    const [r] = await this.resumenes([personaId]);
    return r ?? null;
  }

  resumen(p: Persona, precios: TablaPrecios, token: string | null) {
    const inscripciones = (p.inscripciones ?? [])
      .filter((i) => i.activa)
      .sort((a, b) => a.id - b.id)
      .map((i) => ({
        id: i.id,
        servicio: i.servicio,
        detalle: detalleInscripcion(i),
        estado: estadoInscripcion(i, exento(p)),
        vence: i.vence,
        pagoMes: i.pagoMes,
        actividadId: i.actividadId,
        total: CatalogoService.importe(i, exento(p), precios).total,
      }));
    const { estado, habilitado } = estadoPersona(inscripciones.map((i) => i.estado), { exento: exento(p), cuotaMes: !!p.cuotaMes });
    const cuota = CatalogoService.cuotaBasica((p.inscripciones ?? []).filter((i) => i.activa), exento(p), precios);
    const principal = inscripciones[0];
    return {
      id: p.id,
      dni: p.dni,
      apellido: p.apellido,
      nombre: p.nombre,
      telefono: p.telefono,
      obraSocial: p.obraSocial,
      fechaNacimiento: p.fechaNacimiento,
      discapacidad: p.discapacidad,
      autorizadaDirector: !!p.autorizadaDirector,
      /** cuota básica mensual: si la pagó este mes y cuánto es */
      cuotaMes: !!p.cuotaMes,
      cuotaTotal: cuota.total,
      cuotaPct: cuota.pct,
      estado,
      habilitado,
      servicio: principal?.servicio ?? null,
      detalle: inscripciones.map((i) => i.detalle).join(', ') || 'Sin inscripción',
      vence: principal?.vence ?? null,
      carnetToken: token,
      creadaEn: p.creadaEn,
      inscripciones,
    };
  }

  /** Para la inscripción: si el DNI ya está, se le agrega el servicio en vez de cargarla de nuevo. */
  async porDni(dni: string) {
    const p = await this.ds.getRepository(Persona).findOne({
      where: { dni: dni.replace(/\D/g, '') }, relations: { inscripciones: { actividad: true } },
    });
    if (!p) return { existe: false };
    const activas = p.inscripciones.filter((i) => i.activa);
    const cuota = CatalogoService.cuotaBasica(activas, exento(p), await this.catalogo.precios());
    return {
      existe: true, id: p.id, dni: p.dni, apellido: p.apellido, nombre: p.nombre, telefono: p.telefono,
      discapacidad: p.discapacidad, autorizadaDirector: p.autorizadaDirector, exento: exento(p), cuotaMes: p.cuotaMes, cuotaTotal: cuota.total,
      inscripciones: activas.map((i) => ({ servicio: i.servicio, actividadId: i.actividadId, detalle: detalleInscripcion(i) })),
    };
  }

  // ================================================================ ficha
  async detalle(id: number) {
    const p = await this.ds.getRepository(Persona).findOne({
      where: { id },
      relations: { inscripciones: { actividad: { espacio: true, profesor: true }, pagos: true } },
    });
    if (!p) throw new NotFoundException('No se encontró la persona');
    const [precios, carnet] = await Promise.all([
      this.catalogo.precios(),
      this.ds.getRepository(Carnet).findOneBy({ personaId: id, activo: true }),
    ]);
    const activas = p.inscripciones.filter((i) => i.activa).sort((a, b) => a.id - b.id);
    const pendientes = activas.length
      ? await this.ds.getRepository(Comprobante).find({ where: { inscripcionId: In(activas.map((i) => i.id)), estado: 'pendiente' } })
      : [];
    const r = this.resumen(p, precios, carnet?.token ?? null);
    const descuentos = await this.catalogo.descuentosTodos();
    return {
      ...r,
      domicilio: p.domicilio,
      edad: edad(p.fechaNacimiento),
      telefonoDe: p.telefonoDe,
      tipoDiscapacidad: p.tipoDiscapacidad,
      tieneCertificado: !!p.certificadoArchivo,
      inscripciones: activas.map((i) => {
        const imp = CatalogoService.importe(i, exento(p), precios);
        const cp = pendientes.find((c) => c.inscripcionId === i.id);
        const a = i.actividad;
        return {
          id: i.id,
          servicio: i.servicio,
          detalle: detalleInscripcion(i),
          estado: estadoInscripcion(i, exento(p)),
          actividad: a
            ? { id: a.id, nombre: a.nombre, dias: a.dias, horaDesde: hhmm(a.horaDesde), horaHasta: hhmm(a.horaHasta), espacio: a.espacio?.nombre ?? '',
                profesor: a.profesor ? `${a.profesor.nombre} ${a.profesor.apellido}` : null }
            : null,
          plan: i.plan,
          planNombre: nombrePlan(i.plan),
          integrantes: lineas(i.integrantes),
          hermanos: i.hermanos,
          descuento: i.descuento,
          descuentoNombre: i.descuento ? descuentos.find((d) => d.codigo === i.descuento)?.nombre ?? 'Descuento' : 'Sin descuento',
          descuentoPct: imp.pct,
          tieneDescuentoArchivo: !!i.descuentoArchivo,
          autorizadoPor: i.autorizadoPor,
          base: imp.base,
          total: imp.total,
          vence: i.vence,
          pagoMes: i.pagoMes,
          estadoPago: i.estadoPago,
          creadaEn: i.creadaEn,
          pagos: (i.pagos ?? [])
            .sort((x, y) => y.fecha.localeCompare(x.fecha) || y.id - x.id)
            .map((x) => ({ id: x.id, fecha: x.fecha, monto: x.monto, medio: x.medio, registradoPor: x.registradoPor, tieneArchivo: !!x.comprobanteArchivo })),
          comprobantePendiente: cp ? { id: cp.id, monto: cp.monto, fecha: cp.fecha } : null,
        };
      }),
    };
  }

  // ================================================================ alta
  /** Persona nueva: datos, primera inscripción, carnet y cuenta. */
  async crear(dto: CrearPersonaDto, quien = 'Administración') {
    if (dto.fechaNacimiento.slice(0, 10) > hoyISO()) throw new BadRequestException('La fecha de nacimiento no puede ser futura');
    if (await this.ds.getRepository(Persona).existsBy({ dni: dto.dni })) {
      throw new ConflictException('Esa persona ya está en el sistema: buscala por DNI y agregale el servicio');
    }
    const sinCobro = dto.discapacidad || !!dto.autorizadaDirector;
    const precios = await this.catalogo.precios();
    const desc = await this.validarDescuento(sinCobro ? '' : dto.descuento ?? '', dto.autorizadoPor, precios);

    return this.ds.transaction(async (m) => {
      // el cupo se controla dentro de la transacción, con la fila bloqueada: dos altas simultáneas no pueden pasarse del cupo
      await this.validarCupo(dto, m);
      const persona = await m.getRepository(Persona).save(
        m.getRepository(Persona).create({
          dni: dto.dni,
          apellido: dto.apellido.trim(),
          nombre: dto.nombre.trim(),
          domicilio: dto.domicilio?.trim() || null,
          obraSocial: dto.obraSocial?.trim() || 'Sin obra social',
          fechaNacimiento: dto.fechaNacimiento.slice(0, 10),
          telefono: dto.telefono.trim(),
          telefonoDe: dto.telefonoDe || 'Titular',
          discapacidad: dto.discapacidad,
          autorizadaDirector: !!dto.autorizadaDirector,
          tipoDiscapacidad: dto.discapacidad ? dto.tipoDiscapacidad ?? null : null,
          cuotaMes: false,
        }),
      );
      const r = await this.nuevaInscripcion(m, persona, dto, desc, precios, quien);
      await m.getRepository(Carnet).save(m.getRepository(Carnet).create({ personaId: persona.id, token: nuevoToken() }));
      const claveTemporal = this.auth.claveTemporal();
      await this.auth.crearCuenta(
        { usuario: persona.dni, clave: claveTemporal, rol: 'usuario', nombreVisible: `${persona.nombre} ${persona.apellido}`, personaId: persona.id },
        m,
      );
      return { ...r, credenciales: { usuario: persona.dni, claveTemporal } };
    });
  }

  /** Persona que ya está en el sistema: se le agrega un servicio (sin cargarla de nuevo). */
  async agregarInscripcion(personaId: number, dto: AgregarInscripcionDto, quien = 'Administración') {
    const persona = await this.ds.getRepository(Persona).findOne({ where: { id: personaId }, relations: { inscripciones: true } });
    if (!persona) throw new NotFoundException('No se encontró la persona');
    const activas = persona.inscripciones.filter((i) => i.activa);
    if (dto.servicio === 'actividad' && activas.some((i) => i.servicio === 'actividad')) {
      throw new ConflictException('Ya está inscripta en actividades: los profes la suman a sus clases');
    }
    if (dto.servicio !== 'actividad' && activas.some((i) => i.servicio === dto.servicio)) {
      throw new ConflictException(dto.servicio === 'pileta' ? 'Ya está inscripta en la pileta' : 'Ya está inscripta en la colonia');
    }
    const precios = await this.catalogo.precios();
    const desc = await this.validarDescuento(exento(persona) ? '' : dto.descuento ?? '', dto.autorizadoPor, precios);
    return this.ds.transaction(async (m) => {
      await this.validarCupo(dto, m);
      const r = await this.nuevaInscripcion(m, persona, dto, desc, precios, quien);
      return { ...r, credenciales: null };
    });
  }

  private async validarDescuento(descuento: string, autorizadoPor: string | undefined, precios: TablaPrecios) {
    if (!(await this.catalogo.descuentoValido(descuento))) throw new BadRequestException('Ese descuento ya no está disponible');
    const pct100 = !!descuento && precios[clavePct(descuento)] === 100;
    if (pct100 && !autorizadoPor?.trim()) throw new BadRequestException('Indicá quién autoriza el descuento del 100 %');
    return { descuento, autorizadoPor: pct100 ? autorizadoPor!.trim() : null };
  }

  /**
   * Crea la inscripción y, si pagó en el momento, registra el pago del servicio y la cuota básica del mes.
   * Total = servicio (pileta / colonia; las actividades van en la cuota) + cuota básica si todavía no la pagó este mes.
   */
  private async nuevaInscripcion(
    m: EntityManager, persona: Persona, dto: AgregarInscripcionDto, desc: { descuento: string; autorizadoPor: string | null },
    precios: TablaPrecios, quien: string,
  ) {
    const sinCobro = exento(persona);
    const datos = {
      personaId: persona.id,
      servicio: dto.servicio,
      actividadId: dto.servicio === 'actividad' ? dto.actividadId ?? null : null,
      plan: dto.servicio === 'pileta' ? dto.plan! : null,
      integrantes: dto.servicio === 'pileta' && dto.plan?.startsWith('f') ? dto.integrantes?.trim() || null : null,
      hermanos: dto.servicio === 'colonia' ? dto.hermanos ?? 1 : 1,
      descuento: desc.descuento,
      autorizadoPor: desc.autorizadoPor,
    };
    const imp = CatalogoService.importe(datos, sinCobro, precios);
    const inscripcion = await m.getRepository(Inscripcion).save(
      m.getRepository(Inscripcion).create({
        ...datos,
        importe: imp.total,
        // sin cargo o actividad (va en la cuota básica): no se espera un comprobante
        estadoPago: sinCobro || imp.total === 0 || dto.servicio === 'actividad' ? 'ok' : 'pendiente',
        vence: null,
        pagoMes: !!persona.cuotaMes,
      }),
    );
    const otras = await m.getRepository(Inscripcion).find({ where: { personaId: persona.id, activa: true } });
    const cuota = persona.cuotaMes ? null : CatalogoService.cuotaBasica(otras, sinCobro, precios);
    const cuotaTotal = cuota?.total ?? 0;
    const pago = !!dto.pago && !sinCobro && imp.total + cuotaTotal > 0;
    if (pago) {
      if (dto.servicio !== 'actividad' && imp.total > 0) await this.pagos.registrarPago(inscripcion.id, { monto: imp.total, medio: dto.medioPago ?? 'Efectivo', quien }, m);
      if (cuota) await this.pagos.marcarCuota(persona.id, true, quien, dto.medioPago ?? 'Efectivo', m);
    }
    return {
      id: persona.id,
      inscripcionId: inscripcion.id,
      servicioTotal: imp.total,
      cuotaTotal,
      cuotaYaPagada: !!persona.cuotaMes,
      total: imp.total + cuotaTotal,
      sinCargo: sinCobro || imp.total + cuotaTotal === 0,
      pago,
      servicio: dto.servicio,
      detalle: detalleInscripcion({ ...datos, actividad: dto.actividadId ? await m.getRepository(Actividad).findOneBy({ id: dto.actividadId }) : null }),
    };
  }

  /** Cambiar el descuento de una inscripción (por ejemplo, al momento de pagar). */
  async cambiarDescuento(inscripcionId: number, descuento: string, autorizadoPor?: string) {
    const i = await this.ds.getRepository(Inscripcion).findOne({ where: { id: inscripcionId }, relations: { persona: true } });
    if (!i || !i.activa) throw new NotFoundException('No se encontró la inscripción');
    if (exento(i.persona)) throw new BadRequestException('Tiene carnet sin cargo: no lleva descuento');
    if (!(await this.catalogo.descuentoValido(descuento))) throw new BadRequestException('Ese descuento ya no está disponible');
    const precios = await this.catalogo.precios();
    const pct100 = !!descuento && precios[clavePct(descuento)] === 100;
    if (pct100 && !autorizadoPor?.trim()) throw new BadRequestException('Indicá quién autoriza el descuento del 100 %');
    await this.ds.getRepository(Inscripcion).update(i.id, { descuento, autorizadoPor: pct100 ? autorizadoPor!.trim() : null });
    const imp = CatalogoService.importe({ ...i, descuento }, false, precios);
    return { id: i.id, ...imp };
  }

  private async validarCupo(dto: AgregarInscripcionDto, m: EntityManager) {
    if (dto.servicio === 'actividad') {
      if (!dto.actividadId) return; // inscripción general a actividades (sin clase)
      const a = await m.getRepository(Actividad).findOne({ where: { id: dto.actividadId!, activa: true }, lock: { mode: 'pessimistic_write' } });
      if (!a) throw new NotFoundException('No existe la actividad');
      validarCupoActividad(a.nombre, await m.getRepository(Inscripcion).countBy({ actividadId: a.id, activa: true }), a.cupo);
      return;
    }
    const t = await m.getRepository(Temporada).findOne({ where: { tipo: dto.servicio }, lock: { mode: 'pessimistic_write' } });
    if (!t?.abierta) throw new BadRequestException(`La inscripción a la ${dto.servicio} está cerrada`);
    if (dto.servicio === 'colonia') validarCupoColonia(await this.catalogo.chicosColonia(m), dto.hermanos ?? 1, t.cupo ?? 250);
  }

  // ================================================================ edición
  async actualizar(id: number, dto: ActualizarPersonaDto) {
    // solo los campos que llegaron (un UPDATE sin campos hace fallar a TypeORM con error 500)
    const cambios = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    const actual = dto.autorizadaDirector !== undefined ? await this.ds.getRepository(Persona).findOneBy({ id }) : null;
    if (actual && !actual.discapacidad && actual.autorizadaDirector !== dto.autorizadaDirector) {
      // al autorizarla, sus inscripciones quedan sin cargo; al quitarle la autorización vuelve a pagar
      await this.ds.getRepository(Inscripcion).update({ personaId: id, activa: true }, dto.autorizadaDirector
        ? { estadoPago: 'ok', descuento: '', autorizadoPor: null }
        : { estadoPago: 'pendiente', vence: null, pagoMes: false });
    }
    if (!Object.keys(cambios).length) {
      if (!(await this.ds.getRepository(Persona).existsBy({ id }))) throw new NotFoundException('No se encontró la persona');
      return this.detalle(id);
    }
    const r = await this.ds.getRepository(Persona).update(id, cambios);
    if (!r.affected) throw new NotFoundException('No se encontró la persona');
    return this.detalle(id);
  }

  async guardarArchivo(id: number, campo: 'certificadoArchivo', archivo: string) {
    const r = await this.ds.getRepository(Persona).update(id, { [campo]: archivo });
    if (!r.affected) throw new NotFoundException('No se encontró la persona');
    return { ok: true };
  }

  async archivo(id: number) {
    const p = await this.ds.getRepository(Persona).findOneBy({ id });
    return p?.certificadoArchivo ?? null;
  }

  async guardarArchivoDescuento(inscripcionId: number, archivo: string) {
    const r = await this.ds.getRepository(Inscripcion).update(inscripcionId, { descuentoArchivo: archivo });
    if (!r.affected) throw new NotFoundException('No se encontró la inscripción');
    return { ok: true };
  }

  async archivoDescuento(inscripcionId: number) {
    return (await this.ds.getRepository(Inscripcion).findOneBy({ id: inscripcionId }))?.descuentoArchivo ?? null;
  }

  resetearClave(id: number) {
    return this.auth.resetear({ personaId: id });
  }

  /** Si se pierde el carnet: el QR viejo deja de funcionar. */
  async regenerarCarnet(personaId: number) {
    if (!(await this.ds.getRepository(Persona).existsBy({ id: personaId }))) throw new NotFoundException('No se encontró la persona');
    return this.ds.transaction(async (m) => {
      await m.getRepository(Carnet).update({ personaId }, { activo: false });
      const c = await m.getRepository(Carnet).save({ personaId, token: nuevoToken() });
      return { token: c.token };
    });
  }

  // ================================================================ QR
  /** Lo que se ve al escanear el QR. Sin sesión de personal: solo válido / no válido. */
  async verificar(token: string, rol: string | null) {
    if (!/^[\w-]{16}$/.test(token ?? '')) return { valido: false, mensaje: 'Carnet inexistente o dado de baja' };
    const c = await this.ds.getRepository(Carnet).findOne({
      where: { token, activo: true },
      relations: { persona: { inscripciones: { actividad: true } } },
    });
    if (!c) return { valido: false, mensaje: 'Carnet inexistente o dado de baja' };
    const r = this.resumen(c.persona, await this.catalogo.precios(), token);
    const base = { valido: true, habilitado: r.habilitado, estado: r.estado };
    if (!rol || !['admin', 'profesor', 'control'].includes(rol)) return base;
    return {
      ...base,
      persona: { apellido: r.apellido, nombre: r.nombre, dni: r.dni, discapacidad: r.discapacidad || r.autorizadaDirector },
      inscripciones: r.inscripciones.map((i) => ({ detalle: i.detalle, estado: i.estado, vence: i.vence })),
    };
  }

  /**
   * Padrón compacto de carnets activos para que portería pueda verificar sin conexión.
   * Una sola consulta: token, nombre, DNI y estado de pago ya calculado.
   */
  async padron() {
    const cte = cteEstados(hoyISO());
    const filas: { t: string; a: string; n: string; d: string; x: number; e: string | null }[] = await this.ds.query(
      `${cte.sql}
       SELECT c.token AS t, p.apellido AS a, p.nombre AS n, p.dni AS d, (p.discapacidad = 1 OR p.autorizada_director = 1) AS x, pe.estado AS e
       FROM carnets c JOIN personas p ON p.id = c.persona_id LEFT JOIN pe ON pe.persona_id = p.id
       WHERE c.activo = 1`,
      cte.params,
    );
    return {
      generado: new Date().toISOString(),
      carnets: filas.map((f) => {
        const estado = f.e ?? 'pendiente';
        return { t: f.t, a: f.a, n: f.n, d: f.d, x: !!Number(f.x), e: estado, h: HABILITADOS.includes(estado as never) };
      }),
    };
  }

  static habilitado(estado: string) {
    return HABILITADOS.includes(estado as never);
  }
}
