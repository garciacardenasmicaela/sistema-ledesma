import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Credenciales } from '@core/models';
import { mensajeError } from '@core/utils/formato';
import { ArchivoDialog } from '@shared/dialogs/archivo-dialog/archivo-dialog';
import { ConfirmarDatos, ConfirmarDialog } from '@shared/dialogs/confirmar-dialog/confirmar-dialog';
import { CredencialesDialog } from '@shared/dialogs/credenciales-dialog/credenciales-dialog';
import { firstValueFrom } from 'rxjs';

/** Avisos (snackbar) y cuadros de diálogo comunes. */
@Injectable({ providedIn: 'root' })
export class UiService {
  private snack = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private http = inject(HttpClient);

  private ultimo = { texto: '', cuando: 0 };

  /** Alerta verde de éxito. */
  ok(texto: string) {
    this.mostrar('✓  ' + texto, 'OK', 4000, 'snack-ok');
  }

  /** Alerta roja de error (acepta el error del servidor o un texto). */
  error(e: unknown, porDefecto?: string) {
    let texto = 'Ocurrió un error. Probá de nuevo.';
    try {
      texto = typeof e === 'string' ? e : mensajeError(e, porDefecto);
    } catch {
      /* se usa el texto por defecto */
    }
    this.mostrar('✕  ' + texto, 'Cerrar', 6000, 'snack-bad');
  }

  /** Alerta amarilla de aviso. */
  aviso(texto: string) {
    this.mostrar('!  ' + texto, 'OK', 5000, 'snack-warn');
  }

  /** Muestra la alerta evitando repetir la misma si llega dos veces seguidas (interceptor + pantalla). */
  private mostrar(texto: string, accion: string, duracion: number, clase: string) {
    const ahora = Date.now();
    if (texto === this.ultimo.texto && ahora - this.ultimo.cuando < 1500) return;
    this.ultimo = { texto, cuando: ahora };
    try {
      this.snack.open(texto, accion, { duration: duracion, panelClass: clase, horizontalPosition: 'center', verticalPosition: 'bottom' });
    } catch (err) {
      console.error(texto, err);
    }
  }

  confirmar(datos: ConfirmarDatos): Promise<boolean> {
    return this.opcion(datos).then((r) => r === true);
  }

  /** Como confirmar, pero distingue "no" (false) de cerrar el cuadro (null). */
  opcion(datos: ConfirmarDatos): Promise<boolean | null> {
    const ref = this.dialog.open(ConfirmarDialog, { data: datos, width: '440px', autoFocus: false });
    return firstValueFrom(ref.afterClosed()).then((r) => (r === true ? true : r === false ? false : null));
  }

  credenciales(titulo: string, c: Credenciales, nota = '') {
    return firstValueFrom(this.dialog.open(CredencialesDialog, { data: { titulo, ...c, nota }, width: '440px' }).afterClosed());
  }

  /** Abre una foto o un PDF guardado en el servidor (lo pide con la sesión). */
  async verArchivo(url: string, titulo: string) {
    try {
      const blob = await firstValueFrom(this.http.get(url, { responseType: 'blob' }));
      const src = URL.createObjectURL(blob);
      const ref = this.dialog.open(ArchivoDialog, { data: { titulo, src, pdf: blob.type === 'application/pdf' }, width: '760px', maxWidth: '95vw' });
      ref.afterClosed().subscribe(() => URL.revokeObjectURL(src));
    } catch (e) {
      this.error(e, 'No se pudo abrir el archivo');
    }
  }
}
