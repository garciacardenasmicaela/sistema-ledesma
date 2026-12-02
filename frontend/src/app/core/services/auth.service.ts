import { HttpClient, HttpContext } from '@angular/common/http';
import { conMensaje, enSegundoPlano, MENSAJE_EXITO, SIN_ALERTA_ERROR } from '@core/http/contexto';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Rol, Sesion } from '@core/models';
import { borrarPadronLocal } from './padron.service';
import { tap } from 'rxjs';

const CLAVE = 'ledesma.sesion';

/** Sesión del usuario: login, cambio de clave y salida. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  readonly sesion = signal<Sesion | null>(this.leer());
  readonly usuario = computed(() => this.sesion()?.usuario ?? null);
  readonly rol = computed(() => this.usuario()?.rol ?? null);
  readonly debeCambiarClave = computed(() => !!this.sesion()?.debeCambiarClave);

  constructor() {
    // al abrir la app se confirma con el servidor que la cookie siga siendo válida
    // (si venció o se dio de baja la cuenta, el interceptor cierra la sesión con el 401)
    // Se difiere un instante: el interceptor necesita este mismo servicio, y pedirlo mientras todavía se está
    // construyendo daba un error de dependencia circular (que se perdía en silencio y la verificación no se hacía).
    if (this.sesion()) setTimeout(() => this.verificarSesion());
  }

  /** Confirma con el servidor que la cookie siga siendo válida y actualiza los datos de la sesión. */
  verificarSesion() {
    if (!this.sesion()) return;
    this.http.get<Sesion>('/api/auth/yo', { context: enSegundoPlano() }).subscribe({
      next: (s) => this.guardar({ ...this.sesion()!, ...s }),
      error: (e) => { if (e?.status !== 401) console.warn('No se pudo verificar la sesión', e); /* el 401 lo resuelve el interceptor */ },
    });
  }

  login(usuario: string, clave: string) {
    return this.http.post<Sesion>('/api/auth/login', { usuario, clave }, { context: new HttpContext().set(SIN_ALERTA_ERROR, true).set(MENSAJE_EXITO, '¡Bienvenido/a! Ingresaste correctamente.') }).pipe(tap((r) => this.guardar(r)));
  }

  cambiarClave(actual: string, nueva: string) {
    return this.http.post('/api/auth/cambiar-clave', { actual, nueva }, { context: conMensaje('Clave cambiada con éxito.') }).pipe(
      tap(() => {
        const s = this.sesion();
        if (s) this.guardar({ ...s, debeCambiarClave: false });
      }),
    );
  }

  salir() {
    // el servidor borra la cookie httpOnly (desde JavaScript no se puede)
    this.http.post('/api/auth/salir', {}, { context: enSegundoPlano() }).subscribe({ error: () => { /* sin conexión: vence sola */ } });
    this.sesion.set(null);
    try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
    borrarPadronLocal(); // los datos de carnets no quedan en el celular al salir
    this.router.navigateByUrl('/ingresar');
  }

  /** Pantalla de inicio según el rol */
  inicioDe(rol: Rol) {
    return { admin: '/admin', profesor: '/profe', usuario: '/mi/carnet', control: '/escanear' }[rol];
  }

  private guardar(s: Sesion) {
    this.sesion.set(s);
    try { localStorage.setItem(CLAVE, JSON.stringify(s)); } catch { /* sin almacenamiento */ }
  }

  private leer(): Sesion | null {
    try {
      const s = localStorage.getItem(CLAVE);
      if (!s) return null;
      const datos = JSON.parse(s) as Sesion & { token?: string };
      // formato viejo, con el token guardado: se borra y se vuelve a ingresar (ahora va en cookie)
      if (datos.token) {
        localStorage.removeItem(CLAVE);
        return null;
      }
      return datos;
    } catch {
      return null;
    }
  }
}
