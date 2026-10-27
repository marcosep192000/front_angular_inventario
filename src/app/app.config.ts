import { ApplicationConfig, LOCALE_ID } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { HttpErrorResponse, provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideToastr } from 'ngx-toastr';
import { authInterceptor } from './auth/interceptor/auth.interceptor';
import { spinnerInterceptor } from './auth/interceptor/spinner.interceptor';
import { licenseInterceptor } from './auth/interceptor/license.interceptor';
import { waiterInterceptor } from './auth/interceptor/waiter.interceptor';


export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes),
    { provide: LOCALE_ID, useValue: 'es-AR' },
    provideAnimationsAsync(),
    provideHttpClient(
    withFetch(),
    withInterceptors([waiterInterceptor, authInterceptor, licenseInterceptor, spinnerInterceptor])
  ),
    // Evita repetir el mismo aviso cuando interceptor y componente reciben
    // la misma respuesta; los componentes siguen controlando el contenido.
    provideToastr({ preventDuplicates: true }), 
  ]
};
