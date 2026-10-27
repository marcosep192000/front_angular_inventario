import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { waiterGuard } from './waiter.guard';
import { WaiterSessionService } from '../../services/waiter-session.service';

describe('waiterGuard', () => {
  it('allows /mozo only with an active mobile waiter session', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: WaiterSessionService, useValue: { active: () => true } },
      ],
    });

    const result = TestBed.runInInjectionContext(() => waiterGuard({} as never, {} as never));

    expect(result).toBeTrue();
  });

  it('redirects an unauthenticated waiter only to /mozo/login', () => {
    const router = jasmine.createSpyObj<Router>('Router', ['parseUrl']);
    const mobileLogin = {} as ReturnType<Router['parseUrl']>;
    router.parseUrl.and.returnValue(mobileLogin);

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: WaiterSessionService, useValue: { active: () => false } },
      ],
    });

    const result = TestBed.runInInjectionContext(() => waiterGuard({} as never, {} as never));

    expect(result).toBe(mobileLogin);
    expect(router.parseUrl).toHaveBeenCalledWith('/mozo/login');
  });
});
