export interface Alquiler {
  id: number;
  espacioId: number;
  espacio: string;
  fecha: string;
  horaDesde: string;
  horaHasta: string;
  nombre: string;
  dni: string;
  contacto: string;
  tieneNota: boolean;
  tieneComprobante: boolean;
  estado: 'confirmada' | 'falta_comprobante' | 'cancelada' | 'finalizada';
  estadoTexto: string;
  /** Respecto de hoy: para las etiquetas "Hoy", "Próximo" y "Ya pasó". */
  cuando: 'hoy' | 'proximo' | 'paso';
}

/** Un año de alquileres ya cerrado y pasado a PDF. */
export interface AlquilerAnual {
  anio: number;
  archivo: string;
  cantidad: number;
  realizadas: number;
  canceladas: number;
  generadoEn: string;
}
