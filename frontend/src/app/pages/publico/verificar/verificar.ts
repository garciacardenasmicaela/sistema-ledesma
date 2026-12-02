import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { Verificacion } from '@core/models';
import { AuthService } from '@core/services/auth.service';
import { cuando } from '@core/utils/formato';
import { ResultadoCarnet } from '@shared/components/resultado-carnet/resultado-carnet';
import { CarnetsService } from '@core/services/carnets.service';

/** Página que abre el QR cuando se escanea con la cámara común del celular. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-verificar',
  imports: [ResultadoCarnet, RouterLink, MatButtonModule],
  templateUrl: './verificar.html',
  styleUrl: './verificar.css',
})
export class Verificar implements OnInit {
  private carnetsSvc = inject(CarnetsService);
  token = input.required<string>();
  auth = inject(AuthService);
  resultado = signal<Verificacion | null>(null);
  error = signal('');

  ngOnInit() {
    this.carnetsSvc.verificar(this.token()).subscribe({
      next: (r) => this.resultado.set(r),
      error: () => this.error.set('No se pudo verificar el carnet. Revisá la conexión.'),
    });
  }
}
