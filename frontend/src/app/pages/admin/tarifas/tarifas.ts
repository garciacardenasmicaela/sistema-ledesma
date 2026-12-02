import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';
import { DescuentoCat } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { pesos } from '@core/utils/formato';
import { Card } from '@shared/components/card/card';
import { PageHeader } from '@shared/components/page-header/page-header';

/** "45.000" → 45000 (acepta puntos de miles y el signo $) */
const leerMonto = (t: string) => Number(String(t).replace(/[^\d]/g, '')) || 0;
const miles = (n: number) => Math.round(n).toLocaleString('es-AR');

/** Tarifas (montos en pesos, se editan directo) y descuentos que se eligen al inscribir o cobrar. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-tarifas',
  imports: [Card, NgTemplateOutlet, FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, PageHeader],
  templateUrl: './tarifas.html',
  styleUrl: './tarifas.css',
})
export class Tarifas {
  private ui = inject(UiService);
  catalogo = inject(CatalogoService);
  cat = this.catalogo.catalogo;
  /** montos editados (código → pesos) */
  cambios = signal<Record<string, number>>({});
  guardando = signal(false);
  hayCambios = computed(() => Object.keys(this.cambios()).length > 0);
  p = pesos;
  miles = miles;
  descuentos = computed(() => (this.cat()?.descuentos ?? []).filter((d) => d.codigo));
  /** descuento en edición: codigo '' = nuevo */
  editando = signal<string | null>(null);
  form = { nombre: '', pct: 10, requisito: '' };

  constructor() {
    this.catalogo.cargar(true).catch(() => { /* la alerta la muestra el interceptor */ });
  }

  monto(codigo: string, actual: number) {
    return this.cambios()[codigo] ?? actual;
  }

  escribir(codigo: string, texto: string, input: HTMLInputElement) {
    const n = leerMonto(texto);
    this.cambios.update((c) => ({ ...c, [codigo]: n }));
    input.value = n ? miles(n) : '';
  }

  descartar() {
    this.cambios.set({});
  }

  async guardar() {
    const lista = Object.entries(this.cambios()).map(([codigo, pesos]) => ({ codigo, pesos }));
    if (!lista.length) return;
    this.guardando.set(true);
    try {
      await firstValueFrom(this.catalogo.guardarTarifas(lista));
      this.cambios.set({});
    } catch { /* alerta del interceptor */ }
    this.guardando.set(false);
  }

  // ---------------------------------------------------------------- descuentos
  nuevo() {
    this.form = { nombre: '', pct: 10, requisito: '' };
    this.editando.set('');
  }

  editar(d: DescuentoCat) {
    this.form = { nombre: d.nombre, pct: d.pct, requisito: d.requisito };
    this.editando.set(d.codigo);
  }

  async guardarDescuento() {
    const f = this.form;
    if (!f.nombre.trim()) return this.ui.aviso('Escribí de qué se trata el descuento.');
    const pct = Math.round(Number(f.pct));
    if (!(pct >= 1 && pct <= 100)) return this.ui.aviso('El descuento tiene que ser entre 1 % y 100 %.');
    try {
      await firstValueFrom(this.catalogo.guardarDescuento(this.editando() || null, { nombre: f.nombre.trim(), pct, requisito: f.requisito.trim() }));
      this.editando.set(null);
      await this.catalogo.cargar(true);
    } catch { /* alerta del interceptor */ }
  }

  async borrar(d: DescuentoCat) {
    const ok = await this.ui.confirmar({
      titulo: `¿Borrar "${d.nombre}"?`,
      texto: 'No aparece más para elegir. Las personas que ya lo tienen lo conservan hasta que se lo cambies.',
      si: 'Borrar', peligro: true,
    });
    if (!ok) return;
    try {
      await firstValueFrom(this.catalogo.borrarDescuento(d.codigo));
      await this.catalogo.cargar(true);
    } catch { /* alerta del interceptor */ }
  }
}
