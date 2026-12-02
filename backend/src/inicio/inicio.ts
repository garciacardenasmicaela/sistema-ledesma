import { Controller, Get, Injectable, Module, UseGuards } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ActividadesModule } from '../actividades/actividades.module';
import { ActividadesService } from '../actividades/actividades.service';
import { CatalogoService } from '../catalogo/catalogo.service';
import { DIA_CODIGO, diaSemana, hoyISO, sumarDias } from '../common/fechas';
import { JwtAuthGuard } from '../common/jwt.guards';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import type { UsuarioToken } from '../common/tipos';
import { Usuario } from '../common/usuario.decorator';
import { Colegio, Comprobante, Pago, Solicitud } from '../entidades';
import { cteEstados } from '../personas/consulta';
import { CacheTTL } from '../common/seguridad';
import { leerTareas } from '../common/registro-tareas';
import { HABILITADOS } from '../personas/estado';
import { PersonasModule } from '../personas/personas.module';
import { PersonasService } from '../personas/personas.service';

@Injectable()
export class InicioService {
  constructor(
    private readonly ds: DataSource,
    private readonly personas: PersonasService,
    private readonly actividades: ActividadesService,
    private readonly catalogo: CatalogoService,
  ) {}

  async badges(u: UsuarioToken) {
    if (u.rol === 'admin') {
      const [comprobantes, solicitudes, colegios, tareas] = await Promise.all([
        this.ds.getRepository(Comprobante).countBy({ estado: 'pendiente' }),
        this.ds.getRepository(Solicitud).countBy({ estado: 'pendiente' }),
        this.ds.getRepository(Colegio).countBy({ estado: 'por_aprobar' }),
        leerTareas(this.ds).catch(() => [] as Awaited<ReturnType<typeof leerTareas>>),
      ]);
      // aviso rojo en "Estado del sistema": tareas automáticas que fallaron o respaldo viejo
      const respaldo = tareas.find((t) => t.tarea === 'respaldo');
      const viejo = respaldo && Date.now() - new Date(respaldo.cuando).getTime() > 30 * 3_600_000 ? 1 : 0;
      const sistema = tareas.filter((t) => !t.ok).length + viejo;
      return { comprobantes, solicitudes, colegios, sistema };
    }
    if (u.rol === 'profesor') return { solicitudes: await this.ds.getRepository(Solicitud).countBy({ estado: 'pendiente', profesorId: u.profesorId ?? -1 }) };
    if (u.rol === 'usuario' && u.personaId) {
      // solo la persona que pregunta (antes se calculaba el listado completo en cada navegación)
      const p = await this.personas.estadoDe(u.personaId);
      return { pago: p && !p.habilitado ? 1 : 0 };
    }
    return {};
  }

  /** Los conteos se recalculan como mucho cada 15 s: con muchos admins mirando Inicio, la base no se recarga. */
  private readonly cacheConteos = new CacheTTL<Awaited<ReturnType<InicioService['calcularConteos']>>>(15_000, 1);
  private conteos() {
    return this.cacheConteos.obtener('conteos', () => this.calcularConteos());
  }

  /** Conteos por estado de persona e inscripción, calculados en la base (no trae personas a memoria). */
  private async calcularConteos() {
    const cte = cteEstados(hoyISO());
    const [porEstado, porServicio, [tot]] = await Promise.all([
      this.ds.query(`${cte.sql} SELECT COALESCE(pe.estado, 'pendiente') AS estado, COUNT(*) AS n FROM personas p LEFT JOIN pe ON pe.persona_id = p.id GROUP BY 1`, cte.params),
      this.ds.query(`SELECT servicio, COUNT(*) AS n FROM inscripciones WHERE activa = 1 GROUP BY servicio`),
      this.ds.query(`SELECT COUNT(*) AS n FROM personas`),
    ]);
    const estados: Record<string, number> = Object.fromEntries(porEstado.map((r: { estado: string; n: string }) => [r.estado, Number(r.n)]));
    const servicios: Record<string, number> = Object.fromEntries(porServicio.map((r: { servicio: string; n: string }) => [r.servicio, Number(r.n)]));
    const n = (e: string) => estados[e] ?? 0;
    return {
      total: Number(tot.n),
      estados,
      servicios,
      habilitados: HABILITADOS.reduce((s, e) => s + n(e), 0),
      sinPagar: n('vencido') + n('nopago'),
    };
  }

  async inicio() {
    const hoy = hoyISO();
    const cte = cteEstados(hoy);
    const [c, comprobantes, solicitudes, colegios, acts, catalogo, proximosIds] = await Promise.all([
      this.conteos(),
      this.ds.getRepository(Comprobante).find({ where: { estado: 'pendiente' }, relations: { inscripcion: { persona: true } }, order: { id: 'DESC' }, take: 50 }),
      this.ds.getRepository(Solicitud).find({ where: { estado: 'pendiente' }, relations: { profesor: true }, order: { id: 'DESC' }, take: 50 }),
      this.ds.getRepository(Colegio).createQueryBuilder('c').loadRelationCountAndMap('c.cantidad', 'c.alumnos')
        .where("c.estado = 'por_aprobar'").orderBy('c.id', 'DESC').take(50).getMany() as Promise<(Colegio & { cantidad: number })[]>,
      this.actividades.listar(),
      this.catalogo.todo(),
      // inscripciones que vencen esta semana: las 100 más próximas
      this.ds.query(`${cte.sql} SELECT ie.persona_id AS id, ie.id AS iid FROM ie WHERE ie.est = 'proximo' ORDER BY ie.vence, ie.id LIMIT 100`, cte.params),
    ]);
    const [porAprobar, vencenSemana] = await Promise.all([
      this.ds.getRepository(Comprobante).countBy({ estado: 'pendiente' }),
      this.ds.query(`${cte.sql} SELECT COUNT(*) AS n FROM ie WHERE est = 'proximo'`, cte.params).then((r) => Number(r[0].n)),
    ]);
    const resumenes = new Map((await this.personas.resumenes([...new Set<number>(proximosIds.map((r: { id: number }) => Number(r.id)))])).map((p) => [p.id, p]));
    const proximos = proximosIds.flatMap((r: { id: number; iid: number }) => {
      const p = resumenes.get(Number(r.id));
      const i = p?.inscripciones.find((x) => x.id === Number(r.iid));
      return p && i ? [{ personaId: p.id, apellido: p.apellido, nombre: p.nombre, telefono: p.telefono, detalle: i.detalle, vence: i.vence }] : [];
    });
    const maniana = sumarDias(hoy, 1);
    const dia = DIA_CODIGO[diaSemana(maniana)];
    return {
      kpis: { habilitados: c.habilitados, porAprobar, vencenSemana, sinPagar: c.sinPagar },
      pendientes: [
        ...comprobantes.map((x) => ({ tipo: 'comprobante', titulo: 'Comprobante de pago', detalle: `${x.inscripcion.persona.apellido}, ${x.inscripcion.persona.nombre}`, monto: x.monto, link: '/admin/pagos' })),
        ...solicitudes.map((s) => ({ tipo: 'solicitud', titulo: s.tipo === 'cambio' ? 'Cambio de horario' : 'Nuevo horario', detalle: `${s.profesor.nombre} ${s.profesor.apellido} · ${s.detalle}`, monto: null, link: '/admin/profesores' })),
        ...colegios.map((x) => ({ tipo: 'colegio', titulo: 'Colegio por aprobar', detalle: `${x.nombre} · ${x.cantidad} alumnos`, monto: null, link: '/admin/colegios' })),
      ],
      proximos,
      maniana: {
        fecha: maniana,
        clases: acts.filter((a) => a.dias.includes(dia)).sort((a, b) => a.horaDesde.localeCompare(b.horaDesde)),
      },
      porActividad: acts.map((a) => ({ id: a.id, nombre: a.nombre, inscriptos: a.inscriptos, cupo: a.cupo })),
      pileta: c.servicios['pileta'] ?? 0,
      colonia: { ocupados: catalogo.temporadas.colonia?.ocupados ?? 0, cupo: catalogo.temporadas.colonia?.cupo ?? 250 },
    };
  }

  async reportes() {
    const hoy = hoyISO();
    const [c, acts, catalogo, comprobantes, pagosMes, extra] = await Promise.all([
      this.conteos(),
      this.actividades.listar(),
      this.catalogo.todo(),
      this.ds.getRepository(Comprobante).countBy({ estado: 'pendiente' }),
      this.ds.getRepository(Pago).createQueryBuilder('p')
        .select('COALESCE(SUM(p.monto), 0)', 's').where('p.fecha BETWEEN :a AND :b', { a: `${hoy.slice(0, 7)}-01`, b: hoy }).getRawOne<{ s: string }>(),
      // tres conteos en una sola pasada
      this.ds.query(`SELECT
          SUM(servicio = 'pileta' AND plan LIKE 'f%') AS familiares,
          SUM(servicio = 'pileta' AND plan LIKE '%t') AS temporada,
          SUM(servicio = 'colonia' AND hermanos > 1) AS hermanos
        FROM inscripciones WHERE activa = 1`).then((r) => r[0]),
    ]);
    const estados = ['aldia', 'proximo', 'vencido', 'pendiente', 'pago', 'nopago', 'exento'];
    return {
      total: c.total,
      porServicio: { actividad: c.servicios['actividad'] ?? 0, pileta: c.servicios['pileta'] ?? 0, colonia: c.servicios['colonia'] ?? 0 },
      porEstado: Object.fromEntries(estados.map((e) => [e, c.estados[e] ?? 0])),
      pagosMes: Number(pagosMes?.s ?? 0),
      comprobantesPendientes: comprobantes,
      colonia: { ocupados: catalogo.temporadas.colonia?.ocupados ?? 0, cupo: catalogo.temporadas.colonia?.cupo ?? 250 },
      actividades: acts,
      temporadas: {
        pileta: { inscripciones: c.servicios['pileta'] ?? 0, familiares: Number(extra?.familiares ?? 0), temporada: Number(extra?.temporada ?? 0) },
        colonia: { familiasConHermanos: Number(extra?.hermanos ?? 0) },
      },
    };
  }
}

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
class InicioController {
  constructor(private readonly svc: InicioService) {}

  @Get('badges') badges(@Usuario() u: UsuarioToken) { return this.svc.badges(u); }
  @Roles('admin') @Get('inicio') inicio() { return this.svc.inicio(); }
  @Roles('admin') @Get('reportes') reportes() { return this.svc.reportes(); }
}

@Module({ imports: [PersonasModule, ActividadesModule], providers: [InicioService], controllers: [InicioController] })
export class InicioModule {}
