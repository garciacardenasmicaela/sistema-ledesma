import { HttpClient } from '@angular/common/http';
import { conMensaje } from '@core/http/contexto';
import { inject, Injectable } from '@angular/core';
import { Credenciales, NuevoProfesor, PerfilProfesor, Profesor } from '@core/models';
import { archivoForm } from '@core/utils/formato';

@Injectable({ providedIn: 'root' })
export class ProfesoresService {
  private http = inject(HttpClient);
  private url = '/api/profesores';

  listar() {
    return this.http.get<Profesor[]>(this.url);
  }
  crear(datos: NuevoProfesor) {
    return this.http.post<{ id: number; credenciales: Credenciales }>(this.url, datos, { context: conMensaje('Profesor dado de alta con éxito.') });
  }
  nuevaClave(id: number) {
    return this.http.post<Credenciales>(`${this.url}/${id}/nueva-clave`, {}, { context: conMensaje('Clave temporal generada.') });
  }
  /** Perfil del profe que inició sesión */
  yo() {
    return this.http.get<Profesor>(`${this.url}/yo`);
  }
  actualizarPerfil(datos: PerfilProfesor) {
    return this.http.patch<Profesor>(`${this.url}/yo`, datos, { context: conMensaje('Perfil actualizado con éxito.') });
  }
  subirFoto(archivo: File) {
    return this.http.post<Profesor>(`${this.url}/yo/foto`, archivoForm(archivo), { context: conMensaje('Foto actualizada con éxito.') });
  }
  urlFoto(foto: string | null) {
    return foto ? `/api/fotos/${foto}` : null;
  }
}
