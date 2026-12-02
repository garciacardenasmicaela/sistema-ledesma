import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CatalogoService } from '@core/services/catalogo.service';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { fecha, hoyISO, mensajeError, pesos } from '@core/utils/formato';
import { ArchivoInput } from '@shared/components/archivo-input/archivo-input';
import { PagosService } from '@core/services/pagos.service';

/** Registrar un pago de pileta o colonia (con opción de cambiar el descuento) */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-pago-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, ArchivoInput],
  templateUrl: './pago-dialog.html',
  styleUrl: './pago-dialog.css',
})
export class PagoDialog {
  private pagosSvc = inject(PagosService);
  d = inject<{ inscripcionId: number; nombre: string; detalle: string; total: number; descuento?: string }>(MAT_DIALOG_DATA);
  catalogo = inject(CatalogoService);
  descuento = this.d.descuento ?? '';
  autorizadoPor = '';
  corresponde = signal(this.d.total);
  pct100 = computed(() => this.catalogo.catalogo()?.descuentos.find((x) => x.codigo === this.descSel())?.pct === 100);
  private descSel = signal(this.d.descuento ?? '');
  /** Si la inscripción tiene un descuento que ya se borró, igual se muestra. */
  opciones = computed(() => {
    const l = this.catalogo.catalogo()?.descuentos ?? [];
    return this.d.descuento && !l.some((x) => x.codigo === this.d.descuento) ? [...l, { codigo: this.d.descuento, nombre: 'Descuento actual (ya no se ofrece)', pct: 0, requisito: '' }] : l;
  });

  constructor() {
    this.catalogo.cargar().catch(() => {});
  }

  elegirDescuento(c: string) {
    this.descSel.set(c);
    this.descuento = c;
    if (!this.pct100()) this.aplicarDescuento();
  }

  /** Guarda el descuento en la inscripción y recalcula lo que corresponde pagar. */
  async aplicarDescuento() {
    this.error.set('');
    try {
      const r = await firstValueFrom(this.pagosSvc.cambiarDescuento(this.d.inscripcionId, this.descuento, this.autorizadoPor || undefined));
      this.corresponde.set(r.total);
      this.monto = r.total;
      if (r.total === 0) this.error.set('Con este descuento no paga nada: el carnet queda habilitado sin registrar un pago.');
    } catch (e) {
      this.error.set(mensajeError(e));
    }
  }
  private ref = inject(MatDialogRef<PagoDialog>);
  hoy = hoyISO();
  monto = this.d.total;
  fecha = this.hoy;
  medio = 'Transferencia';
  archivo = signal<File | null>(null);
  error = signal('');
  guardando = signal(false);
  p = pesos;

  async guardar() {
    if (!(Number(this.monto) > 0)) return this.error.set('Ingresá el importe.');
    this.guardando.set(true);
    try {
      const r = await firstValueFrom(this.pagosSvc.registrar(this.d.inscripcionId, { monto: Number(this.monto), medio: this.medio, fecha: this.fecha || this.hoy, archivo: this.archivo() }));
      this.ref.close(r.vence);
    } catch (e) {
      this.error.set(mensajeError(e));
      this.guardando.set(false);
    }
  }
}
