import { Cargando } from '@shared/components/cargando/cargando';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MiCuentaService } from '@core/services/mi-cuenta.service';
import { dni, fecha } from '@core/utils/formato';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { Card } from '@shared/components/card/card';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-mis-datos',
  imports: [Cargando, Card, RouterLink, MatButtonModule, MatIconModule, PageHeader, Vacio],
  templateUrl: './datos.html',
  styleUrl: './datos.css',
})
export class MisDatos {
  mi = inject(MiCuentaService);
  dniFmt = dni;
  f = fecha;
  constructor() {
    this.mi.cargar();
  }
}
