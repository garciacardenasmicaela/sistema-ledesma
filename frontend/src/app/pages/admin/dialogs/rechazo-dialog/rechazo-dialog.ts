import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { coincide } from '@core/utils/formato';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-rechazo',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  templateUrl: './rechazo-dialog.html',
  styleUrl: './rechazo-dialog.css',
})
export class RechazoDialog {
  ref = inject(MatDialogRef<RechazoDialog>);
  motivos = ['El comprobante no se lee bien', 'El importe no coincide', 'No corresponde a la cuenta del complejo', 'Otro'];
  motivo = this.motivos[0];
  mensaje = '';
}
