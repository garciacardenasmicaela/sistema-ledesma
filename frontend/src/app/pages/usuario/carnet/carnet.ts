import { Cargando } from '@shared/components/cargando/cargando';
import { ImpresionService } from '@core/services/impresion.service';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MiCuentaService } from '@core/services/mi-cuenta.service';
import { UiService } from '@core/services/ui.service';
import { cuando, fecha } from '@core/utils/formato';
import { CarnetPersona } from '@shared/components/carnet-persona/carnet-persona';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-mi-carnet',
  imports: [Cargando, RouterLink, MatButtonModule, MatIconModule, CarnetPersona, PageHeader, Vacio],
  templateUrl: './carnet.html',
  styleUrl: './carnet.css',
})
export class MiCarnet {
  impresion = inject(ImpresionService);
  mi = inject(MiCuentaService);
  ui = inject(UiService);

  texto = computed(() => {
    const u = this.mi.yo();
    if (!u) return '';
    return u.estado === 'exento' ? (u.discapacidad ? 'Sin cargo por certificado de discapacidad.' : 'Sin cargo: autorizado/a por el director.') : u.estado === 'pago' ? 'Cuota del mes registrada.' : `Válido hasta el ${fecha(u.vence)}.`;
  });
  aviso = computed(() => {
    const u = this.mi.yo();
    if (!u) return null;
    const pend = u.comprobantes.find((c) => c.estado === 'pendiente');
    if (pend) return { tono: 'info', icono: 'upload_file', texto: `Tu comprobante del ${fecha(pend.fecha)} está en revisión.`, subir: false };
    const i = u.inscripciones.find((x) => ['vencido', 'proximo', 'pendiente', 'nopago'].includes(x.estado));
    if (!i) return null;
    const act = i.servicio === 'actividad';
    switch (i.estado) {
      case 'proximo': return { tono: 'warn', icono: 'schedule', texto: `Tu pago vence ${cuando(i.vence)} (${fecha(i.vence)}). Subí el comprobante para no quedar inhabilitado/a.`, subir: true };
      case 'vencido': return { tono: 'bad', icono: 'error', texto: `Tu pago venció el ${fecha(i.vence)}. El carnet está inhabilitado hasta que se apruebe un nuevo pago.`, subir: true };
      case 'pendiente': return { tono: 'info', icono: 'payments', texto: 'Tu inscripción está lista. El carnet se habilita cuando administración apruebe tu pago.', subir: true };
      default: return { tono: 'bad', icono: 'error', texto: 'Todavía no figura el pago de este mes. Pagá la cuota en la administración del complejo.', subir: !act };
    }
  });

  constructor() {
    this.mi.cargar();
  }
}
