import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-colegio-link',
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './colegio-link-dialog.html',
  styleUrl: './colegio-link-dialog.css',
})
export class ColegioLinkDialog {
  d = inject<{ nombre: string; link: string }>(MAT_DIALOG_DATA);
  copiado = signal(false);
  copiar() {
    navigator.clipboard?.writeText(this.d.link).then(() => this.copiado.set(true)).catch(() => {});
  }
}
