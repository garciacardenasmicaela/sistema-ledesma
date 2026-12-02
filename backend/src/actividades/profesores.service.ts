import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, Not } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { hhmm } from '../common/fechas';
import { Actividad, Cuenta, Disciplina, Espacio, Profesor, Solicitud } from '../entidades';
import { ActividadesService, horarioTexto } from './actividades.service';
import { PerfilProfesorDto, ProfesorDto, SolicitudDto } from './dto';

@Injectable()
export class ProfesoresService {
  constructor(private readonly ds: DataSource, private readonly auth: AuthService, private readonly actividades: ActividadesService) {}

  private vista(p: Profesor, acts: Actividad[], usuario?: string | null) {
    const mias = acts.filter((a) => a.profesorId === p.id);
    return {
      id: p.id,
      dni: p.dni,
      apellido: p.apellido,
      nombre: p.nombre,
      nombreCompleto: `${p.nombre} ${p.apellido}`,
      telefono: p.telefono,
      email: p.email,
      bio: p.bio,
      tipo: p.tipo,
      estado: p.estado,
      foto: p.foto,
      disciplinas: mias.map((a) => a.nombre),
      usuario: usuario ?? null,
    };
  }

  async listar() {
    const [profes, acts, cuentas] = await Promise.all([
      this.ds.getRepository(Profesor).find({ order: { apellido: 'ASC', nombre: 'ASC' } }),
      this.ds.getRepository(Actividad).find({ where: { activa: true } }),
      this.ds.getRepository(Cuenta).find({ where: { rol: 'profesor' } }),
    ]);
    const usu = new Map(cuentas.map((c) => [c.profesorId, c.usuario]));
    return profes.map((p) => this.vista(p, acts, usu.get(p.id)));
  }

  async uno(id: number) {
    const p = await this.ds.getRepository(Profesor).findOneBy({ id });
    if (!p) throw new NotFoundException('No existe el profesor');
    const acts = await this.ds.getRepository(Actividad).find({ where: { activa: true, profesorId: id } });
    return this.vista(p, acts);
  }

  /** El admin da de alta al profe y le genera la cuenta (usuario = DNI). */
  async crear(dto: ProfesorDto) {
    if (await this.ds.getRepository(Profesor).existsBy({ dni: dto.dni })) throw new ConflictException('Ya hay un profesor con ese DNI');
    return this.ds.transaction(async (m) => {
      const p = await m.getRepository(Profesor).save(
        m.getRepository(Profesor).create({ ...dto, telefono: dto.telefono || null, email: dto.email || null, estado: 'aprobado' }),
      );
      const clave = this.auth.claveTemporal();
      await this.auth.crearCuenta(
        { usuario: p.dni, clave, rol: 'profesor', profesorId: p.id, nombreVisible: `${p.nombre} ${p.apellido}` },
        m,
      );
      return { id: p.id, credenciales: { usuario: p.dni, claveTemporal: clave } };
    });
  }

  async editar(id: number, dto: Partial<ProfesorDto> & { estado?: Profesor['estado'] }) {
    await this.uno(id);
    const resto = { ...dto };
    delete resto.dni;
    if (Object.values(resto).some((v) => v !== undefined)) await this.ds.getRepository(Profesor).update(id, resto);
    return this.uno(id);
  }

  nuevaClave(id: number) {
    return this.auth.resetear({ profesorId: id });
  }

  async perfil(id: number, dto: PerfilProfesorDto) {
    await this.ds.getRepository(Profesor).update(id, {
      telefono: dto.telefono?.trim() || null, email: dto.email?.trim() || null, bio: dto.bio?.trim() || null,
    });
    return this.uno(id);
  }

  async foto(id: number, archivo: string) {
    await this.ds.getRepository(Profesor).update(id, { foto: archivo });
    return this.uno(id);
  }

  // ---------------------------------------------------------------- pedidos
  /** Pedidos: todos los pendientes y los últimos 200 respondidos (el historial no se trae entero). */
  async solicitudes(profesorId?: number) {
    const repo = this.ds.getRepository(Solicitud);
    const base = profesorId ? { profesorId } : {};
    const [pendientes, respondidos] = await Promise.all([
      repo.find({ where: { ...base, estado: 'pendiente' }, relations: { profesor: true, actividad: true }, order: { id: 'DESC' } }),
      repo.find({ where: { ...base, estado: Not('pendiente') }, relations: { profesor: true, actividad: true }, order: { id: 'DESC' }, take: 200 }),
    ]);
    const lista = [...pendientes, ...respondidos];
    return lista.map((s) => ({
      id: s.id,
      tipo: s.tipo,
      tipoTexto: s.tipo === 'cambio' ? 'Cambio de horario' : s.profesor.estado === 'pendiente' ? 'Postulación' : 'Nuevo horario',
      detalle: s.detalle,
      estado: s.estado,
      creadaEn: s.creadaEn,
      profesor: { id: s.profesor.id, nombre: `${s.profesor.nombre} ${s.profesor.apellido}`, tipo: s.profesor.tipo, estado: s.profesor.estado },
    }));
  }

  async solicitar(profesorId: number, dto: SolicitudDto) {
    if (dto.horaHasta <= dto.horaDesde) throw new BadRequestException('Elegí un horario válido');
    const dias = dto.dias.map((d) => ({ Mie: 'Mié', Sab: 'Sáb' } as Record<string, string>)[d] ?? d).join(', ');
    let detalle: string;
    if (dto.tipo === 'cambio') {
      const a = await this.ds.getRepository(Actividad).findOneBy({ id: dto.actividadId!, profesorId, activa: true });
      if (!a) throw new BadRequestException('Esa disciplina no es tuya');
      detalle = `${a.nombre}: pasar de ${horarioTexto(a)} a ${dias} ${dto.horaDesde}–${dto.horaHasta}.`;
    } else {
      // el profe elige una disciplina que ya cargó la administración (no puede inventar una nueva)
      const disc = await this.ds.getRepository(Disciplina).findOneBy({ nombre: dto.nombre!.trim(), activa: true });
      if (!disc) throw new BadRequestException('Elegí una de las disciplinas del complejo. Si falta alguna, pedíselo a administración.');
      const e = await this.ds.getRepository(Espacio).findOneBy({ id: dto.espacioId!, activo: true });
      if (!e) throw new BadRequestException('Elegí el espacio');
      detalle = `${dto.nombre!.trim()} · ${dias} ${dto.horaDesde}–${dto.horaHasta} · ${e.nombre} · cupo ${dto.cupo ?? 20}.`;
    }
    const s = await this.ds.getRepository(Solicitud).save({
      profesorId, tipo: dto.tipo, actividadId: dto.tipo === 'cambio' ? dto.actividadId! : null,
      nombre: dto.tipo === 'nueva' ? dto.nombre!.trim() : null, espacioId: dto.tipo === 'nueva' ? dto.espacioId! : null,
      dias: dto.dias, horaDesde: dto.horaDesde, horaHasta: dto.horaHasta, cupo: dto.tipo === 'nueva' ? dto.cupo ?? 20 : null, detalle,
    });
    return { id: s.id };
  }

  /** Aprueba el pedido. Si se superpone con otra clase avisa, salvo que el admin elija "aprobar igual". */
  async aprobar(id: number, forzar = false) {
    const s = await this.ds.getRepository(Solicitud).findOne({ where: { id }, relations: { profesor: true, actividad: true } });
    if (!s) throw new NotFoundException('No existe el pedido');
    if (s.estado !== 'pendiente') throw new BadRequestException('Ese pedido ya fue respondido');
    const datos = {
      espacioId: s.tipo === 'cambio' ? s.actividad!.espacioId : s.espacioId!,
      dias: s.dias, horaDesde: hhmm(s.horaDesde), horaHasta: hhmm(s.horaHasta),
    };
    if (!forzar) {
      const ch = await this.actividades.buscarChoque(datos, s.actividadId ?? undefined);
      if (ch) throw new ConflictException({ message: `El horario pedido se superpone con ${ch.nombre} (${horarioTexto(ch)}).`, choque: true });
    }
    await this.ds.transaction(async (m) => {
      // primero se marca como aprobada solo si sigue pendiente: evita crear dos clases con un doble clic
      const r = await m.getRepository(Solicitud).update({ id: s.id, estado: 'pendiente' }, { estado: 'aprobada' });
      if (!r.affected) throw new BadRequestException('Ese pedido ya fue respondido');
      if (s.tipo === 'cambio') {
        await m.getRepository(Actividad).update(s.actividadId!, { dias: s.dias, horaDesde: datos.horaDesde, horaHasta: datos.horaHasta });
      } else {
        await m.getRepository(Actividad).save(m.getRepository(Actividad).create({
          nombre: s.nombre!, tipo: s.profesor.tipo === 'municipal' ? 'interna' : 'externa', profesorId: s.profesorId,
          espacioId: s.espacioId!, dias: s.dias, horaDesde: datos.horaDesde, horaHasta: datos.horaHasta, cupo: s.cupo ?? 20,
        }));
      }
      await m.getRepository(Profesor).update(s.profesorId, { estado: 'aprobado' });
    });
    return { ok: true };
  }

  async rechazar(id: number) {
    const r = await this.ds.getRepository(Solicitud).update({ id, estado: 'pendiente' }, { estado: 'rechazada' });
    if (!r.affected) throw new BadRequestException('Ese pedido ya fue respondido');
    return { ok: true };
  }
}
