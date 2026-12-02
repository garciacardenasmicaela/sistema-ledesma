import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { Historial, SistemaService } from '@core/services/sistema.service';
import { Card } from '@shared/components/card/card';
import { Cargando } from '@shared/components/cargando/cargando';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';

const TIPOS: Record<string, { texto: string; icono: string }> = {
  pagos: { texto: 'Pagos y recaudación', icono: 'payments' },
  actividades: { texto: 'Actividades', icono: 'sports_soccer' },
  temporada_pileta: { texto: 'Pileta', icono: 'pool' },
  temporada_colonia: { texto: 'Colonia', icono: 'wb_sunny' },
  colegios: { texto: 'Colegios', icono: 'school' },
  pedidos_profes: { texto: 'Pedidos de profes', icono: 'sports' },
  personas_inactivas: { texto: 'Personas que no siguieron', icono: 'person_off' },
  alquileres: { texto: 'Alquileres', icono: 'stadium' },
};

/** Todos los períodos cerrados (año o temporada), cada uno en un PDF y un CSV para descargar. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-historiales',
  imports: [FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatSelectModule, PageHeader, Card, Cargando, Vacio],
  templateUrl: './historiales.html',
  styleUrl: './historiales.css',
})
export class Historiales {
  svc = inject(SistemaService);
  lista = signal<Historial[]>([]);
  cargando = signal(true);
  tipo = signal('');
  tipos = TIPOS;
  opciones = computed(() => [...new Set(this.lista().map((h) => h.tipo))]);
  /** Agrupados por año (las temporadas de verano van al año en que empiezan). */
  grupos = computed(() => {
    const m = new Map<string, Historial[]>();
    for (const h of this.lista().filter((x) => !this.tipo() || x.tipo === this.tipo())) {
      const anio = String(h.desde).slice(0, 4);
      m.set(anio, [...(m.get(anio) ?? []), h]);
    }
    return [...m].sort((a, b) => b[0].localeCompare(a[0]));
  });

  constructor() {
    this.svc.historiales().subscribe({ next: (l) => { this.lista.set(l); this.cargando.set(false); }, error: () => this.cargando.set(false) });
  }

  info(t: string) {
    return TIPOS[t] ?? { texto: t, icono: 'description' };
  }
}
