import { Cargando } from '@shared/components/cargando/cargando';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AlumnoColegio, ColegioPublico } from '@core/models';
import { dni, mensajeError, pesos } from '@core/utils/formato';
import { ArchivoInput } from '@shared/components/archivo-input/archivo-input';
import { ColegiosService } from '@core/services/colegios.service';
import { Card } from '@shared/components/card/card';

interface Fila { dni: string; apellido: string; nombre: string; fechaNacimiento: string }

const vacia = (): Fila => ({ dni: '', apellido: '', nombre: '', fechaNacimiento: '' });

/** Link que se le manda al colegio para que cargue a sus alumnos y adjunte el comprobante. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-colegio-carga',
  imports: [Cargando, Card, FormsModule, MatButtonModule, MatIconModule, ArchivoInput],
  templateUrl: './colegio-carga.html',
  styleUrl: './colegio-carga.css',
})
export class ColegioCarga implements OnInit {
  private colegiosSvc = inject(ColegiosService);
  token = input.required<string>();
  c = signal<ColegioPublico | null>(null);
  filas = signal<Fila[]>([vacia(), vacia(), vacia()]);
  comprobante = signal<File | null>(null);
  error = signal('');
  enviando = signal(false);
  enviado = signal(false);
  p = pesos;

  private ok = (f: Fila) => /^\d{7,8}$/.test(f.dni) && !!f.apellido.trim() && !!f.nombre.trim();
  validas = computed(() => this.filas().filter(this.ok));

  ngOnInit() {
    this.colegiosSvc.publico(this.token()).subscribe({
      next: (c) => {
        this.c.set(c);
        if (c.alumnos.length) this.filas.set(c.alumnos.map((a) => ({ ...a, fechaNacimiento: a.fechaNacimiento ?? '' })));
      },
      error: (e) => this.error.set(mensajeError(e, 'El link no es válido. Pedí uno nuevo en la administración del complejo.')),
    });
  }

  set(i: number, campo: keyof Fila, valor: string) {
    this.filas.update((l) => l.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));
  }
  setDni(i: number, v: string) {
    this.set(i, 'dni', String(v ?? '').replace(/\D/g, ''));
  }
  agregar() {
    this.filas.update((l) => [...l, vacia()]);
  }
  quitar(i: number) {
    this.filas.update((l) => (l.length > 1 ? l.filter((_, j) => j !== i) : [vacia()]));
  }

  enviar() {
    const L = this.validas();
    if (!L.length) return this.error.set('Cargá al menos un alumno con DNI, apellido y nombre.');
    if (this.filas().some((f) => (f.dni || f.apellido || f.nombre) && !this.ok(f))) return this.error.set('Hay filas incompletas. Completalas o quitalas.');
    const archivo = this.comprobante();
    if (!archivo) return this.error.set('Adjuntá el comprobante de pago.');
    this.enviando.set(true);
    this.error.set('');
    this.colegiosSvc.enviarCarga(this.token(), L.map((f) => ({ ...f, fechaNacimiento: f.fechaNacimiento || null })), archivo).subscribe({
      next: () => this.enviado.set(true),
      error: (e) => { this.error.set(mensajeError(e)); this.enviando.set(false); },
    });
  }
}
