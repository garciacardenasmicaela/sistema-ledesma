import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, startWith } from 'rxjs';
import { AltaRespuesta, Credenciales, PersonaExistente, Servicio } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { SERVICIOS, TELEFONO_DE, dni, fecha, hoyISO, mensajeError, pesos } from '@core/utils/formato';
import { ArchivoInput } from '@shared/components/archivo-input/archivo-input';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ImpresionService } from '@core/services/impresion.service';
import { PersonasService } from '@core/services/personas.service';
import { PagosService } from '@core/services/pagos.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-alta',
  imports: [
    ReactiveFormsModule, RouterLink, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatRadioModule,
    MatAutocompleteModule, ArchivoInput, PageHeader,
  ],
  templateUrl: './alta.html',
  styleUrl: './alta.css',
})
export class Alta implements OnInit {
  private pagosSvc = inject(PagosService);
  private personas = inject(PersonasService);
  private impresion = inject(ImpresionService);
  servicioRuta = input<string>('', { alias: 'servicio' });
  /** ?dni=… desde la ficha ("Agregar servicio") */
  dniRuta = input<string>('', { alias: 'dni' });
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private ui = inject(UiService);
  catalogo = inject(CatalogoService);
  constancia = viewChild<ElementRef<HTMLElement>>('constancia');

  telefonoDe = TELEFONO_DE;
  hoy = hoyISO();
  p = pesos;
  f = fecha;
  dniFmt = dni;
  certificado = signal<File | null>(null);
  descArchivo = signal<File | null>(null);
  /** Si el DNI ya está en el sistema: se le agrega el servicio (no se la carga de nuevo). */
  existente = signal<PersonaExistente | null>(null);
  buscandoDni = signal(false);
  error = signal('');
  guardando = signal(false);
  hecho = signal<AltaRespuesta | null>(null);

  form = this.fb.nonNullable.group({
    dni: ['', [Validators.required, Validators.pattern(/^\d{7,8}$/)]],
    fechaNacimiento: ['', Validators.required],
    apellido: ['', Validators.required],
    nombre: ['', Validators.required],
    domicilio: [''],
    obraSocial: [''],
    telefono: ['', Validators.required],
    telefonoDe: ['Titular'],
    discapacidad: [false],
    /** autorizada por el director: no paga nada */
    autorizadaDirector: [false],
    tipoDiscapacidad: [''],
    servicio: ['' as Servicio | ''],
    actividadId: [0],
    plan: ['pm'],
    integrantes: [''],
    hermanos: [1],
    descuento: [''],
    autorizadoPor: [''],
    /** ¿pagó en el momento? (deshabilitado si tiene discapacidad: no paga) */
    pago: [false],
    medioPago: ['Efectivo'],
  });
  v = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue())), { initialValue: this.form.getRawValue() });

  cat = this.catalogo.catalogo;
  pileta = computed(() => this.cat()?.temporadas.pileta);
  colonia = computed(() => this.cat()?.temporadas.colonia);
  libresColonia = computed(() => (this.colonia()?.cupo ?? 250) - (this.colonia()?.ocupados ?? 0));
  descuentoInfo = computed(() => this.cat()?.descuentos.find((d) => d.codigo === this.v().descuento));

  /** Precio en vivo, igual que lo calcula el servidor. */
  /** No paga: con discapacidad o autorizada por el director. */
  sinCargo = computed(() => {
    const e = this.existente();
    return e ? e.exento : !!this.v().discapacidad || !!this.v().autorizadaDirector;
  });
  /** Por qué no paga (para los textos). */
  motivoSinCargo = computed(() => ((this.existente()?.discapacidad ?? this.v().discapacidad) ? 'certificado de discapacidad' : 'autorización del director'));
  /** Cuota básica mensual: la pagan todos (incluye las actividades); se suma si todavía no la pagó este mes. */
  cuota = computed(() => {
    const e = this.existente();
    if (this.sinCargo() || !this.v().servicio) return { cobra: false, ya: false, total: 0 };
    if (e?.cuotaMes) return { cobra: false, ya: true, total: 0 };
    const pct = this.descuentoInfo()?.pct ?? 0;
    const base = this.cat()?.precios?.['act'] ?? 0;
    // si ya tiene inscripciones con descuento, la cuota que calcula el sistema puede ser menor
    return { cobra: true, ya: false, total: e ? Math.min(e.cuotaTotal, Math.round(base * (1 - pct / 100))) : Math.round(base * (1 - pct / 100)) };
  });
  /** Nombre para el resumen y la pantalla final. */
  nombreHecho = computed(() => {
    const e = this.existente();
    if (e) return `${e.apellido}, ${e.nombre}`;
    const v = this.v();
    return v.apellido || v.nombre ? `${v.apellido}, ${v.nombre}` : '';
  });
  detallesExistente = computed(() => (this.existente()?.inscripciones ?? []).map((i) => i.detalle).join(', '));
  totalAPagar = computed(() => (this.sinCargo() ? 0 : this.precio().total + this.cuota().total));
  /** Actividades en las que ya está (no se puede inscribir dos veces). */
  yaEn = computed(() => new Set((this.existente()?.inscripciones ?? []).map((i) => i.servicio)));
  precio = computed(() => {
    const v = this.v();
    const pr = this.cat()?.precios ?? {};
    const chicos = Math.max(1, Number(v.hermanos) || 1);
    const base = v.servicio === 'pileta' ? pr[v.plan ?? 'pm'] ?? 0
      : v.servicio === 'colonia' ? (chicos === 1 ? pr['col1'] ?? 0 : (pr['colh'] ?? 0) * chicos)
      : 0; // las actividades van incluidas en la cuota básica
    if (this.sinCargo()) return { base, pct: 100, total: 0 };
    const pct = this.descuentoInfo()?.pct ?? 0;
    return { base, pct, total: Math.round(base * (1 - pct / 100)) };
  });
  servicioTexto = computed(() => {
    const s = this.v().servicio;
    return s ? SERVICIOS[s] : 'Sin elegir';
  });
  detalle = computed(() => {
    const v = this.v();
    if (v.servicio === 'actividad') return 'Cualquier actividad';
    if (v.servicio === 'pileta') return this.catalogo.plan(v.plan);
    if (v.servicio === 'colonia') return `${v.hermanos || 1} chico(s)`;
    return '';
  });

  async ngOnInit() {
    await this.catalogo.cargar(true).catch((e) => this.ui.error(e));
    const s = this.servicioRuta();
    if (s === 'pileta' || s === 'colonia' || s === 'actividad') this.form.patchValue({ servicio: s });
    if (this.dniRuta()) {
      this.form.patchValue({ dni: this.dniRuta() });
      await this.revisarDni();
    }
    const ajustarPago = () => {
      const libre = !!this.form.controls.discapacidad.value || !!this.form.controls.autorizadaDirector.value;
      if (libre) this.form.patchValue({ descuento: '', pago: false }, { emitEvent: false });
      if (libre) this.form.controls.pago.disable(); else this.form.controls.pago.enable();
    };
    this.form.controls.discapacidad.valueChanges.subscribe(() => setTimeout(ajustarPago));
    this.form.controls.autorizadaDirector.valueChanges.subscribe(() => setTimeout(ajustarPago));
  }

  async revisarDni() {
    const d = this.form.controls.dni.value.replace(/\D/g, '');
    this.form.controls.dni.setValue(d, { emitEvent: false });
    if (!/^\d{7,8}$/.test(d)) return this.existente.set(null);
    if (this.existente()?.dni === d) return;
    this.buscandoDni.set(true);
    try {
      const r = await firstValueFrom(this.personas.porDni(d));
      this.existente.set(r.existe ? (r as PersonaExistente) : null);
      if (r.existe) this.form.patchValue({ discapacidad: false, autorizadaDirector: false });
    } catch {
      this.existente.set(null); // si falla, se sigue como persona nueva (el sistema igual controla el DNI al guardar)
    } finally {
      this.buscandoDni.set(false);
    }
  }

  /** Otra persona: vuelve a pedir todos los datos. */
  cambiarPersona() {
    this.existente.set(null);
    this.form.patchValue({ dni: '' });
  }

  async guardar() {
    const v = this.form.getRawValue();
    const e = this.existente();
    const faltan: string[] = [];
    if (!e) {
      if (!/^\d{7,8}$/.test(v.dni)) faltan.push('DNI (7 u 8 números)');
      if (!v.apellido.trim()) faltan.push('apellido');
      if (!v.nombre.trim()) faltan.push('nombre');
      if (!v.fechaNacimiento) faltan.push('fecha de nacimiento');
      if (!v.telefono.trim()) faltan.push('teléfono');
      if (v.discapacidad && !v.tipoDiscapacidad) faltan.push('tipo de discapacidad');
      if (v.discapacidad && !this.certificado()) faltan.push('certificado de discapacidad');
    }
    if (!v.servicio) faltan.push('servicio');
    if (!this.sinCargo() && this.descuentoInfo()?.pct === 100 && !v.autorizadoPor.trim()) faltan.push('quién autoriza el descuento del 100 %');
    if (faltan.length) return this.error.set('Falta completar: ' + faltan.join(', ') + '.');
    if (e && v.servicio && this.yaEn().has(v.servicio)) return this.error.set(v.servicio === 'actividad' ? 'Ya está inscripta en actividades: los profes la suman a sus clases.' : 'Ya está inscripta en eso.');

    const servicio = {
      servicio: v.servicio as Servicio,
      plan: v.servicio === 'pileta' ? v.plan : undefined,
      integrantes: v.servicio === 'pileta' && v.plan.startsWith('f') ? v.integrantes : undefined,
      hermanos: v.servicio === 'colonia' ? Number(v.hermanos) || 1 : undefined,
      descuento: this.sinCargo() ? '' : v.descuento,
      autorizadoPor: !this.sinCargo() && this.descuentoInfo()?.pct === 100 ? v.autorizadoPor : undefined,
      pago: !this.sinCargo() && !!v.pago && this.totalAPagar() > 0,
      medioPago: v.medioPago,
    };
    this.guardando.set(true);
    this.error.set('');
    try {
      let r: AltaRespuesta;
      if (e) {
        r = await firstValueFrom(this.personas.agregarServicio(e.id, servicio));
      } else {
        r = await firstValueFrom(this.personas.crear({
          dni: v.dni, apellido: v.apellido, nombre: v.nombre, fechaNacimiento: v.fechaNacimiento, domicilio: v.domicilio || undefined,
          obraSocial: v.obraSocial || undefined, telefono: v.telefono, telefonoDe: v.telefonoDe, discapacidad: v.discapacidad, autorizadaDirector: v.autorizadaDirector,
          tipoDiscapacidad: v.discapacidad ? v.tipoDiscapacidad : undefined, ...servicio,
        }));
        const certificado = this.certificado();
        if (v.discapacidad && certificado) await firstValueFrom(this.personas.subirCertificado(r.id, certificado));
      }
      const desc = this.descArchivo();
      if (servicio.descuento && !servicio.autorizadoPor && desc) await firstValueFrom(this.personas.subirDescuento(r.inscripcionId, desc));
      this.hecho.set(r);
      window.scrollTo({ top: 0 });
    } catch (err) {
      this.error.set(mensajeError(err));
    } finally {
      this.guardando.set(false);
    }
  }

  otra() {
    this.form.reset();
    this.certificado.set(null);
    this.descArchivo.set(null);
    this.existente.set(null);
    this.hecho.set(null);
    this.catalogo.cargar(true).catch(() => { /* la alerta la muestra el interceptor */ });
  }

  async yaPago() {
    const r = this.hecho()!;
    try {
      await firstValueFrom(this.pagosSvc.marcarCuota(r.id, true));
      this.ui.ok('Marcado como pagado. Carnet habilitado.');
      this.router.navigate(['/admin/personas', r.id]);
    } catch (e) {
      this.ui.error(e);
    }
  }

  imprimir() {
    this.impresion.imprimir(this.constancia()?.nativeElement, 'Constancia de inscripción');
  }
}
