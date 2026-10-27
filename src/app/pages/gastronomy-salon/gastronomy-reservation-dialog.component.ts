import { CommonModule } from '@angular/common';
import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ToastrService } from 'ngx-toastr';
import { Subscription, debounceTime } from 'rxjs';

import { GastronomyReservation, GastronomyReservationRequest, GastronomyTable } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';

export interface GastronomyReservationDialogData {
  tables: GastronomyTable[];
  date: string;
  reservation?: GastronomyReservation;
}

@Component({
  selector: 'app-gastronomy-reservation-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './gastronomy-reservation-dialog.component.html',
  styleUrl: './gastronomy-reservation-dialog.component.css',
})
export class GastronomyReservationDialogComponent implements OnInit, OnDestroy {
  readonly reservation = this.data.reservation;
  saving = false;
  checkingAvailability = false;
  available: boolean | null = null;
  availabilityError: string | null = null;
  serverError: string | null = null;
  private formSubscription?: Subscription;

  readonly form = this.formBuilder.nonNullable.group({
    tableId: [0, [Validators.min(1)]],
    customerName: ['', [Validators.required, Validators.maxLength(160)]],
    customerPhone: ['', [Validators.maxLength(80)]],
    date: ['', Validators.required],
    startsAt: ['', Validators.required],
    endsAt: ['', Validators.required],
    partySize: [1, [Validators.required, Validators.min(1)]],
    observation: ['', Validators.maxLength(1000)],
  });

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly gastronomyService: GastronomyService,
    private readonly toastr: ToastrService,
    private readonly dialogRef: MatDialogRef<GastronomyReservationDialogComponent>,
    @Inject(MAT_DIALOG_DATA) readonly data: GastronomyReservationDialogData,
  ) {
    const startsAt = this.reservation ? new Date(this.reservation.startsAt) : null;
    const endsAt = this.reservation ? new Date(this.reservation.endsAt) : null;
    this.form.patchValue({
      tableId: this.reservation?.tableId ?? data.tables[0]?.id ?? 0,
      customerName: this.reservation?.customerName ?? '',
      customerPhone: this.reservation?.customerPhone ?? '',
      date: startsAt ? this.datePart(startsAt) : data.date,
      startsAt: startsAt ? this.timePart(startsAt) : '',
      endsAt: endsAt ? this.timePart(endsAt) : '',
      partySize: this.reservation?.partySize ?? 1,
      observation: this.reservation?.observation ?? '',
    });
  }

  ngOnInit(): void {
    this.formSubscription = this.form.valueChanges.pipe(debounceTime(350)).subscribe(() => this.checkAvailability());
    if (this.reservation) this.checkAvailability();
  }

  ngOnDestroy(): void {
    this.formSubscription?.unsubscribe();
  }

  cancel(): void {
    if (!this.saving) this.dialogRef.close();
  }

  checkAvailability(): void {
    const request = this.reservationRequest();
    this.available = null;
    this.availabilityError = null;
    if (!request) return;

    this.checkingAvailability = true;
    this.gastronomyService.reservationAvailability(
      request.tableId,
      request.startsAt,
      request.endsAt,
      this.reservation?.id,
    ).subscribe({
      next: result => {
        this.checkingAvailability = false;
        this.available = result.available;
        if (!result.available) this.availabilityError = 'La mesa ya tiene una reserva activa en ese horario.';
      },
      error: error => {
        this.checkingAvailability = false;
        this.available = null;
        this.availabilityError = error?.error?.message ?? 'No se pudo consultar la disponibilidad.';
      },
    });
  }

  save(): void {
    const request = this.reservationRequest();
    if (!request) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.serverError = null;
    const operation = this.reservation
      ? this.gastronomyService.updateReservation(this.reservation.id, request)
      : this.gastronomyService.createReservation(request);

    operation.subscribe({
      next: reservation => {
        this.toastr.success(this.reservation ? 'Reserva actualizada.' : 'Reserva creada.');
        this.dialogRef.close(reservation);
      },
      error: error => {
        this.saving = false;
        const message = error?.error?.message ?? 'No se pudo guardar la reserva.';
        this.serverError = message;
        this.toastr.error(message);
      },
    });
  }

  private reservationRequest(): GastronomyReservationRequest | null {
    const value = this.form.getRawValue();
    if (!this.form.valid || !value.date || !value.startsAt || !value.endsAt) return null;

    const startsAt = this.toIso(value.date, value.startsAt);
    const endsAt = this.toIso(value.date, value.endsAt);
    if (!startsAt || !endsAt || startsAt >= endsAt) {
      this.availabilityError = 'La hora de inicio debe ser anterior a la hora de finalización.';
      return null;
    }

    return {
      tableId: value.tableId,
      customerName: value.customerName.trim(),
      customerPhone: value.customerPhone.trim() || null,
      partySize: value.partySize,
      startsAt,
      endsAt,
      observation: value.observation.trim() || null,
    };
  }

  private toIso(date: string, time: string): string | null {
    const value = new Date(`${date}T${time}:00`);
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }

  private datePart(value: Date): string {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  }

  private timePart(value: Date): string {
    return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
  }
}
