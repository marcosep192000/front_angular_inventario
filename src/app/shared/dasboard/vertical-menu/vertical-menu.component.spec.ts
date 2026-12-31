import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';

import { AdministracionService } from '../../../services/administracion.service';
import { TokenService } from '../../../services/token.service';
import { UiRefreshService } from '../../../services/ui-refresh.service';
import { LicenseService } from '../../../services/license.service';
import { EnvasesService } from '../../../pages/envases/envases.service';
import { VerticalMenuComponent } from './vertical-menu.component';

describe('VerticalMenuComponent business profile visibility', () => {
  let fixture: ComponentFixture<VerticalMenuComponent>;
  let company: jasmine.SpyObj<AdministracionService>;
  let token: jasmine.SpyObj<TokenService>;

  beforeEach(async () => {
    company = jasmine.createSpyObj<AdministracionService>('AdministracionService', ['obtenerEmpresa', 'obtenerLogo']);
    token = jasmine.createSpyObj<TokenService>('TokenService', ['getUserName', 'getAuthorities', 'hasPermission', 'logOut']);
    token.getUserName.and.returnValue('Usuario');
    token.getAuthorities.and.returnValue([]);
    token.hasPermission.and.returnValue(true);
    company.obtenerEmpresa.and.returnValue(of({ businessType: 'GASTRONOMY' } as any));
    company.obtenerLogo.and.returnValue(throwError(() => new Error('sin logo')));
    await TestBed.configureTestingModule({
      imports: [VerticalMenuComponent, RouterTestingModule],
      providers: [
        { provide: EnvasesService, useValue: { consultar: () => of(false), activo: () => false } },
        { provide: AdministracionService, useValue: company },
        { provide: TokenService, useValue: token },
        { provide: UiRefreshService, useValue: { logoActualizado$: new Subject<void>() } },
        { provide: LicenseService, useValue: { obtenerEstado: () => of({ status: 'VALID' }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(VerticalMenuComponent);
  });

  it('oculta Envases retornables cuando la configuración está apagada', () => {
    company.obtenerEmpresa.and.returnValue(of({ businessType: 'RETAIL' } as any));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Envases retornables');
  });

  const salonVisible = () => fixture.nativeElement.textContent.includes('Salón');
  const kitchenVisible = () => fixture.nativeElement.textContent.includes('Cocina');
  const gymVisible = () => fixture.nativeElement.textContent.includes('Gimnasio');

  it('muestra Gimnasio sólo para ADMIN en FITNESS/GYM', () => {
    company.obtenerEmpresa.and.returnValue(of({ businessType: 'FITNESS', businessSegment: 'GYM' } as any));
    token.getAuthorities.and.returnValue(['ADMIN']);
    fixture.detectChanges();

    expect(gymVisible()).toBeTrue();
  });

  it('muestra Gimnasio para GYM_RECEPCION en FITNESS/GYM', () => {
    company.obtenerEmpresa.and.returnValue(of({ businessType: 'FITNESS', businessSegment: 'GYM' } as any));
    token.getAuthorities.and.returnValue(['ROLE_VENDEDOR']);
    token.hasPermission.and.callFake(permission => permission === 'GYM_RECEPCION');
    fixture.detectChanges();

    expect(gymVisible()).toBeTrue();
  });

  it('oculta Gimnasio para VENDEDOR sin GYM_RECEPCION', () => {
    company.obtenerEmpresa.and.returnValue(of({ businessType: 'FITNESS', businessSegment: 'GYM' } as any));
    token.getAuthorities.and.returnValue(['ROLE_VENDEDOR']);
    token.hasPermission.and.returnValue(false);
    fixture.detectChanges();

    expect(gymVisible()).toBeFalse();
  });

  it('muestra Salón para GASTRONOMY con VENTAS_VER', () => {
    fixture.detectChanges();

    expect(salonVisible()).toBeTrue();
    expect(kitchenVisible()).toBeTrue();
  });

  it('oculta Salón para RETAIL', () => {
    company.obtenerEmpresa.and.returnValue(of({ businessType: 'RETAIL' } as any));
    fixture.detectChanges();

    expect(salonVisible()).toBeFalse();
    expect(kitchenVisible()).toBeFalse();
  });

  it('oculta Salón para FITNESS', () => {
    company.obtenerEmpresa.and.returnValue(of({ businessType: 'FITNESS' } as any));
    fixture.detectChanges();

    expect(salonVisible()).toBeFalse();
    expect(kitchenVisible()).toBeFalse();
  });

  it('oculta Salón para GASTRONOMY sin VENTAS_VER', () => {
    token.hasPermission.and.returnValue(false);
    fixture.detectChanges();

    expect(salonVisible()).toBeFalse();
    expect(kitchenVisible()).toBeFalse();
  });

  it('mantiene Salón oculto si obtenerEmpresa falla', () => {
    company.obtenerEmpresa.and.returnValue(throwError(() => new Error('offline')));
    fixture.detectChanges();

    expect(salonVisible()).toBeFalse();
    expect(kitchenVisible()).toBeFalse();
    expect(fixture.componentInstance.businessType).toBeNull();
  });
});
