import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

export interface ConfirmarDatos { titulo: string; texto?: string; si?: string; no?: string; peligro?: boolean }

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-confirmar',
  imports: [MatDialogModule, MatButtonModule],
  templateUrl: './confirmar-dialog.html',
  styleUrl: './confirmar-dialog.css',
})
export class ConfirmarDialog {
  d = inject<ConfirmarDatos>(MAT_DIALOG_DATA);
}
