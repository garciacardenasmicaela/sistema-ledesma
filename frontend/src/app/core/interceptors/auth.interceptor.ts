import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '@core/services/auth.service';
import { catchError, throwError } from 'rxjs';

/** Pedidos que no deben cerrar la sesión si responden 401. */
const SIN_CIERRE = ['/api/auth/login', '/api/auth/cambiar-clave', '/api/auth/salir'];

/**
 * - La sesión viaja en una cookie httpOnly (el navegador la manda sola): acá no se maneja ningún token.
 * - Se agrega el encabezado de la app, que el servidor exige para aceptar cambios (protección CSRF).
 * - Si la sesión venció, se cierra y se vuelve al ingreso.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const propio = req.url.startsWith('/api');
  const pedido = propio ? req.clone({ withCredentials: true, setHeaders: { 'X-Requested-With': 'ledesma' } }) : req;
  return next(pedido).pipe(
    catchError((e: HttpErrorResponse) => {
      if (e.status === 401 && auth.sesion() && !SIN_CIERRE.some((u) => req.url.startsWith(u))) auth.salir();
      return throwError(() => e);
    }),
  );
};
