import { Injectable, Logger, Module, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { DataSource } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { CatalogoService } from '../catalogo/catalogo.service';
import { hoyISO, sumarDias, sumarMes } from '../common/fechas';
import {
  Actividad, Alquiler, AlquilerAnual, Carnet, Colegio, ColegioAlumno, Comprobante, Cuenta, Espacio, Inscripcion, Pago, Persona, Profesor, Solicitud,
} from '../entidades';
import { estadoInscripcion } from '../personas/estado';
import { nuevoToken } from '../personas/personas.service';

/** Generador con semilla: los datos de ejemplo son siempre los mismos. */
let semilla = 20261115;
const rnd = () => {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
const rint = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pickW = (l: [string, number][]) => {
  let r = rnd() * l.reduce((s, x) => s + x[1], 0);
  for (const [v, w] of l) if ((r -= w) < 0) return v;
  return l[0][0];
};

const NOM = ['Lucía', 'Mateo', 'Valentina', 'Santiago', 'Martina', 'Benjamín', 'Catalina', 'Tomás', 'Sofía', 'Joaquín', 'Emilia', 'Bautista', 'Julieta', 'Lautaro', 'Camila', 'Facundo', 'Agustina', 'Thiago', 'Florencia', 'Ignacio', 'Ana', 'Carlos', 'Marta', 'Jorge', 'Rosa', 'Miguel', 'Silvia', 'Ramón', 'Paula', 'Gabriel'];
const APE = ['González', 'Rodríguez', 'López', 'Martínez', 'Pérez', 'Gómez', 'Díaz', 'Sánchez', 'Romero', 'Sosa', 'Álvarez', 'Torres', 'Ruiz', 'Ramírez', 'Flores', 'Acosta', 'Benítez', 'Medina', 'Herrera', 'Juárez', 'Aguirre', 'Villafañe', 'Chaile', 'Albornoz', 'Costilla', 'Navarro', 'Bulacio', 'Orellana', 'Figueroa', 'Rojas'];
const CALLE = ['Av. Mate de Luna', 'Laprida', 'San Martín', '24 de Septiembre', 'Av. Sarmiento', 'Crisóstomo Álvarez', 'Av. Belgrano', 'Santiago del Estero', 'Junín', 'Av. Roca'];
const OS = ['Subsidio de Salud', 'PAMI', 'OSDE', 'Swiss Medical', 'OSECAC', 'Sin obra social'];
const DISC = ['Motora', 'Visual', 'Auditiva', 'Intelectual', 'Mental / psicosocial', 'Visceral', 'Otra'];

/** Cuentas de prueba (también figuran en el README). */
export const CUENTAS_DEMO = {
  profesor: { usuario: '28456123', clave: 'Profe2026!' },
  usuario: { usuario: '35123456', clave: 'Usuario2026!' },
  control: { usuario: 'porteria', clave: 'Porteria2026!' },
  admin2: { usuario: 'micaela', clave: 'Micaela2026!' },
};

@Injectable()
export class DemoService implements OnApplicationBootstrap {
  private readonly log = new Logger('Datos de ejemplo');
  constructor(private readonly ds: DataSource, private readonly auth: AuthService, private readonly config: ConfigService, private readonly catalogo: CatalogoService) {}

  async onApplicationBootstrap() {
    if (this.config.get('DATOS_DEMO') !== '1') return;
    if (await this.ds.getRepository(Profesor).count()) {
      await this.completarAlquileres().catch((e) => this.log.warn(`No se pudieron sumar alquileres de ejemplo: ${(e as Error).message}`));
      return;
    }
    this.log.log('Cargando datos de ejemplo…');
    try {
      await this.cargar();
      // cuota básica del mes: la pagaron los que pagaron su actividad y 4 de cada 5 del resto
      await this.ds.query(`UPDATE personas p SET cuota_mes = 1 WHERE
        EXISTS (SELECT 1 FROM inscripciones i WHERE i.persona_id = p.id AND i.activa = 1 AND i.servicio = 'actividad' AND i.pago_mes = 1)
        OR (NOT EXISTS (SELECT 1 FROM inscripciones i WHERE i.persona_id = p.id AND i.activa = 1 AND i.servicio = 'actividad') AND MOD(p.id, 5) <> 0)`);
      this.log.log('Datos de ejemplo cargados');
      await this.completarAlquileres();
    } catch (e) {
      this.log.error('No se pudieron cargar los datos de ejemplo', e as Error);
    }
  }

  /**
   * Alquileres de ejemplo de este año y del anterior (para ver la lista con scroll y el PDF anual).
   * Solo si todavía no se archivó el año pasado y hay pocas reservas: no se repite.
   */
  private async completarAlquileres() {
    const hoy = hoyISO();
    const anioPasado = Number(hoy.slice(0, 4)) - 1;
    if (await this.ds.getRepository(AlquilerAnual).existsBy({ anio: anioPasado })) return;
    if ((await this.ds.getRepository(Alquiler).count()) >= 10) return;
    const espacios = await this.ds.getRepository(Espacio).find();
    if (!espacios.length) return;
    const nombres = [
      ['Club Atlético San Martín', '30712345'], ['Escuela Nº 45', '30698765'], ['Familia Juárez', '28456789'], ['Liga Infantil del Sur', '30777888'],
      ['Gimnasio Vital', '30612121'], ['Cumpleaños de Sofía Paz', '41234567'], ['Iglesia Evangélica Centro', '30999111'], ['Agrupación Scout 12', '30888222'],
      ['Torneo Empresarial', '30555444'], ['Marcos Albarracín', '35666777'], ['Club de Jubilados', '30444333'], ['Academia de Danza Ritmo', '30333222'],
    ];
    const horas = [['09:00', '11:00'], ['15:00', '17:00'], ['18:00', '19:00'], ['19:00', '21:00'], ['21:00', '22:30']];
    const filas: Partial<Alquiler>[] = [];
    // 48 del año pasado, 4 por mes
    for (let mes = 1; mes <= 12; mes++) {
      for (let k = 0; k < 4; k++) {
        const n = (mes * 4 + k) % nombres.length;
        const [d, h] = [String(3 + k * 7).padStart(2, '0'), horas[(mes + k) % horas.length]];
        filas.push({
          espacioId: espacios[(mes + k) % espacios.length].id, fecha: `${anioPasado}-${String(mes).padStart(2, '0')}-${d}`, horaDesde: h[0], horaHasta: h[1],
          nombre: nombres[n][0], dni: nombres[n][1], contacto: `381 555-${String(400 + n).padStart(4, '0')}`,
          estado: (k === 3 && mes % 3 === 0 ? 'cancelada' : k === 2 && mes % 4 === 0 ? 'falta_comprobante' : 'confirmada') as Alquiler['estado'],
        });
      }
    }
    // de este año: una hoy, algunas pasadas y algunas próximas
    for (const [i, dias] of [-70, -45, -30, -21, -14, -9, -5, -2, 0, 2, 4, 8, 12, 20].entries()) {
      const fecha = sumarDias(hoy, dias);
      if (fecha.slice(0, 4) !== hoy.slice(0, 4)) continue;
      const n = (i + 5) % nombres.length;
      const h = horas[i % horas.length];
      filas.push({
        espacioId: espacios[i % espacios.length].id, fecha, horaDesde: h[0], horaHasta: h[1], nombre: nombres[n][0], dni: nombres[n][1],
        contacto: `381 555-${String(500 + i).padStart(4, '0')}`, estado: (i === 6 ? 'cancelada' : i === 10 ? 'falta_comprobante' : 'confirmada') as Alquiler['estado'],
      });
    }
    await this.ds.getRepository(Alquiler).insert(filas);
    this.log.log(`Se sumaron ${filas.length} alquileres de ejemplo`);
  }

  private async cargar() {
    const hoy = hoyISO();
    const anio = Number(hoy.slice(0, 4));
    const [hashProfe, hashUsuario, hashResto, hashControl, hashAdmin2] = await Promise.all([
      this.auth.hash(CUENTAS_DEMO.profesor.clave), this.auth.hash(CUENTAS_DEMO.usuario.clave), this.auth.hash('Ledesma-1234'),
      this.auth.hash(CUENTAS_DEMO.control.clave), this.auth.hash(CUENTAS_DEMO.admin2.clave),
    ]);
    const precios = await this.catalogo.precios();
    const pileta = (await this.catalogo.temporada('pileta'))!;
    const colonia = (await this.catalogo.temporada('colonia'))!;

    await this.ds.transaction(async (m) => {
      const esp = new Map((await m.getRepository(Espacio).find()).map((e) => [e.nombre, e.id]));
      // ---- profesores y sus cuentas
      const PROF: [string, string, string, 'municipal' | 'externo', 'aprobado' | 'pendiente', string][] = [
        ['28456123', 'Ruiz', 'Diego', 'municipal', 'aprobado', 'Profesor de natación y aquagym.'],
        ['30987654', 'Sosa', 'Martín', 'municipal', 'aprobado', ''],
        ['32456789', 'Medina', 'Carla', 'externo', 'aprobado', ''],
        ['33111222', 'Paz', 'Sofía', 'municipal', 'aprobado', ''],
        ['29333444', 'Ortiz', 'Javier', 'externo', 'aprobado', ''],
        ['27555666', 'Gómez', 'Laura', 'municipal', 'aprobado', ''],
        ['34777888', 'Núñez', 'Pablo', 'externo', 'pendiente', ''],
      ];
      const profes = await m.getRepository(Profesor).save(PROF.map(([dni, apellido, nombre, tipo, estado, bio], i) => ({
        dni, apellido, nombre, tipo, estado, bio: bio || null, telefono: `381 555-010${i + 1}`, email: i === 0 ? 'diego.ruiz@ejemplo.com' : null,
      })));
      await m.getRepository(Cuenta).save(profes.map((p, i) => ({
        usuario: p.dni, claveHash: i === 0 ? hashProfe : hashResto, rol: 'profesor' as const, profesorId: p.id,
        nombreVisible: `${p.nombre} ${p.apellido}`, debeCambiarClave: i !== 0,
      })));
      await m.getRepository(Cuenta).save([
        { usuario: CUENTAS_DEMO.control.usuario, claveHash: hashControl, rol: 'control' as const, nombreVisible: 'Portería', debeCambiarClave: false },
        { usuario: CUENTAS_DEMO.admin2.usuario, claveHash: hashAdmin2, rol: 'admin' as const, nombreVisible: 'Micaela García Cárdenas', debeCambiarClave: false },
      ]);

      // ---- actividades
      const ACT: [string, 'interna' | 'externa', number, string, string[], string, string, number][] = [
        ['Natación', 'interna', 0, 'Pileta olímpica', ['Lun', 'Mie', 'Vie'], '18:00', '19:00', 30],
        ['Fútbol infantil', 'interna', 1, 'Cancha 1 (fútbol 5)', ['Mar', 'Jue'], '17:00', '18:00', 25],
        ['Vóley', 'externa', 2, 'Gimnasio cubierto', ['Lun', 'Mie'], '20:00', '21:30', 20],
        ['Hockey', 'interna', 3, 'Cancha 2 (hockey)', ['Mar', 'Jue'], '19:00', '20:30', 24],
        ['Aquagym', 'interna', 0, 'Pileta olímpica', ['Mar', 'Jue'], '09:00', '10:00', 20],
        ['Básquet', 'externa', 4, 'Gimnasio cubierto', ['Vie', 'Sab'], '19:00', '20:30', 20],
        ['Atletismo', 'interna', 5, 'Pista de atletismo', ['Lun', 'Mie', 'Vie'], '08:00', '09:00', 30],
        ['Gimnasia adultos mayores', 'interna', 5, 'SUM', ['Mar', 'Jue'], '10:00', '11:00', 25],
      ];
      const acts = await m.getRepository(Actividad).save(ACT.map(([nombre, tipo, p, e, dias, horaDesde, horaHasta, cupo]) => ({
        nombre, tipo, profesorId: profes[p].id, espacioId: esp.get(e)!, dias, horaDesde, horaHasta, cupo,
      })));
      // las disciplinas que ofrece el complejo (los profes eligen de esta lista)
      await m.query("INSERT IGNORE INTO disciplinas (nombre) VALUES ('Fútbol'), ('Funcional'), ('Natación'), ('Yoga')");
      await m.query('INSERT IGNORE INTO disciplinas (nombre) SELECT DISTINCT nombre FROM actividades');
      await m.getRepository(Solicitud).save([
        { profesorId: profes[2].id, tipo: 'cambio' as const, actividadId: acts[2].id, dias: ['Lun', 'Mie'], horaDesde: '21:00', horaHasta: '22:30',
          detalle: 'Vóley: pasar de Lun, Mié · 20:00 a 21:30 a Lun, Mié 21:00–22:30.' },
        { profesorId: profes[6].id, tipo: 'nueva' as const, nombre: 'Funcional', espacioId: esp.get('SUM')!, dias: ['Mar', 'Jue'],
          horaDesde: '20:00', horaHasta: '21:00', cupo: 20, detalle: 'Funcional · Mar, Jue 20:00–21:00 · SUM · cupo 20.' },
      ]);

      // ---- personas
      const usados = new Set<string>();
      for (let i = 0; i < 140; i++) {
        const servicio = i < 70 ? 'actividad' : i < 110 ? 'pileta' : 'colonia';
        const act = servicio === 'actividad' ? acts[i % 8] : null;
        const rango = act ? ({ 1: [7, 12], 3: [12, 28], 7: [62, 80] } as Record<number, number[]>)[i % 8] ?? [16, 50] : servicio === 'pileta' ? [18, 62] : [5, 12];
        const ed = rint(rango[0], rango[1]);
        const y = anio - ed;
        const nac = `${y}-${String(rint(1, 11)).padStart(2, '0')}-${String(rint(1, 28)).padStart(2, '0')}`;
        let dni = String(Math.max(4500000, Math.round(35e6 + (y - 1990) * 750000 + rint(0, 700000))));
        while (usados.has(dni) || dni === CUENTAS_DEMO.usuario.usuario) dni = String(Number(dni) + 1);
        usados.add(dni);
        const pend = servicio === 'actividad' ? false : rnd() < (servicio === 'colonia' ? 0.3 : 0.07);
        const r2 = rnd();
        let descuento = ed >= 18 && r2 < 0.05 ? 'univ' : ed >= 18 && r2 < 0.12 ? 'muni' : '';
        let plan = servicio === 'pileta' ? pickW([['pm', 50], ['pt', 18], ['f2m', 15], ['f4m', 5], ['f2t', 8], ['f4t', 4]]) : null;
        const unico = servicio === 'colonia' || !!plan?.endsWith('t');
        let vence: string | null = pend ? null : servicio === 'colonia' ? colonia.fin : unico ? pileta.fin : servicio === 'pileta' ? sumarDias(hoy, rint(-25, 35)) : null;
        let discapacidad = rnd() < 0.05;
        const esLucia = i === 70;
        const p = await m.getRepository(Persona).save({
          dni: esLucia ? CUENTAS_DEMO.usuario.usuario : dni,
          apellido: esLucia ? 'Fernández' : pick(APE),
          nombre: esLucia ? 'Lucía' : pick(NOM),
          domicilio: esLucia ? 'Laprida 845' : `${pick(CALLE)} ${rint(100, 2900)}`,
          obraSocial: esLucia ? 'Subsidio de Salud' : pick(OS),
          fechaNacimiento: esLucia ? '1990-05-12' : nac,
          telefono: esLucia ? '381 555-0150' : `381 ${rint(400, 699)}-${rint(1000, 9999)}`,
          telefonoDe: ed < 18 ? pick(['Madre', 'Padre', 'Tutor/a']) : 'Titular',
          discapacidad: esLucia ? false : discapacidad,
          tipoDiscapacidad: !esLucia && discapacidad ? pick(DISC) : null,
          creadaEn: `${sumarDias(hoy, -rint(5, 420))} 10:00:00`,
        });
        if (esLucia) {
          plan = 'pm'; descuento = ''; vence = sumarDias(hoy, 4); discapacidad = false;
        }
        const integrantes = plan?.startsWith('f')
          ? Array.from({ length: plan.includes('4') ? rint(3, 4) : 2 }, () => `${pick(APE)}, ${pick(NOM)}`).join('\n') : null;
        const ins = await m.getRepository(Inscripcion).save({
          personaId: p.id, servicio, actividadId: act?.id ?? null, plan, integrantes,
          hermanos: servicio === 'colonia' && rnd() < 0.2 ? 2 : 1,
          descuento: servicio === 'actividad' || p.discapacidad ? '' : descuento,
          pagoMes: servicio === 'actividad' && rnd() < 0.8,
          estadoPago: servicio === 'actividad' || p.discapacidad || !pend ? 'ok' as const : 'pendiente' as const,
          vence: p.discapacidad ? null : vence,
        });
        const total = CatalogoService.importe(ins, p.discapacidad, precios).total;
        await m.getRepository(Inscripcion).update(ins.id, { importe: total });
        if (servicio !== 'actividad' && !pend && !p.discapacidad && vence) {
          const pagos = [{ inscripcionId: ins.id, fecha: unico ? sumarDias(hoy, -rint(3, 20)) : sumarMes(vence, -1), monto: total, medio: pick(['Transferencia', 'Transferencia', 'Depósito']), registradoPor: 'Administración' }];
          if (!unico && rnd() < 0.6) pagos.push({ inscripcionId: ins.id, fecha: sumarMes(vence, -2), monto: total, medio: 'Transferencia', registradoPor: 'Administración' });
          await m.getRepository(Pago).save(pagos);
        }
        // comprobantes esperando revisión (como en la maqueta)
        const est = estadoInscripcion(ins, p.discapacidad);
        if (!esLucia && servicio !== 'actividad' && !p.discapacidad && ['vencido', 'proximo', 'pendiente'].includes(est) && rnd() < 0.35) {
          await m.getRepository(Comprobante).save({ inscripcionId: ins.id, monto: rnd() < 0.2 ? total - 5000 : total, fecha: sumarDias(hoy, -rint(0, 2)), archivo: 'ejemplo.pdf' });
        }
        await m.getRepository(Carnet).save({ personaId: p.id, token: nuevoToken() });
        await m.getRepository(Cuenta).save({
          usuario: p.dni, claveHash: esLucia ? hashUsuario : hashResto, rol: 'usuario' as const, personaId: p.id,
          nombreVisible: `${p.nombre} ${p.apellido}`, debeCambiarClave: !esLucia,
        });
      }

      // ---- colegios
      const chicos = (n: number, colegioId: number) => Array.from({ length: n }, () => {
        const y = rint(anio - 13, anio - 7);
        return { colegioId, dni: String(Math.round(35e6 + (y - 1990) * 750000 + rint(0, 700000))), apellido: pick(APE), nombre: pick(NOM),
          fechaNacimiento: `${y}-${String(rint(1, 12)).padStart(2, '0')}-${String(rint(1, 28)).padStart(2, '0')}` };
      });
      const cols = await m.getRepository(Colegio).save([
        { nombre: 'Escuela Los Lapachos', contacto: 'Secretaría · 381 555-0201', codigo: 'COL-0001', linkToken: randomBytes(18).toString('base64url'), estado: 'por_aprobar' as const, comprobante: 'ejemplo.pdf', enviadoEn: sumarDias(hoy, -1) },
        { nombre: 'Colegio Las Yungas', contacto: 'Dirección · 381 555-0202', codigo: 'COL-0002', linkToken: randomBytes(18).toString('base64url'), estado: 'esperando' as const },
        { nombre: 'Instituto del Parque', contacto: 'Preceptoría · 381 555-0203', codigo: 'COL-0003', linkToken: randomBytes(18).toString('base64url'), estado: 'aprobado' as const, comprobante: 'ejemplo.pdf', enviadoEn: sumarDias(hoy, -12), aprobadoEn: sumarDias(hoy, -10) },
      ]);
      await m.getRepository(ColegioAlumno).save([...chicos(18, cols[0].id), ...chicos(24, cols[2].id)]);

      // ---- alquileres
      await m.getRepository(Alquiler).save([
        { espacioId: esp.get('Cancha 1 (fútbol 5)')!, fecha: sumarDias(hoy, 1), horaDesde: '21:00', horaHasta: '22:00', nombre: 'Ramiro Costilla', dni: '36222111', contacto: '381 555-0301', notaArchivo: 'ejemplo.pdf', comprobanteArchivo: 'ejemplo.pdf', estado: 'confirmada' as const },
        { espacioId: esp.get('Gimnasio cubierto')!, fecha: sumarDias(hoy, 6), horaDesde: '10:00', horaHasta: '13:00', nombre: 'Asociación vecinal Barrio Norte', dni: '30111999', contacto: '381 555-0302', notaArchivo: 'ejemplo.pdf', estado: 'falta_comprobante' as const },
        { espacioId: esp.get('SUM')!, fecha: sumarDias(hoy, 3), horaDesde: '15:00', horaHasta: '17:00', nombre: 'Natalia Bulacio', dni: '38444555', contacto: '381 555-0303', notaArchivo: 'ejemplo.pdf', comprobanteArchivo: 'ejemplo.pdf', estado: 'confirmada' as const },
        { espacioId: esp.get('Cancha 2 (hockey)')!, fecha: sumarDias(hoy, -3), horaDesde: '16:00', horaHasta: '18:00', nombre: 'Club Social Ejemplo', dni: '30555666', contacto: '381 555-0304', notaArchivo: 'ejemplo.pdf', comprobanteArchivo: 'ejemplo.pdf', estado: 'confirmada' as const },
      ]);
    });
  }
}

@Module({ providers: [DemoService] })
export class DemoModule {}
