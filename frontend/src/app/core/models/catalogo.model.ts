export interface Temporada {
  id: number;
  tipo: 'pileta' | 'colonia';
  nombre: string;
  inicio: string;
  fin: string;
  abierta: boolean;
  cupo: number | null;
  ocupados?: number;
}

export interface Tarifa {
  codigo: string;
  concepto: string;
  orden: number;
  /** monto vigente en pesos */
  precio: number;
}

/** Descuento que define la administración (codigo '' = sin descuento). */
export interface DescuentoCat { codigo: string; nombre: string; pct: number; requisito: string; activo?: boolean }
export interface Disciplina { id: number; nombre: string; activa: boolean }

export interface Catalogo {
  espacios: Espacio[];
  ajustes: Ajustes;
  tarifas: Tarifa[];
  precios: Record<string, number>;
  temporadas: { pileta: Temporada | null; colonia: Temporada | null };
  planes: { codigo: string; nombre: string }[];
  descuentos: DescuentoCat[];
  /** disciplinas activas (los profes eligen de acá) */
  disciplinas: Disciplina[];
  tiposDiscapacidad: string[];
  obrasSociales: string[];
}

export interface Espacio { id: number; nombre: string; activo: boolean }

/** Datos del complejo que el personal edita en Configuración. */
export interface Ajustes {
  telefono: string;
  direccion: string;
  horario: string;
  /** {nombre}, {servicio} y {vence} se reemplazan por los datos de la persona */
  mensajeVencimiento: string;
}
