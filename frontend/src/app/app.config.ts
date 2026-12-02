import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localeEsAr from '@angular/common/locales/es-AR';
import { ApplicationConfig, ErrorHandler, LOCALE_ID, provideZoneChangeDetection } from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { PaginadorEs } from '@core/paginador-es';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter, TitleStrategy, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { alertasInterceptor } from '@core/interceptors/alertas.interceptor';
import { authInterceptor } from '@core/interceptors/auth.interceptor';
import { cargaInterceptor } from '@core/interceptors/carga.interceptor';
import { compresionInterceptor } from '@core/interceptors/compresion.interceptor';
import { ErroresGlobales } from '@core/errores.handler';
import { TituloStrategy } from '@core/titulo.strategy';
import { routes } from './app.routes';

registerLocaleData(localeEsAr);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withInterceptors([cargaInterceptor, compresionInterceptor, authInterceptor, alertasInterceptor])),
    provideAnimationsAsync(),
    { provide: ErrorHandler, useClass: ErroresGlobales },
    { provide: MatPaginatorIntl, useClass: PaginadorEs },
    { provide: TitleStrategy, useClass: TituloStrategy },
    { provide: LOCALE_ID, useValue: 'es-AR' },
    // campos con la etiqueta arriba, como en el diseño
    { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { appearance: 'outline', floatLabel: 'always', subscriptSizing: 'dynamic' } },
  ],
};
