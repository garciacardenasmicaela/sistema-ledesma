import { HttpClient } from '@angular/common/http';
import { conMensaje, silencioso } from '@core/http/contexto';
import { inject, Injectable } from '@angular/core';
import { AlumnoColegio, Colegio, ColegioDetalle, ColegioPublico } from '@core/models';

@Injectable({ providedIn: 'root' })
export class ColegiosService {
  private http = inject(HttpClient);
  private url = '/api/colegios';

  listar() {
    return this.http.get<Colegio[]>(this.url);
  }
  crear(datos: { nombre: string; contacto: string }) {
    return this.http.post<{ id: number; codigo: string; linkToken: string }>(this.url, datos, { context: conMensaje('Colegio creado con éxito.') });
  }
  detalle(id: number) {
    return this.http.get<ColegioDetalle>(`${this.url}/${id}`);
  }
  aprobar(id: number) {
    return this.http.post<{ alumnos: number }>(`${this.url}/${id}/aprobar`, {}, { context: conMensaje('Listado del colegio aprobado.') });
  }
  rechazar(id: number) {
    return this.http.post(`${this.url}/${id}/rechazar`, {}, { context: conMensaje('Listado del colegio rechazado.') });
  }
  urlComprobante(id: number) {
    return `${this.url}/${id}/comprobante`;
  }
  /** Link que se le manda al colegio para cargar alumnos */
  link(token: string) {
    return `${location.origin}/colegio/${token}`;
  }

  // ---- link público (sin sesión)
  publico(token: string) {
    return this.http.get<ColegioPublico>(`/api/publico/colegios/${encodeURIComponent(token)}`, { context: silencioso() });
  }
  enviarCarga(token: string, alumnos: AlumnoColegio[], comprobante: File) {
    const fd = new FormData();
    fd.append('alumnos', JSON.stringify(alumnos));
    fd.append('archivo', comprobante);
    return this.http.post<{ ok: boolean; alumnos: number }>(`/api/publico/colegios/${encodeURIComponent(token)}`, fd, { context: conMensaje('Listado enviado con éxito.') });
  }
}
