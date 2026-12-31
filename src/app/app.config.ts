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
import { MatPaginatorIntl } from '@angular/material/paginator';

export function spanishPaginator(): MatPaginatorIntl {
  const paginator = new MatPaginatorIntl();
  paginator.itemsPerPageLabel = 'Elementos por página:';
  paginator.nextPageLabel = 'Página siguiente';
  paginator.previousPageLabel = 'Página anterior';
  paginator.firstPageLabel = 'Primera página';
  paginator.lastPageLabel = 'Última página';
  paginator.getRangeLabel = (page, pageSize, length) => {
    if (length === 0 || pageSize === 0) return `0 de ${length}`;
    const start = page * pageSize;
    const end = start < length ? Math.min(start + pageSize, length) : start + pageSize;
    return `${start + 1} – ${end} de ${length}`;
  };
  return paginator;
}


export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes),
    { provide: LOCALE_ID, useValue: 'es-AR' },
    { provide: MatPaginatorIntl, useFactory: spanishPaginator },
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
