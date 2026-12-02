import { Routes } from '@angular/router';
import { rolGuard } from '@core/guards/rol.guard';
import { Shell } from '@layout/shell/shell';

/** Rutas raíz: páginas públicas y, dentro del layout, un archivo de rutas por cada rol. */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'ingresar' },
  { path: '', loadChildren: () => import('@pages/publico/publico.routes').then((m) => m.PUBLICO_ROUTES) },
  {
    path: '',
    component: Shell,
    children: [
      { path: 'admin', canActivate: [rolGuard('admin')], loadChildren: () => import('@pages/admin/admin.routes').then((m) => m.ADMIN_ROUTES) },
      { path: 'profe', canActivate: [rolGuard('profesor')], loadChildren: () => import('@pages/profe/profe.routes').then((m) => m.PROFE_ROUTES) },
      { path: 'mi', canActivate: [rolGuard('usuario')], loadChildren: () => import('@pages/usuario/usuario.routes').then((m) => m.USUARIO_ROUTES) },
      {
        path: 'escanear',
        canActivate: [rolGuard('admin', 'profesor', 'control')],
        loadComponent: () => import('@pages/escanear/escanear').then((m) => m.Escanear),
      },
      {
        path: 'clave',
        canActivate: [rolGuard('admin', 'profesor', 'usuario', 'control')],
        loadComponent: () => import('@pages/publico/cambiar-clave/cambiar-clave').then((m) => m.CambiarClave),
      },
    ],
  },
  { path: '**', redirectTo: 'ingresar' },
];
