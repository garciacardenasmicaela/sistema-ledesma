import { nombrePlan } from '../catalogo/catalogo.service';
import { diasHasta, hoyISO } from '../common/fechas';
import { Inscripcion } from '../entidades';

/** Estados que ve el admin. Los 4 primeros habilitan el carnet. */
export type EstadoPago = 'aldia' | 'proximo' | 'pago' | 'exento' | 'vencido' | 'pendiente' | 'nopago';
export const HABILITADOS: EstadoPago[] = ['aldia', 'proximo', 'pago', 'exento'];
export const ESTADO_TEXTO: Record<EstadoPago, string> = {
  aldia: 'Al día', proximo: 'Vence pronto', vencido: 'Vencido', pendiente: 'Pago pendiente',
  pago: 'Pagó el mes', nopago: 'No pagó el mes', exento: 'Sin cargo',
};

/** `hoy` es opcional: se pasa en los tests para que el resultado no dependa del día en que se corren. */
export function estadoInscripcion(i: Pick<Inscripcion, 'servicio' | 'pagoMes' | 'estadoPago' | 'vence'>, discapacidad: boolean, hoy = hoyISO()): EstadoPago {
  if (discapacidad) return 'exento'; // con certificado no abona nada
  if (i.servicio === 'actividad') return i.pagoMes ? 'pago' : 'nopago'; // talonario del complejo
  if (i.estadoPago === 'pendiente' || !i.vence) return 'pendiente';
  const d = diasHasta(i.vence, hoy);
  if (d < 0) return 'vencido';
  if (d <= 7) return 'proximo';
  return 'aldia';
}

/**
 * Estado de la persona: sin cargo si está exenta; si no pagó la cuota básica del mes, "No pagó el mes";
 * si no, la primera inscripción que la habilita manda.
 */
export function estadoPersona(estados: EstadoPago[], cuota?: { exento: boolean; cuotaMes: boolean }): { estado: EstadoPago; habilitado: boolean } {
  if (cuota?.exento && estados.length) return { estado: 'exento', habilitado: true };
  if (cuota && !cuota.cuotaMes && estados.length) return { estado: 'nopago', habilitado: false };
  const ok = estados.find((e) => HABILITADOS.includes(e));
  return { estado: ok ?? estados[0] ?? 'pendiente', habilitado: !!ok };
}

export function detalleInscripcion(i: Pick<Inscripcion, 'servicio' | 'plan' | 'hermanos'> & { actividad?: { nombre: string } | null }) {
  // sin clase todavía: está inscripta en actividades y el profe la suma a su lista
  if (i.servicio === 'actividad') return i.actividad?.nombre ?? 'Actividades';
  if (i.servicio === 'pileta') return 'Pileta · ' + nombrePlan(i.plan);
  return i.hermanos > 1 ? `Colonia de verano · ${i.hermanos} hermanos` : 'Colonia de verano';
}

export const SERVICIO_TEXTO = { actividad: 'Actividad', pileta: 'Pileta', colonia: 'Colonia' } as const;

/** ¿No paga nada? Con certificado de discapacidad o autorizada por el director. */
export const exento = (p: { discapacidad?: boolean | null; autorizadaDirector?: boolean | null } | null | undefined) =>
  !!p?.discapacidad || !!p?.autorizadaDirector;
