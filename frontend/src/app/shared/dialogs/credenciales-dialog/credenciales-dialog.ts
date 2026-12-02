import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-credenciales',
  imports: [MatDialogModule, MatButtonModule],
  templateUrl: './credenciales-dialog.html',
  styleUrl: './credenciales-dialog.css',
})
export class CredencialesDialog {
  d = inject<{ titulo: string; usuario: string; claveTemporal: string; nota: string }>(MAT_DIALOG_DATA);
}
