import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { SIN_SPINNER } from '@core/http/contexto';
import { CargaService } from '@core/services/carga.service';
import { finalize } from 'rxjs';

/** Muestra el spinner global mientras haya pedidos al servidor. */
export const cargaInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(SIN_SPINNER)) return next(req);
  const carga = inject(CargaService);
  carga.empezar();
  return next(req).pipe(finalize(() => carga.terminar()));
};
