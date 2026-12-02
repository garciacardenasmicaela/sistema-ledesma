import { inject, Injectable } from '@angular/core';
import { UiService } from './ui.service';
import { Actividad, Alumno } from '@core/models';
import { ESTADOS } from '@core/utils/formato';

type Celda = string | number | null | undefined;

/** Descargas en CSV que abren bien en Excel (separado por ; y con acentos). */
@Injectable({ providedIn: 'root' })
export class ExportacionService {
  private ui = inject(UiService);

  csv(nombre: string, filas: Celda[][]) {
    try {
    const s = filas.map((f) => f.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + s], { type: 'text/csv;charset=utf-8' }));
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    this.ui.ok(`Descargando ${nombre}`);
    } catch (e) {
      console.error(e);
      this.ui.error('No se pudo generar el archivo para descargar.');
    }
  }

  /** Listado de alumnos de una clase */
  listadoAlumnos(a: Actividad, alumnos: Alumno[]) {
    const nombre = a.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\W+/g, '_').toLowerCase();
    this.csv(`listado_${nombre}.csv`, [
      ['Actividad', a.nombre], ['Horario', a.horario], ['Profesor', a.profesor ?? ''], [],
      ['Apellido', 'Nombre', 'DNI', 'Edad', 'Teléfono', 'Estado de pago'],
      ...alumnos.map((u) => [u.apellido, u.nombre, u.dni, u.edad, u.telefono, ESTADOS[u.estado].texto]),
    ]);
  }
}
