import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Mensaje vacío */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-vacio',
  imports: [MatIconModule],
  templateUrl: './vacio.html',
  styleUrl: './vacio.css',
})
export class Vacio {}
