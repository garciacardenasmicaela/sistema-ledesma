import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, IsNull } from 'typeorm';
import { DIA_CODIGO, diaSemana, edad, hhmm, hoyISO, seSuperponen } from '../common/fechas';
import { UsuarioToken } from '../common/tipos';
import { Actividad, Alquiler, Inscripcion, Persona } from '../entidades';
import { validarCupoActividad } from '../personas/reglas';
import { estadoInscripcion, exento } from '../personas/estado';
import { ActividadDto } from './dto';

export const DIA_TEXTO: Record<string, string> = { Lun: 'Lun', Mar: 'Mar', Mie: 'Mié', Jue: 'Jue', Vie: 'Vie', Sab: 'Sáb' };
export const horarioTexto = (a: { dias: string[]; horaDesde: string; horaHasta: string }) =>
  `${a.dias.map((d) => DIA_TEXTO[d] ?? d).join(', ')} · ${hhmm(a.horaDesde)} a ${hhmm(a.horaHasta)}`;

@Injectable()
export class ActividadesService {
  constructor(private readonly ds: DataSource) {}

  private repo() {
    return this.ds.getRepository(Actividad);
  }

  async inscriptosPorActividad() {
    const filas: { id: number; n: string; sinPagar: string }[] = await this.ds.query(
      `SELECT i.actividad_id AS id, COUNT(*) AS n,
              SUM(CASE WHEN p.discapacidad = 0 AND p.autorizada_director = 0 AND i.pago_mes = 0 THEN 1 ELSE 0 END) AS sinPagar
       FROM inscripciones i JOIN personas p ON p.id = i.persona_id
       WHERE i.activa = 1 AND i.actividad_id IS NOT NULL GROUP BY i.actividad_id`,
    );
    return new Map(filas.map((f) => [Number(f.id), { n: Number(f.n), sinPagar: Number(f.sinPagar) }]));
  }

  async listar(filtro: { profesorId?: number } = {}) {
    const [lista, conteo] = await Promise.all([
      this.repo().find({
        where: { activa: true, ...(filtro.profesorId ? { profesorId: filtro.profesorId } : {}) },
        relations: { profesor: true, espacio: true },
        order: { nombre: 'ASC' },
      }),
      this.inscriptosPorActividad(),
    ]);
    return lista.map((a) => this.vista(a, conteo.get(a.id)));
  }

  vista(a: Actividad, c?: { n: number; sinPagar: number }) {
    return {
      id: a.id,
      nombre: a.nombre,
      tipo: a.tipo,
      dias: a.dias,
      horaDesde: hhmm(a.horaDesde),
      horaHasta: hhmm(a.horaHasta),
      horario: horarioTexto(a),
      cupo: a.cupo,
      inscriptos: c?.n ?? 0,
      sinPagar: c?.sinPagar ?? 0,
      espacioId: a.espacioId,
      espacio: a.espacio?.nombre ?? '',
      profesorId: a.profesorId,
      profesor: a.profesor ? `${a.profesor.nombre} ${a.profesor.apellido}` : null,
    };
  }

  async uno(id: number) {
    const a = await this.repo().findOne({ where: { id, activa: true }, relations: { profesor: true, espacio: true } });
    if (!a) throw new NotFoundException('No existe la actividad');
    return a;
  }

  /** Misma cancha, algún día en común y horarios que se pisan. */
  async buscarChoque(d: { espacioId: number; dias: string[]; horaDesde: string; horaHasta: string }, excluirId?: number) {
    const mismas = await this.repo().find({ where: { espacioId: d.espacioId, activa: true } });
    return mismas.find((a) => a.id !== excluirId && a.dias.some((x) => d.dias.includes(x)) && seSuperponen(d.horaDesde, d.horaHasta, a.horaDesde, a.horaHasta));
  }

  /** Alquileres futuros que caen en esos días y horarios. */
  async choqueAlquiler(d: { espacioId: number; dias: string[]; horaDesde: string; horaHasta: string }) {
    const futuros = await this.ds.getRepository(Alquiler).createQueryBuilder('x')
      .where('x.espacio_id = :e AND x.fecha >= :h AND x.estado <> :c', { e: d.espacioId, h: hoyISO(), c: 'cancelada' }).getMany();
    return futuros.find((x) => d.dias.includes(DIA_CODIGO[diaSemana(x.fecha)]) && seSuperponen(d.horaDesde, d.horaHasta, x.horaDesde, x.horaHasta));
  }

  async validar(d: ActividadDto | { espacioId: number; dias: string[]; horaDesde: string; horaHasta: string }, excluirId?: number) {
    if (d.horaHasta <= d.horaDesde) throw new BadRequestException('La hora de fin tiene que ser posterior a la de inicio');
    const ch = await this.buscarChoque(d, excluirId);
    if (ch) throw new ConflictException(`Se superpone con ${ch.nombre} (${horarioTexto(ch)}) en el mismo espacio`);
    const al = await this.choqueAlquiler(d);
    if (al) throw new ConflictException(`Se superpone con un alquiler del ${al.fecha.split('-').reverse().join('/')} (${hhmm(al.horaDesde)} a ${hhmm(al.horaHasta)})`);
  }

  async crear(dto: ActividadDto) {
    await this.validar(dto);
    const a = await this.repo().save(this.repo().create({ ...dto, nombre: dto.nombre.trim(), profesorId: dto.profesorId ?? null }));
    // si la administración usa un nombre nuevo, queda también como disciplina para elegir
    await this.ds.query('INSERT IGNORE INTO disciplinas (nombre) VALUES (?)', [a.nombre]).catch(() => {});
    return this.vista(await this.uno(a.id));
  }

  async editar(id: number, dto: ActividadDto) {
    const a = await this.uno(id);
    await this.validar(dto, id);
    if (dto.cupo < 1) throw new BadRequestException('El cupo tiene que ser mayor a 0');
    const ocupados = await this.ds.getRepository(Inscripcion).countBy({ actividadId: id, activa: true });
    if (dto.cupo < ocupados) throw new BadRequestException(`Ya hay ${ocupados} inscriptos: el cupo no puede ser menor`);
    await this.repo().update(a.id, { ...dto, profesorId: dto.profesorId ?? null });
    return this.vista(await this.uno(id));
  }

  /** Se da de baja: sale del calendario y de los listados. */
  async eliminar(id: number) {
    await this.uno(id);
    await this.ds.transaction(async (m) => {
      await m.getRepository(Actividad).update(id, { activa: false });
      await m.getRepository(Inscripcion).update({ actividadId: id }, { activa: false });
    });
    return { ok: true };
  }

  private async propia(id: number, u: UsuarioToken) {
    const a = await this.uno(id);
    if (u.rol === 'profesor' && a.profesorId !== u.profesorId) throw new ForbiddenException('Esa actividad no es tuya');
    return a;
  }

  async alumnos(id: number, u: UsuarioToken) {
    const a = await this.propia(id, u);
    const lista = await this.ds.getRepository(Inscripcion).find({
      where: { actividadId: id, activa: true },
      relations: { persona: true },
    });
    return {
      actividad: this.vista(a, { n: lista.length, sinPagar: 0 }),
      alumnos: lista
        .map((i) => ({
          id: i.persona.id,
          inscripcionId: i.id,
          dni: i.persona.dni,
          apellido: i.persona.apellido,
          nombre: i.persona.nombre,
          edad: edad(i.persona.fechaNacimiento),
          telefono: i.persona.telefono,
          estado: estadoInscripcion(i, exento(i.persona)),
        }))
        .sort((x, y) => x.apellido.localeCompare(y.apellido) || x.nombre.localeCompare(y.nombre)),
    };
  }

  /** El profe suma a alguien que ya está dado de alta en administración. */
  async agregarAlumno(id: number, dni: string, u: UsuarioToken) {
    const a = await this.propia(id, u);
    const p = await this.ds.getRepository(Persona).findOneBy({ dni });
    if (!p) throw new NotFoundException('No hay nadie con ese DNI. Tiene que pasar por administración para darse de alta.');
    await this.ds.transaction(async (m) => {
      // fila de la actividad bloqueada: el cupo no se puede pasar aunque dos agreguen a la vez
      const act = await m.getRepository(Actividad).findOne({ where: { id, activa: true }, lock: { mode: 'pessimistic_write' } });
      if (!act) throw new NotFoundException('No existe la actividad');
      const repo = m.getRepository(Inscripcion);
      if (await repo.existsBy({ actividadId: id, personaId: p.id, activa: true })) throw new ConflictException(`${p.nombre} ya está en la clase`);
      validarCupoActividad(act.nombre, await repo.countBy({ actividadId: id, activa: true }), act.cupo);
      // si estaba inscripta en actividades sin clase, esa inscripción pasa a ser esta clase
      const general = await repo.findOneBy({ personaId: p.id, servicio: 'actividad', actividadId: IsNull(), activa: true });
      if (general) await repo.update(general.id, { actividadId: id });
      else await repo.save(repo.create({ personaId: p.id, servicio: 'actividad', actividadId: id, estadoPago: 'ok', importe: 0, pagoMes: !!p.cuotaMes }));
    });
    void a;
    return { ok: true, nombre: `${p.nombre} ${p.apellido}` };
  }

  async quitarAlumno(id: number, personaId: number, u: UsuarioToken) {
    await this.propia(id, u);
    const repo = this.ds.getRepository(Inscripcion);
    const i = await repo.findOneBy({ actividadId: id, personaId, activa: true });
    if (!i) throw new NotFoundException('No está en la clase');
    // sale de la clase, pero sigue inscripta en actividades (y pagando la cuota) si no está en otra
    const otras = await repo.countBy({ personaId, servicio: 'actividad', activa: true });
    if (otras > 1) await repo.update(i.id, { activa: false });
    else await repo.update(i.id, { actividadId: null });
    return { ok: true };
  }
}
