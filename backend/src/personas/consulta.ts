import { sumarDias } from '../common/fechas';
import { HABILITADOS } from './estado';

/**
 * Estado de pago calculado dentro de MySQL/MariaDB, para filtrar, contar y paginar
 * sin traer todas las personas a memoria. Replica exactamente `estadoInscripcion` / `estadoPersona`.
 *
 *  - ie: una fila por inscripción activa con su estado.
 *  - pe: una fila por persona con el estado que manda (la primera inscripción que habilita; si no, la primera).
 */
export function cteEstados(hoy: string) {
  const hab = HABILITADOS.map((e) => `'${e}'`).join(',');
  const sql = `
    WITH ie AS (
      SELECT i.id, i.persona_id, i.servicio, i.vence, p.cuota_mes AS cuota,
        CASE
          WHEN p.discapacidad = 1 OR p.autorizada_director = 1 THEN 'exento'
          WHEN i.servicio = 'actividad' THEN IF(p.cuota_mes = 1, 'pago', 'nopago')
          WHEN i.estado_pago = 'pendiente' OR i.vence IS NULL THEN 'pendiente'
          WHEN i.vence < ? THEN 'vencido'
          WHEN i.vence <= ? THEN 'proximo'
          ELSE 'aldia'
        END AS est
      FROM inscripciones i JOIN personas p ON p.id = i.persona_id
      WHERE i.activa = 1
    ),
    pe AS (
      SELECT persona_id,
        CASE
          WHEN MAX(est = 'exento') = 1 THEN 'exento'
          WHEN MAX(cuota) = 0 THEN 'nopago' -- sin la cuota básica del mes no está habilitada
          ELSE COALESCE(
            SUBSTRING_INDEX(GROUP_CONCAT(CASE WHEN est IN (${hab}) THEN est END ORDER BY id), ',', 1),
            SUBSTRING_INDEX(GROUP_CONCAT(est ORDER BY id), ',', 1)
          )
        END AS estado
      FROM ie GROUP BY persona_id
    )`;
  return { sql, params: [hoy, sumarDias(hoy, 7)], habilitados: hab };
}

/** Partes en tandas para no armar un IN (…) gigante. */
export function enTandas<T>(lista: T[], tam = 1000): T[][] {
  const r: T[][] = [];
  for (let i = 0; i < lista.length; i += tam) r.push(lista.slice(i, i + tam));
  return r;
}
