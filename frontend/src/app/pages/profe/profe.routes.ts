import { Routes } from '@angular/router';

export const PROFE_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./inicio/inicio').then((m) => m.ProfeInicio), title: 'Mis clases' },
  { path: 'alumnos', loadComponent: () => import('./alumnos/alumnos').then((m) => m.ProfeAlumnos), title: 'Mis alumnos' },
  { path: 'alumnos/:id', loadComponent: () => import('./alumnos/alumnos').then((m) => m.ProfeAlumnos), title: 'Mis alumnos' },
  { path: 'horarios', loadComponent: () => import('./horarios/horarios').then((m) => m.ProfeHorarios), title: 'Disciplinas y horarios' },
  { path: 'perfil', loadComponent: () => import('./perfil/perfil').then((m) => m.ProfePerfil), title: 'Mi perfil' },
];
