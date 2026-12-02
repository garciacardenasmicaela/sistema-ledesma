import { DataSource } from 'typeorm';
import { Config } from '../entidades';

/**
 * Anota en la tabla `config` cuándo corrió cada tarea automática y cómo le fue.
 * El panel "Estado del sistema" lo lee para avisar si algo dejó de funcionar.
 *   clave: tarea_<nombre>   valor: '2026-11-19T03:00:00.000Z|ok|detalle'
 */
export async function anotarTarea(ds: DataSource, nombre: string, ok: boolean, detalle = '') {
  try {
    const valor = `${new Date().toISOString()}|${ok ? 'ok' : 'error'}|${detalle}`.slice(0, 200);
    await ds.getRepository(Config).save({ clave: `tarea_${nombre}`.slice(0, 40), valor });
  } catch {
    /* anotar nunca debe romper la tarea */
  }
}

export async function leerTareas(ds: DataSource) {
  const filas = await ds.getRepository(Config).createQueryBuilder('c').where("c.clave LIKE 'tarea\\_%'").getMany();
  return filas.map((f) => {
    const [cuando, estado, ...resto] = f.valor.split('|');
    return { tarea: f.clave.slice(6), cuando, ok: estado === 'ok', detalle: resto.join('|') };
  });
}
