import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';
import { GymPlansComponent } from './gym-plans.component';
import { GymService } from '../../services/gym.service';

describe('GymPlansComponent', () => {
  let component: GymPlansComponent;
  let fixture: ComponentFixture<GymPlansComponent>;
  let gym: jasmine.SpyObj<GymService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  beforeEach(async () => {
    gym = jasmine.createSpyObj('GymService', ['membershipPlans', 'activities', 'createMembershipPlan', 'updateMembershipPlan', 'setMembershipPlanActive']);
    gym.membershipPlans.and.returnValue(of([{ id: 7, name: 'Mensual', durationDays: 30, price: 12000, active: true, kind: 'TIME_PERIOD', classCredits: null, activities: [] }]));
    gym.activities.and.returnValue(of([]));
    gym.setMembershipPlanActive.and.returnValue(of({ id: 7, name: 'Mensual', durationDays: 30, price: 12000, active: false, kind: 'TIME_PERIOD', classCredits: null, activities: [] }));
    dialog = jasmine.createSpyObj('MatDialog', ['open']);
    await TestBed.configureTestingModule({ imports: [GymPlansComponent, NoopAnimationsModule], providers: [
      { provide: GymService, useValue: gym }, { provide: MatDialog, useValue: dialog }, { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) },
    ] }).overrideProvider(MatDialog, { useValue: dialog }).compileComponents();
    fixture = TestBed.createComponent(GymPlansComponent); component = fixture.componentInstance; fixture.detectChanges();
  });
  it('loads plans and toggles active state using the real active contract', () => {
    expect(component.plans.length).toBe(1);
    component.toggleActive(component.plans[0]);
    expect(gym.setMembershipPlanActive).toHaveBeenCalledWith(7, { active: false });
  });
  it('does not submit another active change while one is in progress', () => {
    component.activeChangeId = 7;
    component.toggleActive(component.plans[0]);
    expect(gym.setMembershipPlanActive).not.toHaveBeenCalled();
  });
  it('opens the same validated form for plan creation and editing', () => {
    dialog.open.and.returnValue({ afterClosed: () => of(undefined) } as any);
    component.create();
    component.edit(component.plans[0]);
    expect(dialog.open).toHaveBeenCalledTimes(2);
  });
});
