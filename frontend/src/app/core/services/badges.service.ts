import { HttpClient } from '@angular/common/http';
import { enSegundoPlano } from '@core/http/contexto';
import { inject, Injectable, signal } from '@angular/core';
import { AuthService } from './auth.service';

/** Contadores rojos del menú (comprobantes, pedidos, colegios). */
@Injectable({ providedIn: 'root' })
export class BadgesService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  readonly contadores = signal<Record<string, number>>({});

  refrescar() {
    if (!this.auth.rol()) return;
    this.http.get<Record<string, number>>('/api/badges', { context: enSegundoPlano() }).subscribe({ next: (b) => this.contadores.set(b), error: () => {} });
  }
}
