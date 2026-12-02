import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Rol } from '@core/models';
import { AuthService } from '@core/services/auth.service';

/** Deja entrar solo a los roles indicados. Si tiene que cambiar la clave, primero eso. */
export const rolGuard =
  (...roles: Rol[]): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const rol = auth.rol();
    if (!rol) return router.parseUrl('/ingresar');
    if (auth.debeCambiarClave()) return router.parseUrl('/primera-clave');
    if (roles.includes(rol)) return true;
    return router.parseUrl(auth.inicioDe(rol));
  };
