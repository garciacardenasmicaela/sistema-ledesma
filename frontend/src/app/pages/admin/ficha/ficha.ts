import { Cargando } from '@shared/components/cargando/cargando';
import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { InscripcionDetalle, PersonaDetalle } from '@core/models';
import { UiService } from '@core/services/ui.service';
import { SERVICIOS, cuando, dni, fecha, horario, pesos } from '@core/utils/formato';
import { EditarPersonaDialog } from '@pages/admin/dialogs/editar-persona-dialog/editar-persona-dialog';
import { PagoDialog } from '@pages/admin/dialogs/pago-dialog/pago-dialog';
import { CarnetPersona } from '@shared/components/carnet-persona/carnet-persona';
import { EstadoChip } from '@shared/components/estado-chip/estado-chip';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PagoMesToggle } from '@shared/components/pago-mes-toggle/pago-mes-toggle';
import { Vacio } from '@shared/components/vacio/vacio';
import { ImpresionService } from '@core/services/impresion.service';
import { PersonasService } from '@core/services/personas.service';
import { PagosService } from '@core/services/pagos.service';
import { Card } from '@shared/components/card/card';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ficha',
  imports: [Cargando, Card, RouterLink, MatButtonModule, MatIconModule, EstadoChip, PageHeader, PagoMesToggle, CarnetPersona, Vacio],
  templateUrl: './ficha.html',
  styleUrl: './ficha.css',
})
export class Ficha implements OnInit {
  private pagosSvc = inject(PagosService);
  private personas = inject(PersonasService);
  private impresion = inject(ImpresionService);
  id = input.required<string>();
  private dialog = inject(MatDialog);
  private ui = inject(UiService);
  private abrirPago = inject(ActivatedRoute).snapshot.queryParamMap.get('pago') === '1';
  carnetEl = viewChild<ElementRef<HTMLElement>>('carnet');
  u = signal<PersonaDetalle | null>(null);
  error = signal('');
  servicio = SERVICIOS;
  dniFmt = dni;
  f = fecha;
  p = pesos;
  cuando = cuando;
  horarioTxt = horario;

  servicios = computed(() => [...new Set((this.u()?.inscripciones ?? []).map((i) => SERVICIOS[i.servicio]))].join(', ') || 'Sin inscripción');
  banners = computed(() => {
    const u = this.u();
    if (!u) return [];
    const cuota = !u.discapacidad && !u.autorizadaDirector && !u.cuotaMes && u.inscripciones.length
      ? [{ tono: 'bad', icono: 'error', texto: `No pagó la cuota básica de este mes (${pesos(u.cuotaTotal ?? 0)}). El carnet está inhabilitado hasta que la pague.` }]
      : [];
    return [...cuota, ...u.inscripciones.flatMap((i) => {
      switch (i.estado) {
        case 'vencido': return [{ tono: 'bad', icono: 'error', texto: `${i.detalle}: el pago venció el ${fecha(i.vence)}. El carnet está inhabilitado hasta que se registre un nuevo pago.` }];
        case 'proximo': return [{ tono: 'warn', icono: 'schedule', texto: `${i.detalle}: el pago vence ${cuando(i.vence)} (${fecha(i.vence)}).` }];
        case 'pendiente': return [{ tono: 'info', icono: 'payments', texto: `${i.detalle}: todavía no se registró el primer pago. El carnet se habilita al aprobarlo.` }];
        case 'exento': return [{ tono: 'info', icono: 'check_circle', texto: u.discapacidad ? `Carnet sin cargo por certificado de discapacidad (${u.tipoDiscapacidad}). No abona nada.` : 'Carnet sin cargo: autorizada por el director. No abona nada.' }];
        default: return []; // "no pagó el mes" ya se avisa arriba (cuota básica)
      }
    })].filter((b, i, l) => l.findIndex((x) => x.texto === b.texto) === i);
  });

  ngOnInit() {
    this.cargar(this.abrirPago);
  }

  cargar(abrirPago = false) {
    this.personas.detalle(this.id()).subscribe({
      next: (u) => {
        this.u.set(u);
        if (abrirPago) { const i = u.inscripciones.find((x) => x.servicio !== 'actividad' && x.estado !== 'exento'); if (i) this.pagar(i); }
      },
      error: (e) => this.error.set(e.status === 404 ? 'No se encontró la persona.' : 'No se pudo cargar la ficha.'),
    });
  }

  importe(i: InscripcionDetalle) {
    if (this.u()?.discapacidad) return 'Sin cargo (certificado de discapacidad)';
    if (this.u()?.autorizadaDirector) return 'Sin cargo (autorizada por el director)';
    if (i.servicio === 'actividad') return 'Incluida en la cuota básica mensual';
    return pesos(i.total) + (i.descuentoPct ? ` (descuento ${i.descuentoPct}%)` : '');
  }

  /** Mes actual en palabras (para "Cuota básica de noviembre"). */
  mesActual = new Date().toLocaleDateString('es-AR', { month: 'long' });

  cuotaMes(pago: boolean) {
    this.pagosSvc.marcarCuota(this.u()!.id, pago).subscribe({
      next: () => this.cargar(),
      error: () => this.cargar(), // la alerta la muestra el interceptor
    });
  }

  pagar(i: InscripcionDetalle) {
    const u = this.u()!;
    this.dialog.open(PagoDialog, { data: { inscripcionId: i.id, nombre: `${u.apellido}, ${u.nombre}`, detalle: i.detalle, total: i.total, descuento: i.descuento ?? '' }, width: '560px' })
      .afterClosed().subscribe((vence?: string) => {
        if (!vence) return;
        this.ui.ok(`Pago registrado. Carnet habilitado hasta el ${fecha(vence)}.`);
        this.cargar();
      });
  }

  async autorizar(si: boolean) {
    const u = this.u()!;
    const ok = await this.ui.confirmar(si
      ? { titulo: '¿Autorizada por el director?', texto: `${u.nombre} ${u.apellido} no va a pagar ninguna actividad, pileta ni colonia. El carnet queda habilitado.`, si: 'Autorizar' }
      : { titulo: '¿Quitar la autorización del director?', texto: `${u.nombre} ${u.apellido} vuelve a pagar normalmente. Hasta que pague, el carnet queda pendiente.`, si: 'Quitar', peligro: true });
    if (!ok) return;
    try {
      await firstValueFrom(this.personas.autorizarDirector(u.id, si));
      this.cargar();
    } catch { /* alerta del interceptor */ }
  }

  editar() {
    this.dialog.open(EditarPersonaDialog, { data: this.u(), width: '600px' }).afterClosed().subscribe((ok) => {
      if (ok) { this.ui.ok('Datos actualizados'); this.cargar(); }
    });
  }

  async nuevaClave() {
    const u = this.u()!;
    if (!(await this.ui.confirmar({ titulo: 'Nueva clave', texto: `Se genera una clave temporal para ${u.nombre} ${u.apellido}. La anterior deja de funcionar.`, si: 'Generar clave' }))) return;
    try {
      const r = await firstValueFrom(this.personas.nuevaClave(u.id));
      this.ui.credenciales('Nueva clave', r);
    } catch (e) { this.ui.error(e); }
  }

  async regenerar() {
    if (!(await this.ui.confirmar({ titulo: '¿Generar un QR nuevo?', texto: 'El carnet anterior deja de funcionar. Hay que imprimir el nuevo.', si: 'Generar QR nuevo', peligro: true }))) return;
    this.personas.regenerarCarnet(this.u()!.id).subscribe({
      next: () => { this.ui.ok('Se generó un carnet nuevo.'); this.cargar(); },
      error: (e) => this.ui.error(e),
    });
  }

  imprimir() {
    this.impresion.imprimir(this.carnetEl()?.nativeElement, 'Carnet');
  }
  verCertificado() {
    this.ui.verArchivo(this.personas.urlCertificado(this.u()!.id), 'Certificado de discapacidad');
  }
  verDescuento(i: InscripcionDetalle) {
    this.ui.verArchivo(this.personas.urlDescuento(i.id), 'Comprobante del descuento');
  }
  verPago(id: number) {
    this.ui.verArchivo(this.pagosSvc.urlArchivoPago(id), 'Comprobante de pago');
  }
}
