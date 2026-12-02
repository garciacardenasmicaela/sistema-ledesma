import { Cargando } from '@shared/components/cargando/cargando';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { CatalogoService } from '@core/services/catalogo.service';
import { MiCuentaService } from '@core/services/mi-cuenta.service';
import { fecha, horario } from '@core/utils/formato';
import { Chip } from '@shared/components/chip/chip';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-mis-inscripciones',
  imports: [Cargando, MatIconModule, PageHeader, Chip, Vacio],
  templateUrl: './inscripciones.html',
  styleUrl: './inscripciones.css',
})
export class MisInscripciones {
  mi = inject(MiCuentaService);
  private catalogo = inject(CatalogoService);
  pileta = () => this.catalogo.catalogo()?.temporadas.pileta ?? null;
  colonia = () => this.catalogo.catalogo()?.temporadas.colonia ?? null;
  f = fecha;
  h = horario;
  constructor() {
    this.mi.cargar();
    this.catalogo.cargar().catch(() => { /* la alerta la muestra el interceptor */ });
  }
}
