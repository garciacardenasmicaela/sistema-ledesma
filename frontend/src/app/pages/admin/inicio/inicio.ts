import { Cargando } from '@shared/components/cargando/cargando';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { ResumenInicio } from '@core/models';
import { ReportesService } from '@core/services/reportes.service';
import { UiService } from '@core/services/ui.service';
import { WhatsappService } from '@core/services/whatsapp.service';
import { cuando, fecha, fechaLarga, hoyISO, pesos } from '@core/utils/formato';
import { BarraItem, BarrasOcupacion } from '@shared/components/barras-ocupacion/barras-ocupacion';
import { Card } from '@shared/components/card/card';
import { KpiCard } from '@shared/components/kpi-card/kpi-card';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';

const ICONO: Record<string, string> = { comprobante: 'payments', solicitud: 'sports', colegio: 'school' };

/** Inicio del admin: números del día, pendientes, vencimientos y clases de mañana. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-admin-inicio',
  imports: [Cargando, 
    FormsModule, RouterLink, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule,
    KpiCard, PageHeader, Vacio, Card, BarrasOcupacion,
  ],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class AdminInicio {
  private reportes = inject(ReportesService);
  private whatsapp = inject(WhatsappService);
  private router = inject(Router);
  private ui = inject(UiService);

  d = signal<ResumenInicio | null>(null);
  q = '';
  hoy = fechaLarga(hoyISO());
  icono = ICONO;
  f = fecha;
  p = pesos;
  cuando = cuando;
  largo = fechaLarga;

  barras = computed<BarraItem[]>(() => (this.d()?.porActividad ?? []).map((a) => ({ id: a.id, nombre: a.nombre, valor: a.inscriptos, maximo: a.cupo })));

  constructor() {
    this.reportes.inicio().subscribe({ next: (d) => this.d.set(d), error: (e) => this.ui.error(e) });
  }

  buscar() {
    this.router.navigate(['/admin/usuarios'], { queryParams: { q: this.q.trim() || null } });
  }

  avisar(x: ResumenInicio['proximos'][number]) {
    this.whatsapp.avisoVencimiento(x.telefono, x.nombre, x.detalle, fecha(x.vence));
  }
}
