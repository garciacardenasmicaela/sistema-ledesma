import { HttpClient } from '@angular/common/http';
import { enSegundoPlano, silencioso } from '@core/http/contexto';
import { inject, Injectable } from '@angular/core';
import { Padron, Verificacion } from '@core/models';

@Injectable({ providedIn: 'root' })
export class CarnetsService {
  private http = inject(HttpClient);

  /** Lo que abre el QR: si está habilitado (y los datos, si es personal del complejo) */
  verificar(token: string) {
    return this.http.get<Verificacion>(`/api/carnets/verificar/${encodeURIComponent(token)}`, { context: silencioso() });
  }

  /** Padrón de carnets activos para verificar sin conexión (portería y administración). */
  padron() {
    return this.http.get<Padron>('/api/carnets/padron', { context: enSegundoPlano() });
  }

  /** Saca el token de lo que leyó la cámara (link /c/<token> o el token solo) */
  tokenDe(texto: string) {
    return texto.match(/\/c\/([A-Za-z0-9_-]{16})/)?.[1] ?? texto.match(/^[A-Za-z0-9_-]{16}$/)?.[0] ?? null;
  }
}
