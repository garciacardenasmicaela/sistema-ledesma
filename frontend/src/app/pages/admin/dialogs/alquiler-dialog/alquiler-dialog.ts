import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { CatalogoService } from '@core/services/catalogo.service';
import { dni, fecha, hoyISO, mensajeError } from '@core/utils/formato';
import { ArchivoInput } from '@shared/components/archivo-input/archivo-input';
import { AlquileresService } from '@core/services/alquileres.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-alquiler-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, ArchivoInput],
  templateUrl: './alquiler-dialog.html',
  styleUrl: './alquiler-dialog.css',
})
export class AlquilerDialog {
  private alquileresSvc = inject(AlquileresService);
  private ref = inject(MatDialogRef<AlquilerDialog>);
  catalogo = inject(CatalogoService);
  hoy = hoyISO();
  m = { espacioId: 2, fecha: '', horaDesde: '18:00', horaHasta: '19:00', nombre: '', dni: '', contacto: '' };
  nota = signal<File | null>(null);
  comprobante = signal<File | null>(null);
  error = signal('');
  guardando = signal(false);

  async guardar() {
    this.m.dni = this.m.dni.replace(/\D/g, '');
    if (!this.m.fecha || !this.m.nombre.trim() || !this.m.dni || !this.m.contacto.trim()) return this.error.set('Completá fecha, nombre, DNI y contacto.');
    if (this.m.horaHasta <= this.m.horaDesde) return this.error.set('El horario no es válido.');
    this.guardando.set(true);
    try { await firstValueFrom(this.alquileresSvc.crear(this.m, this.nota(), this.comprobante())); this.ref.close(true); }
    catch (e) { this.error.set(mensajeError(e)); this.guardando.set(false); }
  }
}
