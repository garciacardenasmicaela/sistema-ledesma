import { ComoFunciona } from '@shared/components/como-funciona/como-funciona';
import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Rol } from '@core/models';
import { AuthService } from '@core/services/auth.service';
import { CatalogoService } from '@core/services/catalogo.service';
import { BadgesService } from '@core/services/badges.service';

type Item = [ruta: string, texto: string, icono: string, badge?: string];

const MENU: Record<Rol, { titulo: string; grupos: [string, Item[]][] }> = {
  admin: {
    titulo: 'Administración',
    grupos: [
      ['Día a día', [
        ['/admin', 'Inicio', 'home'], ['/admin/alta', 'Nueva inscripción', 'person_add'], ['/admin/usuarios', 'Usuarios y carnets', 'group'],
        ['/admin/pagos', 'Pagos', 'payments', 'comprobantes'], ['/escanear', 'Escanear carnet', 'qr_code_scanner'],
      ]],
      ['Complejo', [
        ['/admin/actividades', 'Actividades', 'sports_soccer'], ['/admin/profesores', 'Profesores', 'sports', 'solicitudes'],
        ['/admin/calendario', 'Calendario', 'calendar_month'], ['/admin/temporadas', 'Pileta y colonia', 'pool'],
      ]],
      ['Convenios y espacios', [['/admin/colegios', 'Colegios', 'school', 'colegios'], ['/admin/alquileres', 'Alquileres', 'stadium']]],
      ['Gestión', [['/admin/reportes', 'Reportes', 'bar_chart'], ['/admin/historiales', 'Historiales', 'history_edu'], ['/admin/tarifas', 'Tarifas y descuentos', 'sell']]],
      ['Sistema', [
        ['/admin/equipo', 'Equipo', 'manage_accounts'], ['/admin/configuracion', 'Configuración', 'tune'],
        ['/admin/respaldos', 'Respaldos', 'backup'], ['/admin/estado', 'Estado del sistema', 'monitor_heart', 'sistema'],
      ]],
    ],
  },
  profesor: {
    titulo: 'Profesor',
    grupos: [['Mi espacio', [
      ['/profe', 'Mis clases', 'sports_soccer'], ['/profe/alumnos', 'Mis alumnos', 'group'], ['/profe/horarios', 'Disciplinas y horarios', 'event', 'solicitudes'],
      ['/profe/perfil', 'Mi perfil y carnet', 'account_circle'], ['/escanear', 'Escanear carnet', 'qr_code_scanner'],
    ]]],
  },
  usuario: {
    titulo: 'Usuario',
    grupos: [['Mi cuenta', [
      ['/mi/carnet', 'Mi carnet', 'badge'], ['/mi/pagos', 'Mis pagos', 'payments', 'pago'], ['/mi/inscripciones', 'Mis inscripciones', 'list_alt'],
      ['/mi/datos', 'Mis datos', 'account_circle'],
    ]]],
  },
  control: { titulo: 'Portería', grupos: [['Entrada', [['/escanear', 'Escanear carnet', 'qr_code_scanner']]]] },
};

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-shell',
  imports: [ComoFunciona, 
    RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatToolbarModule, MatIconModule, MatButtonModule,
    MatMenuModule, MatBadgeModule,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  badges = inject(BadgesService);
  auth = inject(AuthService);
  catalogo = inject(CatalogoService);
  private router = inject(Router);

  movil = toSignal(inject(BreakpointObserver).observe('(max-width: 1000px)').pipe(map((r) => r.matches)), { initialValue: false });
  menu = computed(() => MENU[this.auth.rol() ?? 'usuario']);
  inicio = computed(() => this.auth.inicioDe(this.auth.rol() ?? 'usuario'));

  constructor() {
    this.badges.refrescar();
    this.catalogo.cargar().catch(() => {});
    // los contadores del menú se actualizan al cambiar de pantalla
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.badges.refrescar());
  }
}
