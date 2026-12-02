import { BadRequestException } from '@nestjs/common';
import { sumarMes } from '../common/fechas';
import { Inscripcion } from '../entidades';

/**
 * Reglas de negocio puras (sin base de datos): se usan en los servicios y se prueban en test/.
 */

/** Actividad: ¿entra una persona más? */
export function validarCupoActividad(nombre: string, ocupados: number, cupo: number) {
  if (ocupados >= cupo) throw new BadRequestException(`${nombre} no tiene más lugares`);
}

/** Colonia: ¿entran estos chicos (hermanos incluidos)? */
export function validarCupoColonia(ocupados: number, pedidos: number, cupo: number) {
  if (ocupados + pedidos > cupo) throw new BadRequestException('No hay cupo suficiente en la colonia');
}

/**
 * Nuevo vencimiento al registrar un pago de pileta o colonia.
 *  - Colonia y planes de temporada de pileta ('…t'): vence el último día de la temporada.
 *  - Planes mensuales: un mes más. Si todavía estaba al día, se suma desde el vencimiento actual
 *    (no se pierden días por pagar antes); si estaba vencido o nunca pagó, desde hoy.
 */
export function calcularVencimiento(
  i: Pick<Inscripcion, 'servicio' | 'plan' | 'estadoPago' | 'vence'>,
  hoy: string,
  finTemporada: string | null,
): string {
  if (i.servicio === 'actividad') throw new BadRequestException('Las actividades se marcan con "Pagó / No pagó"');
  if (i.servicio === 'colonia' || i.plan?.endsWith('t')) {
    if (!finTemporada) throw new BadRequestException('Falta cargar la temporada');
    return finTemporada;
  }
  const desde = i.estadoPago === 'ok' && i.vence && i.vence >= hoy ? i.vence : hoy;
  return sumarMes(desde);
}
