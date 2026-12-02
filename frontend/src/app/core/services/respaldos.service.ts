import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { conMensaje } from '@core/http/contexto';

export interface Respaldo { nombre: string; fecha: string; bytes: number }

/** Respaldos de la base de datos. */
@Injectable({ providedIn: 'root' })
export class RespaldosService {
  private http = inject(HttpClient);
  private url = '/api/respaldos';

  listar() {
    return this.http.get<{ carpeta: string; respaldos: Respaldo[] }>(this.url);
  }
  crear() {
    return this.http.post<Respaldo>(this.url, {}, { context: conMensaje('Respaldo creado con éxito.') });
  }
  descargar(nombre: string) {
    return this.http.get(`${this.url}/${encodeURIComponent(nombre)}`, { responseType: 'blob' });
  }
}
