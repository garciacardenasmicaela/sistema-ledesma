import { Routes } from '@angular/router';

/** Páginas sin sesión: ingreso, primera clave, QR del carnet y link de colegios. */
export const PUBLICO_ROUTES: Routes = [
  { path: 'ingresar', loadComponent: () => import('./login/login').then((m) => m.Login) },
  { path: 'primera-clave', loadComponent: () => import('./cambiar-clave/cambiar-clave').then((m) => m.CambiarClave), data: { primera: true } },
  { path: 'c/:token', loadComponent: () => import('./verificar/verificar').then((m) => m.Verificar) },
  { path: 'colegio/:token', loadComponent: () => import('./colegio-carga/colegio-carga').then((m) => m.ColegioCarga) },
];
