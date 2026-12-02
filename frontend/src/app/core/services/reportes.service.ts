import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Reporte, ResumenInicio } from '@core/models';

/** Números del inicio del admin y de la pantalla Reportes. */
@Injectable({ providedIn: 'root' })
export class ReportesService {
  private http = inject(HttpClient);

  inicio() {
    return this.http.get<ResumenInicio>('/api/inicio');
  }
  reportes() {
    return this.http.get<Reporte>('/api/reportes');
  }
}
