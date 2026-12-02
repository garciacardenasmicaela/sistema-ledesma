import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterOutlet } from '@angular/router';
import { CargaService } from '@core/services/carga.service';
import { InstalarService } from '@core/services/instalar.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [RouterOutlet, MatProgressBarModule, MatProgressSpinnerModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  carga = inject(CargaService);
  // se crea al arrancar para no perderse el aviso de instalación del navegador
  private instalar = inject(InstalarService);
}
