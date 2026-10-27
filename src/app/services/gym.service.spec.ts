import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { GymService } from './gym.service';

describe('GymService', () => {
  let service: GymService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(GymService); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('uses the backend Gym contracts for plans and expiration queries', () => {
    service.membershipPlans().subscribe(); http.expectOne(request => request.method === 'GET' && request.url.endsWith('/gym/membership-plans')).flush([]);
    service.createMembershipPlan({ name: 'Mensual', durationDays: 30, price: 100, kind: 'TIME_PERIOD', classCredits: null, activityIds: [3] }).subscribe(); const create = http.expectOne(request => request.method === 'POST' && request.url.endsWith('/gym/membership-plans')); expect(create.request.body).toEqual({ name: 'Mensual', durationDays: 30, price: 100, kind: 'TIME_PERIOD', classCredits: null, activityIds: [3] }); create.flush({});
    service.updateMembershipPlan(4, { name: 'Anual', durationDays: 365, price: 1000, kind: 'CLASS_PACKAGE', classCredits: 12, activityIds: [3] }).subscribe(); http.expectOne(request => request.method === 'PUT' && request.url.endsWith('/gym/membership-plans/4')).flush({});
    service.setMembershipPlanActive(4, { active: false }).subscribe(); const active = http.expectOne(request => request.method === 'PUT' && request.url.endsWith('/gym/membership-plans/4/active')); expect(active.request.body).toEqual({ active: false }); active.flush({});
    service.expiringMemberships('2026-10-15').subscribe(); const expiring = http.expectOne(request => request.url.endsWith('/gym/memberships/expiring')); expect(expiring.request.params.get('date')).toBe('2026-10-15'); expiring.flush([]);
    service.expiredMemberships().subscribe(); http.expectOne(request => request.method === 'GET' && request.url.endsWith('/gym/memberships/expired')).flush([]);
  });

  it('sends attendance selection and idempotency data using the backend contract', () => {
    service.registerAttendance(7).subscribe(); const implicit = http.expectOne(request => request.url.endsWith('/gym/members/7/attendances')); expect(implicit.request.params.has('membershipId')).toBeFalse(); implicit.flush({});
    service.registerAttendance(7, 8, 4, false, 'attendance-key').subscribe(); const explicit = http.expectOne(request => request.url.endsWith('/gym/members/7/attendances')); expect(explicit.request.params.get('membershipId')).toBe('8'); expect(explicit.request.params.get('activityId')).toBe('4'); expect(explicit.request.headers.get('X-Idempotency-Key')).toBe('attendance-key'); expect(explicit.request.body).toEqual({ confirmRepeatedAttendance: false }); explicit.flush({});
  });

  it('uses the ADMIN access override contracts without inventing a query endpoint', () => {
    service.authorizeAccessOverride(8, { reason: 'Ingreso excepcional', durationMinutes: 30 }).subscribe();
    const authorize = http.expectOne(request => request.method === 'POST' && request.url.endsWith('/gym/memberships/8/access-overrides'));
    expect(authorize.request.body).toEqual({ reason: 'Ingreso excepcional', durationMinutes: 30 }); authorize.flush(17);
    service.revokeAccessOverride(17).subscribe();
    const revoke = http.expectOne(request => request.method === 'POST' && request.url.endsWith('/gym/access-overrides/17/revoke'));
    expect(revoke.request.body).toEqual({}); revoke.flush(null);
  });
});
