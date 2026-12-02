import { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap } from 'rxjs';
import { comprimirFormulario } from '@core/utils/imagenes';

/**
 * Antes de subir cualquier formulario con fotos (comprobantes, certificados, notas, foto del profe),
 * las comprime en el navegador. Así se suben más rápido con datos móviles y ocupan menos en el servidor.
 */
export const compresionInterceptor: HttpInterceptorFn = (req, next) => {
  if (!(req.body instanceof FormData)) return next(req);
  return from(comprimirFormulario(req.body)).pipe(switchMap((body) => next(body === req.body ? req : req.clone({ body }))));
};
