import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomInt } from 'crypto';
import { CacheTTL } from '../common/seguridad';
import { DataSource, EntityManager } from 'typeorm';
import { Actividad, Config, Descuento, Disciplina, Espacio, Inscripcion, Tarifa, Temporada } from '../entidades';

export const PLANES: { codigo: string; nombre: string }[] = [
  { codigo: 'pm', nombre: 'Individual · por mes' },
  { codigo: 'pt', nombre: 'Individual · temporada' },
  { codigo: 'f2m', nombre: 'Familiar hasta 2 hijos · por mes' },
  { codigo: 'f4m', nombre: 'Familiar hasta 4 hijos · por mes' },
  { codigo: 'f2t', nombre: 'Familiar con 2 hijos · temporada' },
  { codigo: 'f4t', nombre: 'Familiar con 4 hijos · temporada' },
];
export const nombrePlan = (c?: string | null) => PLANES.find((p) => p.codigo === c)?.nombre ?? '';

/** Descuento cargado por la administración. Las inscripciones guardan el código. */
export interface DescuentoInfo { codigo: string; nombre: string; pct: number; requisito: string; activo: boolean }
export const SIN_DESCUENTO = { codigo: '', nombre: 'Sin descuento', pct: 0, requisito: '' };
/** Los % de descuento viajan en la misma tabla de precios con la clave "%codigo" (ej: "%univ" → 20). */
export const clavePct = (codigo: string) => `%${codigo}`;

export const TIPOS_DISCAPACIDAD = ['Motora', 'Visual', 'Auditiva', 'Intelectual', 'Mental / psicosocial', 'Visceral', 'Otra'];
export const OBRAS_SOCIALES = ['Subsidio de Salud', 'PAMI', 'OSDE', 'Swiss Medical', 'OSECAC', 'Sin obra social'];

/** Precios vigentes: código de tarifa → pesos (y "%codigo" → % de cada descuento) */
export type TablaPrecios = Record<string, number>;

/** Textos que el personal puede cambiar sin tocar código. */
export interface Ajustes {
  telefono: string;
  direccion: string;
  horario: string;
  /** {nombre}, {servicio} y {vence} se reemplazan por los datos de la persona */
  mensajeVencimiento: string;
}

export const AJUSTES_INICIALES: Ajustes = {
  telefono: '',
  direccion: 'Complejo Deportivo Ledesma · San Miguel de Tucumán',
  horario: '',
  mensajeVencimiento: 'Hola {nombre}! Te escribimos del Complejo Deportivo Ledesma: tu pago de {servicio} vence el {vence}. Podés subir el comprobante desde tu cuenta. ¡Gracias!',
};

@Injectable()
export class CatalogoService {
  /** Los precios cambian muy poco: se guardan 30 s en memoria y se recalculan al editar tarifas. */
  private readonly cachePrecios = new CacheTTL<TablaPrecios>(30 * 1000, 1);
  private readonly cacheDescuentos = new CacheTTL<DescuentoInfo[]>(30 * 1000, 1);

  constructor(private readonly ds: DataSource) {}

  precios(): Promise<TablaPrecios> {
    return this.cachePrecios.obtener('precios', () => this.calcularPrecios());
  }

  private async calcularPrecios(): Promise<TablaPrecios> {
    const [tarifas, descuentos] = await Promise.all([this.ds.getRepository(Tarifa).find(), this.descuentosTodos()]);
    return {
      ...Object.fromEntries(tarifas.map((t) => [t.codigo, Number(t.pesos ?? 0)])),
      // también los dados de baja: una inscripción vieja mantiene su descuento
      ...Object.fromEntries(descuentos.map((d) => [clavePct(d.codigo), d.pct])),
    };
  }

  /** Todos los descuentos (activos y dados de baja), para mostrar el nombre en inscripciones viejas. */
  descuentosTodos(): Promise<DescuentoInfo[]> {
    return this.cacheDescuentos.obtener('d', () => this.ds.getRepository(Descuento).find({ order: { orden: 'ASC', nombre: 'ASC' } }));
  }

  async nombreDescuento(codigo: string | null | undefined) {
    if (!codigo) return SIN_DESCUENTO.nombre;
    return (await this.descuentosTodos()).find((d) => d.codigo === codigo)?.nombre ?? 'Descuento';
  }

  /** Lo que corresponde pagar por una inscripción, con el descuento. */
  /**
   * Cuota básica mensual de la persona (la pagan todos; incluye sus actividades).
   * Lleva el mayor descuento que tenga en sus inscripciones. Sin cargo con discapacidad o autorización del director.
   */
  static cuotaBasica(inscripciones: Pick<Inscripcion, 'descuento'>[], exento: boolean, p: TablaPrecios) {
    const base = p.act ?? 0;
    if (exento) return { base, pct: 100, total: 0 };
    const pct = Math.min(100, Math.max(0, ...inscripciones.map((i) => (i.descuento ? p[clavePct(i.descuento)] ?? 0 : 0))));
    return { base, pct, total: Math.round(base * (1 - pct / 100)) };
  }

  static importe(i: Pick<Inscripcion, 'servicio' | 'plan' | 'hermanos' | 'descuento'>, discapacidad: boolean, p: TablaPrecios) {
    const base = PrecioBase(i, p);
    if (discapacidad) return { base, pct: 100, total: 0 };
    const pct = i.descuento ? Math.min(100, Math.max(0, p[clavePct(i.descuento)] ?? 0)) : 0;
    return { base, pct, total: Math.round(base * (1 - pct / 100)) };
  }

  temporada(tipo: 'pileta' | 'colonia') {
    return this.ds.getRepository(Temporada).findOneBy({ tipo });
  }

  async chicosColonia(m?: EntityManager) {
    const r = await (m ?? this.ds.manager)
      .getRepository(Inscripcion)
      .createQueryBuilder('i')
      .select('COALESCE(SUM(i.hermanos), 0)', 'n')
      .where("i.servicio = 'colonia' AND i.activa = 1")
      .getRawOne<{ n: string }>();
    return Number(r?.n ?? 0);
  }

  async todo() {
    const [espacios, tarifas, descuentos, disciplinas, precios, pileta, colonia, ocupados] = await Promise.all([
      this.ds.getRepository(Espacio).find({ order: { activo: 'DESC', nombre: 'ASC' } }),
      this.ds.getRepository(Tarifa).find({ order: { orden: 'ASC' } }),
      this.descuentosTodos(),
      this.ds.getRepository(Disciplina).find({ where: { activa: true }, order: { nombre: 'ASC' } }),
      this.precios(),
      this.temporada('pileta'),
      this.temporada('colonia'),
      this.chicosColonia(),
    ]);
    return {
      espacios,
      ajustes: await this.ajustes(),
      tarifas: tarifas.map((t) => ({ codigo: t.codigo, concepto: t.concepto, orden: t.orden, precio: precios[t.codigo] ?? 0 })),
      precios,
      temporadas: { pileta, colonia: colonia ? { ...colonia, ocupados } : null },
      planes: PLANES,
      descuentos: [SIN_DESCUENTO, ...descuentos.filter((d) => d.activo)],
      disciplinas,
      tiposDiscapacidad: TIPOS_DISCAPACIDAD,
      obrasSociales: OBRAS_SOCIALES,
    };
  }

  /** Guarda los montos en pesos de cada tarifa. */
  async guardarTarifas(tarifas: { codigo: string; pesos: number }[]) {
    await this.ds.transaction(async (m) => {
      for (const t of tarifas) {
        if (!(t.pesos >= 0)) throw new BadRequestException('Los montos no pueden ser negativos');
        await m.getRepository(Tarifa).update({ codigo: t.codigo }, { pesos: Math.round(t.pesos), unidades: null });
      }
    });
    this.cachePrecios.borrar();
    return this.todo();
  }

  // ---------------------------------------------------------------- descuentos
  async guardarDescuento(codigo: string | null, d: { nombre: string; pct: number; requisito?: string }) {
    const nombre = d.nombre.trim();
    if (!nombre) throw new BadRequestException('Escribí de qué se trata el descuento');
    if (!(d.pct >= 1 && d.pct <= 100)) throw new BadRequestException('El descuento tiene que ser entre 1 % y 100 %');
    const repo = this.ds.getRepository(Descuento);
    if (codigo) {
      const actual = await repo.findOneBy({ codigo });
      if (!actual) throw new NotFoundException('No existe ese descuento');
      await repo.update(codigo, { nombre, pct: Math.round(d.pct), requisito: d.requisito?.trim() ?? '' });
    } else {
      const orden = ((await repo.maximum('orden')) ?? 0) + 1;
      // código corto y único (las inscripciones lo guardan)
      let nuevo = '';
      do nuevo = `d${randomInt(10000, 99999)}`; while (await repo.existsBy({ codigo: nuevo }));
      await repo.insert({ codigo: nuevo, nombre, pct: Math.round(d.pct), requisito: d.requisito?.trim() ?? '', activo: true, orden });
      codigo = nuevo;
    }
    this.borrarCaches();
    return repo.findOneBy({ codigo });
  }

  /** Se da de baja (no aparece más para elegir), pero las inscripciones que ya lo tienen lo conservan. */
  async borrarDescuento(codigo: string) {
    const r = await this.ds.getRepository(Descuento).update({ codigo }, { activo: false });
    if (!r.affected) throw new NotFoundException('No existe ese descuento');
    this.borrarCaches();
    return { ok: true };
  }

  async descuentoValido(codigo: string | null | undefined) {
    if (!codigo) return true;
    return (await this.descuentosTodos()).some((d) => d.codigo === codigo && d.activo);
  }

  private borrarCaches() {
    this.cachePrecios.borrar();
    this.cacheDescuentos.borrar();
  }

  // ---------------------------------------------------------------- disciplinas
  disciplinas() {
    return this.ds.getRepository(Disciplina).find({ order: { activa: 'DESC', nombre: 'ASC' } });
  }

  async guardarDisciplina(id: number | null, nombre: string) {
    const n = nombre.trim().replace(/\s+/g, ' ');
    if (!n) throw new BadRequestException('Escribí el nombre de la disciplina');
    const repo = this.ds.getRepository(Disciplina);
    const igual = await repo.findOneBy({ nombre: n });
    if (igual && igual.id !== id) {
      if (!igual.activa && !id) { await repo.update(igual.id, { activa: true }); return repo.findOneBy({ id: igual.id }); }
      throw new BadRequestException(`Ya existe la disciplina "${n}"`);
    }
    if (id) {
      const actual = await repo.findOneBy({ id });
      if (!actual) throw new NotFoundException('No existe la disciplina');
      await this.ds.transaction(async (m) => {
        await m.getRepository(Disciplina).update(id, { nombre: n });
        // las clases con el nombre anterior se renombran también
        await m.getRepository(Actividad).update({ nombre: actual.nombre }, { nombre: n });
      });
      return repo.findOneBy({ id });
    }
    return repo.save({ nombre: n, activa: true });
  }

  async estadoDisciplina(id: number, activa: boolean) {
    const r = await this.ds.getRepository(Disciplina).update(id, { activa });
    if (!r.affected) throw new NotFoundException('No existe la disciplina');
    return { ok: true };
  }

  async disciplinaValida(nombre: string) {
    return this.ds.getRepository(Disciplina).existsBy({ nombre: nombre.trim(), activa: true });
  }

  // ---------------------------------------------------------------- espacios
  async crearEspacio(nombre: string) {
    const n = nombre.trim();
    if (!n) throw new BadRequestException('Escribí el nombre del espacio');
    return this.ds.getRepository(Espacio).save({ nombre: n, activo: true });
  }

  async editarEspacio(id: number, datos: { nombre?: string; activo?: boolean }) {
    const e = await this.ds.getRepository(Espacio).findOneBy({ id });
    if (!e) throw new NotFoundException('No existe el espacio');
    if (datos.activo === false) {
      const clases = await this.ds.getRepository(Actividad).countBy({ espacioId: id, activa: true });
      if (clases) throw new BadRequestException(`Hay ${clases} clase(s) en ${e.nombre}: primero cambiales el espacio o dalas de baja`);
    }
    if (datos.nombre !== undefined) {
      if (!datos.nombre.trim()) throw new BadRequestException('Escribí el nombre del espacio');
      e.nombre = datos.nombre.trim();
    }
    if (datos.activo !== undefined) e.activo = datos.activo;
    return this.ds.getRepository(Espacio).save(e);
  }

  // ---------------------------------------------------------------- datos del complejo (textos editables)
  async ajustes(): Promise<Ajustes> {
    const filas = await this.ds.getRepository(Config).createQueryBuilder('c').where("c.clave LIKE 'ajuste\\_%'").getMany();
    const v = Object.fromEntries(filas.map((f) => [f.clave.slice(7), f.valor]));
    return { ...AJUSTES_INICIALES, ...v } as Ajustes;
  }

  async guardarAjustes(datos: Partial<Ajustes>) {
    for (const [k, valor] of Object.entries(datos)) {
      if (!(k in AJUSTES_INICIALES) || valor === undefined) continue;
      await this.ds.getRepository(Config).save({ clave: `ajuste_${k}`, valor: String(valor).slice(0, 500) });
    }
    return this.ajustes();
  }

  async actualizarTemporada(tipo: 'pileta' | 'colonia', datos: Partial<Pick<Temporada, 'inicio' | 'fin' | 'abierta' | 'cupo' | 'nombre'>>) {
    const t = await this.temporada(tipo);
    if (!t) throw new NotFoundException('No existe la temporada');
    Object.assign(t, Object.fromEntries(Object.entries(datos).filter(([, v]) => v !== undefined)));
    if (t.fin < t.inicio) throw new BadRequestException('La fecha de fin tiene que ser posterior al inicio');
    if (tipo === 'colonia' && t.cupo != null && t.cupo < 1) throw new BadRequestException('El cupo tiene que ser mayor a 0');
    return this.ds.getRepository(Temporada).save(t);
  }
}

function PrecioBase(i: Pick<Inscripcion, 'servicio' | 'plan' | 'hermanos'>, p: TablaPrecios) {
  // las actividades están incluidas en la cuota básica mensual de la persona
  if (i.servicio === 'actividad') return 0;
  if (i.servicio === 'pileta') return p[i.plan ?? 'pm'] ?? 0;
  // colonia: un chico paga la tarifa individual; si van 2 o más hermanos, cada uno paga la tarifa de hermanos
  const chicos = Math.max(1, i.hermanos || 1);
  return chicos === 1 ? p.col1 ?? 0 : (p.colh ?? 0) * chicos;
}
