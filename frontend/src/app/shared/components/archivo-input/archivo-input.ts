import { ChangeDetectionStrategy, Component, inject, input, model, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { UiService } from '@core/services/ui.service';
import { comprimirImagen, esFotoComprimible } from '@core/utils/imagenes';

const MAX_SERVIDOR = 8 * 1024 * 1024; // lo que acepta el backend
const MAX_FOTO_ORIGINAL = 30 * 1024 * 1024; // una foto más grande que esto no se intenta comprimir

const peso = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB` : `${Math.round(b / 1024)} KB`);

/** Adjuntar archivo o sacar foto con la cámara del celular. Las fotos se comprimen al elegirlas. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-archivo-input',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './archivo-input.html',
  styleUrl: './archivo-input.css',
})
export class ArchivoInput {
  private ui = inject(UiService);
  etiqueta = input('Archivo');
  ayuda = input('');
  camara = input(false);
  soloImagen = input(false);
  archivo = model<File | null>(null);
  /** "312 KB (antes 4,8 MB)" cuando se achicó una foto. */
  detalle = signal('');
  procesando = signal(false);

  async elegir(ev: Event) {
    const el = ev.target as HTMLInputElement;
    const original = el.files?.[0] ?? null;
    el.value = '';
    if (!original) return;
    if (original.size > (esFotoComprimible(original) ? MAX_FOTO_ORIGINAL : MAX_SERVIDOR)) {
      return this.ui.error(`El archivo pesa ${peso(original.size)}. El máximo es 8 MB: probá con una foto más liviana.`);
    }
    this.procesando.set(true);
    try {
      const f = await comprimirImagen(original);
      if (f.size > MAX_SERVIDOR) return this.ui.error('La foto sigue pesando más de 8 MB. Probá sacarla de nuevo con menos resolución.');
      this.archivo.set(f);
      this.detalle.set(f !== original ? `${peso(f.size)} (antes ${peso(original.size)})` : peso(f.size));
    } catch {
      this.archivo.set(original);
      this.detalle.set(peso(original.size));
    } finally {
      this.procesando.set(false);
    }
  }
}
