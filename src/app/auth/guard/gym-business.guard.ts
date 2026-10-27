import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { AdministracionService } from '../../services/administracion.service';
import { TokenService } from '../../services/token.service';
import { LicenseService } from '../../services/license.service';
import { LICENSE_USABLE } from '../../interfaces/license';

export const gymBusinessGuard: CanActivateFn = () => {
  const company = inject(AdministracionService);
  const token = inject(TokenService);
  const router = inject(Router);
  const license = inject(LicenseService);
  const isAdmin = token.getAuthorities().some((role: string) => ['ADMIN', 'ROLE_ADMIN'].includes(role));
  const isGymUser = isAdmin || token.getPermissions().some(p => ['GYM_RECEPCION','GYM_INSTRUCTOR'].includes(p));
  if (!isGymUser) return router.parseUrl(token.getDefaultRoute());
  return company.obtenerEmpresa().pipe(
    map(value => value.businessType === 'FITNESS' && value.businessSegment === 'GYM'),
    switchMap(isGymProfile => isGymProfile ? license.obtenerEstado() : of(null)),
    map(status => status && LICENSE_USABLE.includes(status.status) ? true : router.parseUrl('/dashboard')),
    catchError(() => of(router.parseUrl('/dashboard'))),
  );
};
