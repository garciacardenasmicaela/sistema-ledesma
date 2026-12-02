import { Credenciales } from './auth.model';

export type EstadoPago = 'aldia' | 'proximo' | 'pago' | 'exento' | 'vencido' | 'pendiente' | 'nopago';
export type Servicio = 'actividad' | 'pileta' | 'colonia';

export interface InscripcionResumen {
  id: number;
  servicio: Servicio;
  detalle: string;
  estado: EstadoPago;
  vence: string | null;
  pagoMes: boolean;
  actividadId: number | null;
  total: number;
}

export interface PersonaResumen {
  id: number;
  dni: string;
  apellido: string;
  nombre: string;
  telefono: string;
  obraSocial: string | null;
  fechaNacimiento: string;
  discapacidad: boolean;
  /** autorizada por el director: no paga nada */
  autorizadaDirector?: boolean;
  /** cuota básica mensual: pagó este mes / cuánto es */
  cuotaMes?: boolean;
  cuotaTotal?: number;
  cuotaPct?: number;
  estado: EstadoPago;
  habilitado: boolean;
  servicio: Servicio | null;
  detalle: string;
  vence: string | null;
  carnetToken: string | null;
  creadaEn: string;
  inscripciones: InscripcionResumen[];
}

export interface PagoHistorial {
  id: number;
  fecha: string;
  monto: number;
  medio: string;
  registradoPor: string | null;
  tieneArchivo: boolean;
}

export interface InscripcionDetalle {
  id: number;
  servicio: Servicio;
  detalle: string;
  estado: EstadoPago;
  actividad: { id: number; nombre: string; dias: string[]; horaDesde: string; horaHasta: string; espacio: string; profesor: string | null } | null;
  plan: string | null;
  planNombre: string;
  integrantes: string[];
  hermanos: number;
  descuento: string;
  descuentoNombre: string;
  descuentoPct: number;
  tieneDescuentoArchivo: boolean;
  autorizadoPor: string | null;
  base: number;
  total: number;
  vence: string | null;
  pagoMes: boolean;
  estadoPago: 'pendiente' | 'ok';
  creadaEn: string;
  pagos: PagoHistorial[];
  comprobantePendiente: { id: number; monto: number; fecha: string } | null;
}

export interface PersonaDetalle extends Omit<PersonaResumen, 'inscripciones'> {
  domicilio: string | null;
  edad: number;
  telefonoDe: string;
  tipoDiscapacidad: string | null;
  tieneCertificado: boolean;
  inscripciones: InscripcionDetalle[];
}

/** Lo que se manda al dar de alta una persona */
export interface NuevaPersona {
  dni: string;
  apellido: string;
  nombre: string;
  fechaNacimiento: string;
  domicilio?: string;
  obraSocial?: string;
  telefono: string;
  telefonoDe: string;
  discapacidad: boolean;
  autorizadaDirector?: boolean;
  tipoDiscapacidad?: string;
  servicio: Servicio;
  actividadId?: number;
  plan?: string;
  integrantes?: string;
  hermanos?: number;
  descuento: string;
  autorizadoPor?: string;
}

export interface AltaRespuesta {
  id: number;
  inscripcionId: number;
  /** servicio (pileta / colonia) + cuota básica del mes si no la había pagado */
  total: number;
  servicioTotal: number;
  cuotaTotal: number;
  cuotaYaPagada: boolean;
  sinCargo: boolean;
  /** pagó en el momento de inscribirse (ya quedó registrado) */
  pago?: boolean;
  servicio: Servicio;
  detalle: string;
  /** null cuando se agregó un servicio a alguien que ya estaba en el sistema */
  credenciales: Credenciales | null;
}

/** Persona que ya está en el sistema (se le agrega el servicio, no se la carga de nuevo). */
export interface PersonaExistente {
  existe: true;
  id: number;
  dni: string;
  apellido: string;
  nombre: string;
  telefono: string;
  discapacidad: boolean;
  autorizadaDirector: boolean;
  exento: boolean;
  cuotaMes: boolean;
  cuotaTotal: number;
  inscripciones: { servicio: Servicio; actividadId: number | null; detalle: string }[];
}

export interface DatosContacto {
  domicilio: string;
  obraSocial: string;
  telefono: string;
  telefonoDe: string;
  autorizadaDirector?: boolean;
}

export interface Verificacion {
  valido: boolean;
  /** Si se verificó con el padrón guardado en el celular (sin conexión): fecha de ese padrón. */
  sinConexion?: string;
  habilitado?: boolean;
  estado?: EstadoPago;
  mensaje?: string;
  persona?: { apellido: string; nombre: string; dni: string; discapacidad: boolean };
  inscripciones?: { detalle: string; estado: EstadoPago; vence: string | null }[];
}

export interface MiComprobante {
  id: number;
  inscripcionId: number;
  monto: number;
  fecha: string;
  estado: 'pendiente' | 'aprobado' | 'rechazado';
  motivo: string | null;
  mensaje: string | null;
}

export interface MiCuenta extends PersonaDetalle {
  comprobantes: MiComprobante[];
}

/** Respuesta paginada del servidor. */
export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  porPagina: number;
}

export interface FiltroPersonas {
  q?: string;
  servicio?: string;
  estado?: string;
  habilitados?: boolean;
  pagina?: number;
  porPagina?: number;
  orden?: 'reciente' | 'apellido';
}

/** Un carnet del padrón offline (nombres cortos para que pese poco). */
export interface CarnetPadron {
  t: string; // token del QR
  a: string; // apellido
  n: string; // nombre
  d: string; // DNI
  x: boolean; // discapacidad
  e: EstadoPago;
  h: boolean; // habilitado
}

export interface Padron {
  generado: string;
  carnets: CarnetPadron[];
}
