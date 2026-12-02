import { Cargando } from '@shared/components/cargando/cargando';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Tono } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { MiCuentaService } from '@core/services/mi-cuenta.service';
import { UiService } from '@core/services/ui.service';
import { fecha, hoyISO, mensajeError, pesos } from '@core/utils/formato';
import { ArchivoInput } from '@shared/components/archivo-input/archivo-input';
import { Chip } from '@shared/components/chip/chip';
import { EstadoChip } from '@shared/components/estado-chip/estado-chip';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { BadgesService } from '@core/services/badges.service';
import { Card } from '@shared/components/card/card';

const COMP: Record<string, [string, Tono]> = { pendiente: ['En revisión', 'warn'], aprobado: ['Aprobado', 'ok'], rechazado: ['Rechazado', 'bad'] };

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-mis-pagos',
  imports: [Cargando, Card, FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule, ArchivoInput, PageHeader, Chip, EstadoChip, Vacio],
  templateUrl: './pagos.html',
  styleUrl: './pagos.css',
})
export class MisPagos {
  private badges = inject(BadgesService);
  mi = inject(MiCuentaService);
  private ui = inject(UiService);
  private catalogo = inject(CatalogoService);
  insId = signal<number | null>(null);
  archivo = signal<File | null>(null);
  error = signal('');
  enviando = signal(false);
  monto = 0;
  hoy = hoyISO();
  fechaPago = this.hoy;
  comp = COMP;
  f = fecha;
  p = pesos;

  pagables = computed(() => (this.mi.yo()?.discapacidad || this.mi.yo()?.autorizadaDirector ? [] : (this.mi.yo()?.inscripciones ?? []).filter((i) => i.servicio !== 'actividad')));
  ins = computed(() => this.pagables().find((i) => i.id === this.insId()) ?? this.pagables()[0] ?? null);

  constructor() {
    this.mi.cargar();
    // el importe arranca con lo que corresponde pagar
    effect(() => { const i = this.ins(); if (i) untracked(() => (this.monto = i.total)); });
  }
  elegir(id: number) {
    this.insId.set(id);
    this.monto = this.ins()?.total ?? 0;
  }
  async enviar() {
    const i = this.ins();
    if (!i) return;
    if (!(Number(this.monto) > 0)) return this.error.set('Escribí el importe que pagaste.');
    const a = this.archivo();
    if (!a) return this.error.set('Adjuntá la foto o el PDF del comprobante.');
    this.enviando.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.mi.subirComprobante({ inscripcionId: i.id, monto: Number(this.monto), fecha: this.fechaPago || this.hoy, archivo: a }));
      this.ui.ok('¡Listo! Administración va a revisar tu comprobante.');
      this.archivo.set(null);
      this.mi.cargar();
      this.badges.refrescar();
    } catch (e) { this.error.set(mensajeError(e)); }
    this.enviando.set(false);
  }
}
