import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GymService } from '../../services/gym.service';
import { GymReceptionComponent } from './gym-reception.component';

describe('GymReceptionComponent', () => {
  let fixture: ComponentFixture<GymReceptionComponent>;
  let component: GymReceptionComponent;
  let gym: jasmine.SpyObj<GymService>;
  const member = { id: 1, name: 'Ana', lastName: 'Gimenez', cuit: '1', tel: '1', email: 'ana@test', address: '', status: false } as any;
  const active = { clientId: 1, status: 'ACTIVE', membershipId: 10, planName: 'Mensual', startDate: '2026-01-01', expiresAt: '2099-12-31', daysRemaining: 16, daysExpired: null, pendingRenewal: false } as any;
  const membership = { membershipId: 10, clientId: 1, planId: 1, planName: 'Mensual', startDate: '2026-01-01', expiresAt: '2099-12-31', agreedPrice: 100, status: 'ACTIVE', expired: false, allActivities: false, activities: [{ id: 4, code: 'FUNC', name: 'Funcional', active: true }] } as any;
  beforeEach(async () => {
    gym = jasmine.createSpyObj<GymService>('GymService', ['memberProfiles', 'memberStatus', 'memberships', 'financialStatus', 'registerAttendance', 'todayAttendances', 'attendanceHistory', 'rejectedAccessHistory', 'expiringMemberships', 'expiredMemberships']);
    gym.memberProfiles.and.returnValue(of([member]));
    gym.memberStatus.and.returnValue(of(active)); gym.memberships.and.returnValue(of([membership])); gym.financialStatus.and.returnValue(of({ accessEligible: true } as any)); gym.todayAttendances.and.returnValue(of([])); gym.attendanceHistory.and.returnValue(of([])); gym.rejectedAccessHistory.and.returnValue(of([])); gym.expiringMemberships.and.returnValue(of([])); gym.expiredMemberships.and.returnValue(of([]));
    await TestBed.configureTestingModule({ imports: [GymReceptionComponent, NoopAnimationsModule, RouterTestingModule], providers: [
      { provide: GymService, useValue: gym },
      { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) },
    ] }).compileComponents();
    fixture = TestBed.createComponent(GymReceptionComponent); component = fixture.componentInstance; fixture.detectChanges();
  });
  it('does not enable attendance for SCHEDULED memberships', () => {
    gym.memberStatus.and.returnValue(of({ ...active, status: 'SCHEDULED', startDate: '2026-11-01' }));
    component.selectClient(member);
    expect(component.statusLabel()).toBe('Programada'); expect(component.canRegister).toBeFalse();
  });
  it('loads reception search through the Gym member endpoint', () => {
    expect(gym.memberProfiles).toHaveBeenCalled();
    component.search = 'Ana'; component.filterClients();
    expect(component.filteredClients).toEqual([member]);
  });
  it('requires a membership selection when several active memberships grant access', () => {
    gym.memberships.and.returnValue(of([membership, { ...membership, membershipId: 11, planName: 'Pase libre' }]));
    component.selectClient(member);
    expect(component.requiresMembershipSelection).toBeTrue(); expect(component.canRegister).toBeFalse();
    component.selectedMembershipId = 11; expect(component.canRegister).toBeTrue();
  });
  it('prevents a duplicate attendance while the first request is pending', () => {
    gym.registerAttendance.and.returnValue(of({} as any)); component.selectClient(member);
    component.registering = true; component.registerAttendance(); expect(gym.registerAttendance).not.toHaveBeenCalled();
  });
  it('shows backend attendance errors without changing eligibility', () => {
    gym.registerAttendance.and.returnValue(throwError(() => ({ error: { message: 'Seleccione una membresía' } }))); component.selectClient(member);
    component.registerAttendance(); expect(component.error).toBe('Seleccione una membresía'); expect(component.canRegister).toBeTrue();
  });
  it('uses the membership activity and preserves the idempotency key for the same retry', () => {
    gym.registerAttendance.and.returnValue(throwError(() => ({ error: { message: 'Sin respuesta' } })));
    component.selectClient(member); component.registerAttendance(); component.registerAttendance();
    const first = gym.registerAttendance.calls.argsFor(0); const second = gym.registerAttendance.calls.argsFor(1);
    expect(first.slice(0, 4)).toEqual([1, 10, 4, false]); expect(first[4]).toBeTruthy(); expect(second[4]).toBe(first[4]);
  });
});
