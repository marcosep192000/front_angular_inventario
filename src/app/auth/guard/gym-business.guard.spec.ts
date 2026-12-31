import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { gymBusinessGuard } from './gym-business.guard';
import { AdministracionService } from '../../services/administracion.service';
import { TokenService } from '../../services/token.service';
import { LicenseService } from '../../services/license.service';

describe('gymBusinessGuard', () => {
  const run = () => TestBed.runInInjectionContext(() => gymBusinessGuard({} as any, {} as any) as any);
  let authorities: string[];
  let permissions: string[];
  let businessType = 'FITNESS';
  let businessSegment = 'GYM';
  beforeEach(() => TestBed.configureTestingModule({ providers: [
    { provide: Router, useValue: { parseUrl: (value: string) => value } },
    { provide: TokenService, useValue: {
      getAuthorities: () => authorities,
      getPermissions: () => permissions,
      getDefaultRoute: () => '/dashboard',
    } },
    { provide: AdministracionService, useValue: {
      obtenerEmpresa: () => of({ businessType, businessSegment }),
    } },
    { provide: LicenseService, useValue: { obtenerEstado: () => of({ status: 'VALID' }) } },
  ] }));
  beforeEach(() => { authorities = ['ADMIN']; permissions = []; businessType = 'FITNESS'; businessSegment = 'GYM'; });
  it('permits ADMIN in FITNESS/GYM', done => (run() as any).subscribe((value: unknown) => { expect(value).toBeTrue(); done(); }));
  it('permits VENDEDOR with GYM_RECEPCION permission for a licensed Gym business', done => {
    authorities = ['ROLE_VENDEDOR']; permissions = ['GYM_RECEPCION'];
    (run() as any).subscribe((value: unknown) => { expect(value).toBeTrue(); done(); });
  });
  it('denies VENDEDOR without GYM_RECEPCION permission', () => {
    authorities = ['ROLE_VENDEDOR']; permissions = [];
    expect(run()).toBe('/dashboard');
  });
  it('denies an unauthenticated user', () => {
    authorities = []; permissions = [];
    expect(run()).toBe('/dashboard');
  });
  it('redirects an incompatible business profile', done => {
    businessType = 'RETAIL'; businessSegment = 'GENERAL';
    (run() as any).subscribe((value: unknown) => { expect(value).toBe('/dashboard'); done(); });
  });
});
