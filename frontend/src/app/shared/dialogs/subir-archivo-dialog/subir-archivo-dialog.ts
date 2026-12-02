import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ArchivoInput } from '@shared/components/archivo-input/archivo-input';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-subir-comprobante',
  imports: [MatDialogModule, MatButtonModule, ArchivoInput],
  templateUrl: './subir-archivo-dialog.html',
  styleUrl: './subir-archivo-dialog.css',
})
export class SubirArchivoDialog {
  private ref = inject(MatDialogRef<SubirArchivoDialog>);
  archivo = signal<File | null>(null);
  error = signal('');
  ok() {
    if (!this.archivo()) return this.error.set('Elegí un archivo.');
    this.ref.close(this.archivo());
  }
}
