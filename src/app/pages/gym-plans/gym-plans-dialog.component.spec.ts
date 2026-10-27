import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { GymPlanDialogComponent } from './gym-plans-dialog.component';

describe('GymPlanDialogComponent', () => {
  it('requires real request fields before returning a plan', async () => {
    const ref = jasmine.createSpyObj('MatDialogRef', ['close']);
    await TestBed.configureTestingModule({ imports: [GymPlanDialogComponent, NoopAnimationsModule], providers: [
      { provide: MAT_DIALOG_DATA, useValue: { activities: [{ id: 3, code: 'MUSC', name: 'Musculación', active: true }] } }, { provide: MatDialogRef, useValue: ref },
    ] }).compileComponents();
    const component = TestBed.createComponent(GymPlanDialogComponent).componentInstance;
    expect(component.valid).toBeFalse();
    component.request = { name: ' Trimestral ', durationDays: 90, price: 30000, kind: 'TIME_PERIOD', classCredits: null, activityIds: [3] };
    component.save();
    expect(ref.close).toHaveBeenCalledWith({ name: 'Trimestral', durationDays: 90, price: 30000, kind: 'TIME_PERIOD', classCredits: null, activityIds: [3] });
  });
});
