import { HttpClient } from '@angular/common/http';
import { conMensaje } from '@core/http/contexto';
import { inject, Injectable } from '@angular/core';
import { Alquiler, AlquilerAnual } from '@core/models';
import { archivoForm } from '@core/utils/formato';

export interface NuevoAlquiler {
  espacioId: number;
  fecha: string;
  horaDesde: string;
  horaHasta: string;
  nombre: string;
  dni: string;
  contacto: string;
}

@Injectable({ providedIn: 'root' })
export class AlquileresService {
  private http = inject(HttpClient);
  private url = '/api/alquileres';

  listar() {
    return this.http.get<Alquiler[]>(this.url);
  }
  crear(datos: NuevoAlquiler, nota: File | null, comprobante: File | null) {
    const fd = new FormData();
    Object.entries(datos).forEach(([k, v]) => fd.append(k, String(v)));
    if (nota) fd.append('nota', nota);
    if (comprobante) fd.append('comprobante', comprobante);
    return this.http.post<{ id: number }>(this.url, fd, { context: conMensaje('Reserva guardada con éxito.') });
  }
  subirComprobante(id: number, archivo: File) {
    return this.http.post(`${this.url}/${id}/comprobante`, archivoForm(archivo), { context: conMensaje('Comprobante subido con éxito.') });
  }
  cancelar(id: number) {
    return this.http.post(`${this.url}/${id}/cancelar`, {}, { context: conMensaje('Reserva cancelada.') });
  }
  /** Años archivados (un PDF por año). */
  historial() {
    return this.http.get<AlquilerAnual[]>(`${this.url}/historial`);
  }
  pdfHistorial(anio: number) {
    return this.http.get(`${this.url}/historial/${anio}/pdf`, { responseType: 'blob' });
  }
  urlArchivo(id: number, cual: 'nota' | 'comprobante') {
    return `${this.url}/${id}/archivo/${cual}`;
  }
}
