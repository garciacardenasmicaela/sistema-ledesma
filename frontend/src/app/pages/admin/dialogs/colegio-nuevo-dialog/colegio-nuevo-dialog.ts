import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';
import { mensajeError } from '@core/utils/formato';
import { ColegiosService } from '@core/services/colegios.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-colegio-nuevo',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  templateUrl: './colegio-nuevo-dialog.html',
  styleUrl: './colegio-nuevo-dialog.css',
})
export class ColegioNuevoDialog {
  private colegiosSvc = inject(ColegiosService);
  private ref = inject(MatDialogRef<ColegioNuevoDialog>);
  nombre = '';
  contacto = '';
  error = signal('');
  async crear() {
    if (!this.nombre.trim()) return this.error.set('Escribí el nombre del colegio.');
    try { this.ref.close(await firstValueFrom(this.colegiosSvc.crear({ nombre: this.nombre, contacto: this.contacto }))); }
    catch (e) { this.error.set(mensajeError(e)); }
  }
}
