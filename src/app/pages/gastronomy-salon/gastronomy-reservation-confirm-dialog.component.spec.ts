import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { GastronomyReservationConfirmDialogComponent } from './gastronomy-reservation-confirm-dialog.component';

describe('GastronomyReservationConfirmDialogComponent', () => {
  let fixture: ComponentFixture<GastronomyReservationConfirmDialogComponent>;
  let dialogRef: jasmine.SpyObj<MatDialogRef<GastronomyReservationConfirmDialogComponent>>;

  beforeEach(async () => {
    dialogRef = jasmine.createSpyObj<MatDialogRef<GastronomyReservationConfirmDialogComponent>>('MatDialogRef', ['close']);
    await TestBed.configureTestingModule({
      imports: [GastronomyReservationConfirmDialogComponent],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: { title: 'Confirmar reserva', message: '¿Confirmar?', confirmLabel: 'Confirmar acción', icon: 'check_circle', tone: 'primary' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(GastronomyReservationConfirmDialogComponent);
  });

  it('renders Volver and Confirmar acción', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Volver');
    expect(fixture.nativeElement.textContent).toContain('Confirmar acción');
  });

  it('closes once with confirmation and blocks repeated clicks', () => {
    const component = fixture.componentInstance;

    component.confirm();
    component.confirm();

    expect(dialogRef.close).toHaveBeenCalledOnceWith(true);
  });

  it('returns false when the dialog is dismissed', () => {
    fixture.componentInstance.close();

    expect(dialogRef.close).toHaveBeenCalledOnceWith(false);
  });
});
