import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, inject, Injectable, Injector } from '@angular/core';
import { UiService } from '@core/services/ui.service';

/** Atrapa cualquier error que no se haya manejado y avisa con una alerta en vez de romper la pantalla. */
@Injectable()
export class ErroresGlobales implements ErrorHandler {
  private injector = inject(Injector);

  handleError(error: unknown): void {
    console.error(error);
    try {
      const e = (error as { rejection?: unknown })?.rejection ?? error;
      // los errores del servidor ya muestran su alerta en el interceptor
      if (e instanceof HttpErrorResponse) return;
      this.injector.get(UiService).error('Ocurrió un error inesperado. Si se repite, recargá la página.');
    } catch {
      /* si ni siquiera se puede avisar, queda en la consola */
    }
  }
}
