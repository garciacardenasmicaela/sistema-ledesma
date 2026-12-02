import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { conMensaje } from '@core/http/contexto';
import { Credenciales } from '@core/models';
import { UiService } from './ui.service';

export interface Miembro { id: number; usuario: string; nombreVisible: string; rol: 'admin' | 'control'; activa: boolean; creadaEn: string }
export interface Historial { id: number; tipo: string; periodo: string; titulo: string; desde: string; hasta: string; resumen: string; registros: number; csv: string | null; generadoEn: string }
export interface EstadoSistema {
  ok: boolean;
  avisos: { nivel: 'error' | 'aviso'; texto: string }[];
  respaldo: { fecha: string; bytes: number; horas: number; cantidad: number; carpeta: string } | null;
  disco: { libre: number; total: number } | null;
  espacio: { archivos: number; base: number };
  tareas: { tarea: string; nombre: string; cuando: string; ok: boolean; detalle: string }[];
  errores: { cuando: string; donde: string; mensaje: string }[];
  encendidoHace: number;
  version: string;
}

/** Equipo (admins y portería), historiales y estado del sistema. */
@Injectable({ providedIn: 'root' })
export class SistemaService {
  private http = inject(HttpClient);
  private ui = inject(UiService);

  equipo() {
    return this.http.get<Miembro[]>('/api/auth/equipo');
  }
  crearMiembro(d: { usuario: string; nombreVisible: string; rol: 'admin' | 'control' }) {
    return this.http.post<Credenciales & { id: number }>('/api/auth/cuentas', d, { context: conMensaje('Cuenta creada con éxito.') });
  }
  estadoMiembro(id: number, activa: boolean) {
    return this.http.patch(`/api/auth/cuentas/${id}`, { activa }, { context: conMensaje(activa ? 'Cuenta activada.' : 'Cuenta dada de baja.') });
  }
  blanquear(id: number) {
    return this.http.post<Credenciales>(`/api/auth/cuentas/${id}/nueva-clave`, {}, { context: conMensaje('Clave temporal generada.') });
  }

  historiales() {
    return this.http.get<Historial[]>('/api/historiales');
  }
  cerrarTemporada(tipo: 'pileta' | 'colonia') {
    return this.http.post<{ periodo?: string; registros?: number; mensaje?: string }>(`/api/historiales/temporada/${tipo}`, {}, { context: conMensaje('Temporada cerrada. El historial ya está en Historiales.') });
  }
  async descargar(h: Historial, formato: 'pdf' | 'csv') {
    try {
      const blob = await firstValueFrom(this.http.get(`/api/historiales/${h.id}/${formato}`, { responseType: 'blob' }));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${h.tipo}-${h.periodo}.${formato}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      this.ui.ok(`Descargando ${a.download}`);
    } catch (e) {
      this.ui.error(e, 'No se pudo descargar el historial.');
    }
  }

  estado() {
    return this.http.get<EstadoSistema>('/api/sistema/estado');
  }
}
