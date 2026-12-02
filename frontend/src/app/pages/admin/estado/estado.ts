import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { EstadoSistema, SistemaService } from '@core/services/sistema.service';
import { Card } from '@shared/components/card/card';
import { Cargando } from '@shared/components/cargando/cargando';
import { PageHeader } from '@shared/components/page-header/page-header';

const peso = (b: number) => (b >= 1073741824 ? `${(b / 1073741824).toLocaleString('es-AR', { maximumFractionDigits: 1 })} GB` : b >= 1048576 ? `${Math.round(b / 1048576)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const hace = (iso: string) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 60) return `hace ${Math.max(1, min)} min`;
  if (min < 48 * 60) return `hace ${Math.round(min / 60)} h`;
  return `hace ${Math.round(min / 1440)} días`;
};

/** Semáforo del sistema: respaldos, disco, tareas automáticas y errores. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-estado',
  imports: [MatButtonModule, MatIconModule, RouterLink, PageHeader, Card, Cargando],
  templateUrl: './estado.html',
  styleUrl: './estado.css',
})
export class Estado {
  private svc = inject(SistemaService);
  e = signal<EstadoSistema | null>(null);
  cargando = signal(true);
  peso = peso;
  hace = hace;

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.svc.estado().subscribe({ next: (e) => { this.e.set(e); this.cargando.set(false); }, error: () => this.cargando.set(false) });
  }

  encendido(s: number) {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    return d ? `${d} día${d === 1 ? '' : 's'} y ${h} h` : `${h} h ${Math.floor((s % 3600) / 60)} min`;
  }
}
