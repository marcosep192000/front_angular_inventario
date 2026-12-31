import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { GymMemberComponent } from './gym-member.component';
import { ClientService } from '../../services/client.service';
import { GymService } from '../../services/gym.service';
import { TokenService } from '../../services/token.service';
import { HttpClient } from '@angular/common/http';

describe('GymMemberComponent', () => {
  let component: GymMemberComponent;
  let gym: jasmine.SpyObj<GymService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let authorities: string[];
  let permissions: string[];
  const expiredActive = { membershipId: 2, status: 'ACTIVE', expired: true } as any;
  beforeEach(async () => {
    authorities = ['ADMIN'];
    permissions = [];
    gym = jasmine.createSpyObj('GymService', ['memberProfile', 'memberStatus', 'memberships', 'membershipPlans', 'paymentHistory', 'attendanceHistory', 'rejectedAccessHistory', 'financialStatus', 'creditBalance', 'accessOverrideHistory', 'routines', 'routineCatalog', 'trainingSessions', 'bodyMeasurements', 'createMembership', 'renewMembership', 'payMembership', 'authorizeAccessOverride', 'revokeAccessOverride']);
    gym.memberStatus.and.returnValue(of({ clientId: 1, status: 'SCHEDULED', membershipId: 2, planName: 'Mensual', startDate: '2026-11-01', expiresAt: '2026-11-30', daysRemaining: null, daysExpired: null, pendingRenewal: false, financialStatus: null })); gym.memberships.and.returnValue(of([])); gym.membershipPlans.and.returnValue(of([])); gym.paymentHistory.and.returnValue(of([])); gym.attendanceHistory.and.returnValue(of([])); gym.rejectedAccessHistory.and.returnValue(of([])); gym.financialStatus.and.returnValue(of({} as any)); gym.creditBalance.and.returnValue(of({ walletId: null, availableAmount: 0, movementKind: null, movementId: null })); gym.accessOverrideHistory.and.returnValue(of({ content: [], totalPages: 0, totalElements: 0 } as any)); gym.routines.and.returnValue(of([])); gym.routineCatalog.and.returnValue(of([])); gym.trainingSessions.and.returnValue(of([])); gym.bodyMeasurements.and.returnValue(of([]));
    dialog = jasmine.createSpyObj('MatDialog', ['open']);
    await TestBed.configureTestingModule({ imports: [GymMemberComponent, NoopAnimationsModule], providers: [
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '1' }, queryParamMap: { get: () => null } } } },
      { provide: ClientService, useValue: { obtenerClientePorId: () => of({ id: 1, name: 'Ana', lastName: '', status: false }) } },
      { provide: GymService, useValue: gym }, { provide: MatDialog, useValue: dialog },
      { provide: TokenService, useValue: { getAuthorities: () => authorities, getPermissions: () => permissions } }, { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) }, { provide: HttpClient, useValue: { get: () => of([]), post: () => of({}) } },
    ] }).overrideProvider(MatDialog, { useValue: dialog }).compileComponents();
    const fixture: ComponentFixture<GymMemberComponent> = TestBed.createComponent(GymMemberComponent); component = fixture.componentInstance; fixture.detectChanges();
  });
  it('loads scheduled prepayment state and all histories', () => { expect(component.status?.status).toBe('SCHEDULED'); expect(gym.paymentHistory).toHaveBeenCalledWith(1); expect(gym.attendanceHistory).toHaveBeenCalledWith(1); });
  it('does not renew non ACTIVE memberships', () => { component.renew({ membershipId: 2, status: 'PENDING' } as any); expect(dialog.open).not.toHaveBeenCalled(); });
  it('prevents duplicate payment while pending operation', () => { component.operating.add(2); component.pay({ membershipId: 2, status: 'PENDING' } as any); expect(dialog.open).not.toHaveBeenCalled(); });
  it('offers payment only for authorized users with an OPEN or PARTIAL positive balance', () => {
    const active = { membershipId: 2, status: 'ACTIVE' } as any;
    component.financials[2] = { membershipId: 2, feeStatus: 'OPEN', remainingAmount: 12000 } as any;
    expect(component.canPay(active)).toBeTrue();
    component.financials[2] = { ...component.financials[2], feeStatus: 'PARTIAL' };
    expect(component.canPay(active)).toBeTrue();
    component.financials[2] = { ...component.financials[2], feeStatus: 'PARTIALLY_PAID' };
    expect(component.canPay(active)).toBeTrue();
    component.financials[2] = { ...component.financials[2], feeStatus: 'PAID', remainingAmount: 0 };
    expect(component.canPay(active)).toBeFalse();
    component.financials[2] = { ...component.financials[2], feeStatus: 'OPEN', remainingAmount: 1 };
    authorities = ['VENDEDOR'];
    expect(component.canPay(active)).toBeFalse();
  });
  it('allows invoice preparation for ADMIN or fiscal issuance authority only', () => {
    expect(component.canInvoice).toBeTrue();
    authorities = ['COMPROBANTES_FISCALES_EMITIR'];
    expect(component.canInvoice).toBeTrue();
    authorities = ['GYM_RECEPCION'];
    expect(component.canInvoice).toBeFalse();
  });
  it('offers payment to GYM_RECEPCION permission without granting fiscal issuance', () => {
    const active = { membershipId: 2, status: 'ACTIVE' } as any;
    authorities = ['ROLE_VENDEDOR']; permissions = ['GYM_RECEPCION'];
    component.financials[2] = { membershipId: 2, feeStatus: 'OPEN', remainingAmount: 12000 } as any;
    expect(component.canPay(active)).toBeTrue();
    expect(component.canInvoice).toBeFalse();
  });
  it('loads the Gym profile and payment history for reception without requesting ADMIN plans', () => {
    authorities = ['ROLE_VENDEDOR']; permissions = ['GYM_RECEPCION'];
    gym.memberProfile.and.returnValue(of({ id: 1, name: 'Ana', lastName: null, cuit: null, tel: '1', email: 'a@test' }));
    gym.membershipPlans.calls.reset(); gym.paymentHistory.calls.reset();
    component.load(1);
    expect(gym.memberProfile).toHaveBeenCalledWith(1);
    expect(gym.paymentHistory).toHaveBeenCalledWith(1);
    expect(gym.membershipPlans).not.toHaveBeenCalled();
    expect(component.client?.name).toBe('Ana');
  });
  it('offers exceptional authorization only to ADMIN for an expired ACTIVE membership', () => { expect(component.canAuthorizeOverride(expiredActive)).toBeTrue(); expect(component.canAuthorizeOverride({ ...expiredActive, status: 'PENDING' })).toBeFalse(); expect(component.canAuthorizeOverride({ ...expiredActive, status: 'CANCELLED' })).toBeFalse(); expect(component.canAuthorizeOverride({ ...expiredActive, expired: false })).toBeFalse(); });
  it('creates an exceptional authorization with the exact dialog request and refreshes the member', () => {
    dialog.open.and.returnValue({ afterClosed: () => of({ reason: 'Acceso excepcional', durationMinutes: 30 }) } as any); gym.authorizeAccessOverride.and.returnValue(of(9));
    component.authorizeOverride(expiredActive);
    expect(gym.authorizeAccessOverride).toHaveBeenCalledWith(2, { reason: 'Acceso excepcional', durationMinutes: 30 }); expect(component.overrideFor(2)?.overrideId).toBe(9);
  });
  it('revokes a locally visible authorization only after explicit confirmation', () => {
    spyOn(window, 'confirm').and.returnValue(true); gym.revokeAccessOverride.and.returnValue(of(void 0));
    component.revokeOverride({ overrideId: 9, membershipId: 2, reason: 'Acceso excepcional', durationMinutes: 30, revoked: false });
    expect(gym.revokeAccessOverride).toHaveBeenCalledWith(9); expect(component.overrideFor(2)?.revoked).toBeTrue();
  });
});
