import { HttpClient } from '@angular/common/http';
import { conMensaje } from '@core/http/contexto';
import { inject, Injectable, signal } from '@angular/core';
import { MiCuenta } from '@core/models';

/** Datos de la persona que inició sesión (se comparten entre sus pantallas). */
@Injectable({ providedIn: 'root' })
export class MiCuentaService {
  private http = inject(HttpClient);
  readonly yo = signal<MiCuenta | null>(null);
  readonly error = signal('');

  cargar() {
    this.http.get<MiCuenta>('/api/mi').subscribe({
      next: (d) => { this.yo.set(d); this.error.set(''); },
      error: () => this.error.set('No se pudieron cargar tus datos.'),
    });
  }

  subirComprobante(datos: { inscripcionId: number; monto: number; fecha: string; archivo: File }) {
    const fd = new FormData();
    fd.append('inscripcionId', String(datos.inscripcionId));
    fd.append('monto', String(datos.monto));
    fd.append('fecha', datos.fecha);
    fd.append('archivo', datos.archivo);
    return this.http.post<{ id: number }>('/api/mi/comprobantes', fd, { context: conMensaje('Comprobante enviado con éxito. Te avisamos cuando lo revisen.') });
  }
}
