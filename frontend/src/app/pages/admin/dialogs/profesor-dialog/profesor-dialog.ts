import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Credenciales } from '@core/models';
import { dni, mensajeError } from '@core/utils/formato';
import { ProfesoresService } from '@core/services/profesores.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-profesor-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  templateUrl: './profesor-dialog.html',
  styleUrl: './profesor-dialog.css',
})
export class ProfesorDialog {
  private profesoresSvc = inject(ProfesoresService);
  private ref = inject(MatDialogRef<ProfesorDialog>);
  m = { dni: '', apellido: '', nombre: '', telefono: '', email: '', tipo: 'municipal' };
  error = signal('');
  async guardar() {
    this.m.dni = this.m.dni.replace(/\D/g, '');
    if (!/^\d{7,8}$/.test(this.m.dni) || !this.m.apellido.trim() || !this.m.nombre.trim()) return this.error.set('Completá DNI, apellido y nombre.');
    try {
      const r = await firstValueFrom(this.profesoresSvc.crear(this.m));
      this.ref.close(r.credenciales);
    } catch (e) { this.error.set(mensajeError(e)); }
  }
}
