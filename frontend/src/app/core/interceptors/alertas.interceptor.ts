import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { MENSAJE_EXITO, SIN_ALERTA_ERROR, SIN_ALERTA_EXITO } from '@core/http/contexto';
import { UiService } from '@core/services/ui.service';
import { catchError, tap, throwError } from 'rxjs';

const MUTACIONES = ['POST', 'PUT', 'PATCH', 'DELETE'];
const TEXTO_EXITO: Record<string, string> = {
  POST: 'Se guardó con éxito.',
  PUT: 'Los cambios se guardaron con éxito.',
  PATCH: 'Los cambios se guardaron con éxito.',
  DELETE: 'Se eliminó con éxito.',
};

/**
 * Alertas automáticas para cada pedido:
 *  - éxito en altas, cambios y bajas (la pantalla puede mostrar después un texto más preciso);
 *  - error en cualquier pedido que falle.
 */
export const alertasInterceptor: HttpInterceptorFn = (req, next) => {
  const ui = inject(UiService);
  return next(req).pipe(
    tap((ev) => {
      if (!(ev instanceof HttpResponse) || !MUTACIONES.includes(req.method) || req.context.get(SIN_ALERTA_EXITO)) return;
      try {
        ui.ok(req.context.get(MENSAJE_EXITO) ?? TEXTO_EXITO[req.method]);
      } catch (e) {
        console.error('No se pudo mostrar la alerta de éxito', e);
      }
    }),
    catchError((e: HttpErrorResponse) => {
      try {
        if (!req.context.get(SIN_ALERTA_ERROR) && e.status !== 401) ui.error(e);
        if (e.status === 401 && !req.context.get(SIN_ALERTA_ERROR)) ui.error('Tu sesión venció. Volvé a ingresar.');
      } catch (err) {
        console.error('No se pudo mostrar la alerta de error', err);
      }
      return throwError(() => e);
    }),
  );
};
