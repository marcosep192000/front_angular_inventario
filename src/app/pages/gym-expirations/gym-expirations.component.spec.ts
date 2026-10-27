import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { GymExpirationsComponent } from './gym-expirations.component';
import { GymService } from '../../services/gym.service';

describe('GymExpirationsComponent', () => {
  let component: GymExpirationsComponent;
  let gym: jasmine.SpyObj<GymService>;
  beforeEach(async () => {
    gym = jasmine.createSpyObj('GymService', ['expiringMemberships', 'expiredMemberships']);
    gym.expiringMemberships.and.returnValue(of([{ clientId: 1, displayName: 'Ana', membershipId: 10, planName: 'Mensual', expiresAt: '2026-10-31', status: 'ACTIVE' }]));
    gym.expiredMemberships.and.returnValue(of([{ clientId: 2, displayName: 'Luis', membershipId: 11, planName: 'Pase', expiresAt: '2026-10-01', status: 'EXPIRED' }]));
    await TestBed.configureTestingModule({ imports: [GymExpirationsComponent, RouterTestingModule, NoopAnimationsModule], providers: [{ provide: GymService, useValue: gym }] }).compileComponents();
    const fixture: ComponentFixture<GymExpirationsComponent> = TestBed.createComponent(GymExpirationsComponent); component = fixture.componentInstance; fixture.detectChanges();
  });
  it('queries the backend expiring and expired lists without recalculating dates', () => {
    expect(gym.expiringMemberships).toHaveBeenCalledWith(component.date);
    expect(gym.expiredMemberships).toHaveBeenCalled();
    expect(component.expiring[0].displayName).toBe('Ana');
    expect(component.expired[0].status).toBe('EXPIRED');
  });
  it('does not start a second query while the first one is loading', () => {
    component.loading = true;
    component.load();
    expect(gym.expiringMemberships).toHaveBeenCalledTimes(1);
  });
});
