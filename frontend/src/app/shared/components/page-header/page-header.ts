import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { ayudaDe } from './ayuda';

/** Encabezado de página: título, bajada, botones a la derecha y ayuda ("?") de la pantalla */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ph',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './page-header.html',
  styleUrl: './page-header.css',
})
export class PageHeader {
  titulo = input.required<string>();
  sub = input('');
  ayuda = ayudaDe(inject(Router).url.split('#')[0]);
  abierta = signal(false);
}
