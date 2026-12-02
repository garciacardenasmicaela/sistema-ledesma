import { Card } from '@shared/components/card/card';
import { BarraItem, BarrasOcupacion } from '@shared/components/barras-ocupacion/barras-ocupacion';
import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { Actividad, EstadoPago, PersonaResumen, Reporte } from '@core/models';
import { UiService } from '@core/services/ui.service';
import { ESTADOS, SERVICIOS, fecha, hoyISO, pesos } from '@core/utils/formato';
import { KpiCard } from '@shared/components/kpi-card/kpi-card';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ExportacionService } from '@core/services/exportacion.service';
import { ReportesService } from '@core/services/reportes.service';
import { PersonasService } from '@core/services/personas.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-reportes',
  imports: [Card, BarrasOcupacion, MatButtonModule, MatIconModule, KpiCard, PageHeader],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css',
})
export class Reportes {
  private personas = inject(PersonasService);
  private reportesSvc = inject(ReportesService);
  private exportacion = inject(ExportacionService);
  private ui = inject(UiService);
  r = signal<Reporte | null>(null);
  estados = Object.entries(ESTADOS) as [EstadoPago, { texto: string }][];
  p = pesos;
  Math = Math;
  mes = new Date().toLocaleDateString('es-AR', { month: 'long' });
  barras = computed<BarraItem[]>(() => (this.r()?.actividades ?? []).map((a) => ({ id: a.id, nombre: a.nombre, valor: a.inscriptos, maximo: a.cupo })));
  pct = (n: number, c: number) => Math.min(100, Math.round((n / Math.max(1, c)) * 100));

  constructor() {
    this.reportesSvc.reportes().subscribe({ next: (r) => this.r.set(r), error: (e) => this.ui.error(e) });
  }

  /** El CSV lo arma el servidor por partes: funciona igual con 100 o con 100.000 personas. */
  async csvUsuarios() {
    try {
      const blob = await firstValueFrom(this.personas.exportarCsv());
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `usuarios_complejo_ledesma_${hoyISO()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      this.ui.ok('Descargando el listado de usuarios');
    } catch (e) {
      this.ui.error(e, 'No se pudo descargar el listado.');
    }
  }
  csvActividades() {
    const r = this.r();
    if (!r) return;
    this.exportacion.csv(`personas_por_actividad_${hoyISO()}.csv`, [
      ['Actividad', 'Tipo', 'Profesor', 'Inscriptos', 'Cupo', 'Sin pagar'],
      ...r.actividades.map((a) => [a.nombre, a.tipo === 'interna' ? 'Interna' : 'Externa', a.profesor ?? '', a.inscriptos, a.cupo, a.sinPagar]),
      ['Pileta', '', '', r.porServicio.pileta, '', ''],
      ['Colonia (chicos)', '', '', r.colonia.ocupados, r.colonia.cupo, ''],
    ]);
  }
}
