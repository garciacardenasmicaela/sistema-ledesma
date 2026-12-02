import { EstadoPago, Servicio } from './persona.model';

/** Una fila por inscripción en la pantalla Pagos */
export interface FilaPago {
  inscripcionId: number;
  personaId: number;
  dni: string;
  apellido: string;
  nombre: string;
  telefono: string;
  servicio: Servicio;
  actividadId: number | null;
  detalle: string;
  estado: EstadoPago;
  total: number;
  vence: string | null;
  pagoMes: boolean;
  descuento?: string;
}

export interface ComprobanteAdmin {
  id: number;
  monto: number;
  fecha: string;
  estado: string;
  motivo: string | null;
  esPdf: boolean;
  inscripcionId: number;
  detalle: string;
  corresponde: number;
  persona: { id: number; dni: string; apellido: string; nombre: string };
}

export interface Rechazo {
  motivo: string;
  mensaje: string;
}

export type TabPagos = 'talonario' | 'proximo' | 'vencido' | 'pendiente' | 'aldia';

export interface FiltroPagos {
  tab: TabPagos;
  q?: string;
  pagoMes?: 'pago' | 'nopago' | '';
  actividadId?: number;
  pagina?: number;
  porPagina?: number;
}

export interface ResumenPagos {
  talonario: number;
  pagaron: number;
  proximo: number;
  vencido: number;
  pendiente: number;
  aldia: number;
}
