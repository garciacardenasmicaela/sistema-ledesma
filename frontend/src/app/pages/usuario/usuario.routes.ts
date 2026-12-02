import { Routes } from '@angular/router';

export const USUARIO_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'carnet' },
  { path: 'carnet', loadComponent: () => import('./carnet/carnet').then((m) => m.MiCarnet), title: 'Mi carnet' },
  { path: 'pagos', loadComponent: () => import('./pagos/pagos').then((m) => m.MisPagos), title: 'Mis pagos' },
  { path: 'inscripciones', loadComponent: () => import('./inscripciones/inscripciones').then((m) => m.MisInscripciones), title: 'Mis inscripciones' },
  { path: 'datos', loadComponent: () => import('./datos/datos').then((m) => m.MisDatos), title: 'Mis datos' },
];
