import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createConnection, Connection } from 'mysql2/promise';
import { hoyISO } from '../src/common/fechas';
import { cteEstados } from '../src/personas/consulta';
import { estadoInscripcion, estadoPersona } from '../src/personas/estado';

/** Lee backend/.env sin dependencias. */
function env(): Record<string, string> {
  try {
    const txt = readFileSync(join(__dirname, '..', '..', '.env'), 'utf8');
    return Object.fromEntries(txt.split('\n').filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
  } catch {
    return {};
  }
}

/**
 * Integración con la base real: el estado que calcula MySQL para filtrar y paginar
 * tiene que ser idéntico al que calcula TypeScript para cada persona.
 * Si MySQL no está prendido, se saltea (no falla).
 */
describe('Integración con MySQL', () => {
  let db: Connection | null = null;

  before(async () => {
    const e = env();
    try {
      db = await createConnection({
        host: e.DB_HOST ?? 'localhost', port: Number(e.DB_PORT ?? 3306), user: e.DB_USER ?? 'root', password: e.DB_PASS ?? '',
        database: e.DB_NAME ?? 'ledesma', dateStrings: true, connectTimeout: 3000,
      });
    } catch {
      db = null;
    }
  });
  after(async () => { await db?.end(); });

  it('el estado de pago en SQL coincide con el de TypeScript para todas las personas', async (t) => {
    if (!db) return t.skip('MySQL no está disponible');
    const hoy = hoyISO();
    const cte = cteEstados(hoy);
    const [sql] = await db.query(`${cte.sql} SELECT p.id, COALESCE(pe.estado, 'pendiente') AS estado FROM personas p LEFT JOIN pe ON pe.persona_id = p.id`, cte.params);
    const [filas] = await db.query(
      `SELECT p.id, (p.discapacidad = 1 OR p.autorizada_director = 1) AS discapacidad, p.cuota_mes, i.id AS iid, i.servicio, i.pago_mes, i.estado_pago, i.vence
       FROM personas p LEFT JOIN inscripciones i ON i.persona_id = p.id AND i.activa = 1 ORDER BY p.id, i.id`,
    );
    const porPersona = new Map<number, string[]>();
    const cuota = new Map<number, { exento: boolean; cuotaMes: boolean }>();
    for (const f of filas as { id: number; discapacidad: number; cuota_mes: number; iid: number | null; servicio: 'actividad' | 'pileta' | 'colonia'; pago_mes: number; estado_pago: 'ok' | 'pendiente'; vence: string | null }[]) {
      const lista = porPersona.get(f.id) ?? [];
      if (f.iid != null) lista.push(estadoInscripcion({ servicio: f.servicio, pagoMes: !!f.pago_mes, estadoPago: f.estado_pago, vence: f.vence }, !!f.discapacidad, hoy));
      porPersona.set(f.id, lista);
      cuota.set(f.id, { exento: !!Number(f.discapacidad), cuotaMes: !!Number(f.cuota_mes) });
    }
    const distintas = (sql as { id: number; estado: string }[]).filter((r) => estadoPersona((porPersona.get(r.id) ?? []) as never, cuota.get(r.id)).estado !== r.estado);
    assert.equal(distintas.length, 0, `Personas con estado distinto: ${distintas.map((d) => d.id).join(', ')}`);
    assert.ok(porPersona.size > 0, 'la base no tiene personas para comparar');
  });

  it('no hay actividades con más inscriptos que cupo', async (t) => {
    if (!db) return t.skip('MySQL no está disponible');
    const [r] = await db.query(`SELECT a.nombre, a.cupo, COUNT(i.id) AS n FROM actividades a JOIN inscripciones i ON i.actividad_id = a.id AND i.activa = 1 WHERE a.activa = 1 GROUP BY a.id HAVING n > a.cupo`);
    assert.deepEqual(r, []);
  });

  it('cada persona tiene a lo sumo un carnet activo', async (t) => {
    if (!db) return t.skip('MySQL no está disponible');
    const [r] = await db.query(`SELECT persona_id, COUNT(*) AS n FROM carnets WHERE activo = 1 GROUP BY persona_id HAVING n > 1`);
    assert.deepEqual(r, []);
  });
});
