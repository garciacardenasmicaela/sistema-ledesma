import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./inicio/inicio').then((m) => m.AdminInicio), title: 'Inicio' },
  { path: 'usuarios', loadComponent: () => import('./usuarios/usuarios').then((m) => m.Usuarios), title: 'Usuarios y carnets' },
  { path: 'alta', loadComponent: () => import('./alta/alta').then((m) => m.Alta), title: 'Nueva inscripción' },
  { path: 'alta/:servicio', loadComponent: () => import('./alta/alta').then((m) => m.Alta), title: 'Nueva inscripción' },
  { path: 'personas/:id', loadComponent: () => import('./ficha/ficha').then((m) => m.Ficha), title: 'Ficha' },
  { path: 'pagos', loadComponent: () => import('./pagos/pagos').then((m) => m.Pagos), title: 'Pagos' },
  { path: 'pagos/:tab', loadComponent: () => import('./pagos/pagos').then((m) => m.Pagos), title: 'Pagos' },
  // Carnets se unió con Usuarios (ver e imprimir carnets desde la lista)
  { path: 'carnets', redirectTo: 'usuarios' },
  { path: 'actividades', loadComponent: () => import('./actividades/actividades').then((m) => m.Actividades), title: 'Actividades' },
  { path: 'profesores', loadComponent: () => import('./profesores/profesores').then((m) => m.Profesores), title: 'Profesores' },
  { path: 'profesores/:tab', loadComponent: () => import('./profesores/profesores').then((m) => m.Profesores), title: 'Profesores' },
  { path: 'calendario', loadComponent: () => import('./calendario/calendario').then((m) => m.Calendario), title: 'Calendario' },
  { path: 'temporadas', loadComponent: () => import('./temporadas/temporadas').then((m) => m.Temporadas), title: 'Pileta y colonia' },
  { path: 'respaldos', loadComponent: () => import('./respaldos/respaldos').then((m) => m.Respaldos), title: 'Respaldos' },
  { path: 'tarifas', loadComponent: () => import('./tarifas/tarifas').then((m) => m.Tarifas), title: 'Tarifas y descuentos' },
  { path: 'colegios', loadComponent: () => import('./colegios/colegios').then((m) => m.Colegios), title: 'Colegios' },
  { path: 'alquileres', loadComponent: () => import('./alquileres/alquileres').then((m) => m.Alquileres), title: 'Alquileres' },
  { path: 'historiales', loadComponent: () => import('./historiales/historiales').then((m) => m.Historiales), title: 'Historiales' },
  { path: 'equipo', loadComponent: () => import('./equipo/equipo').then((m) => m.Equipo), title: 'Equipo' },
  { path: 'configuracion', loadComponent: () => import('./configuracion/configuracion').then((m) => m.Configuracion), title: 'Configuración' },
  { path: 'estado', loadComponent: () => import('./estado/estado').then((m) => m.Estado), title: 'Estado del sistema' },
  { path: 'reportes', loadComponent: () => import('./reportes/reportes').then((m) => m.Reportes), title: 'Reportes' },
];
