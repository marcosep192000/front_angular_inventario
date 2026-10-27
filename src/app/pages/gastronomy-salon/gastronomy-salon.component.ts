import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { Subscription, forkJoin, interval } from 'rxjs';

import { GastronomyBillRequest, GastronomyConsumptionType, GastronomyOrderResponse, GastronomyReservation, GastronomyReservationStatus, GastronomyTable } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomyTableAdminDialogComponent } from './gastronomy-table-admin-dialog.component';
import { GastronomyOpenTableDialogComponent } from './gastronomy-open-table-dialog.component';
import { GastronomyOrderDialogComponent } from './gastronomy-order-dialog.component';
import { GastronomyCounterOrderDialogComponent } from './gastronomy-counter-order-dialog.component';
import { GastronomyCourierAdminDialogComponent } from './gastronomy-courier-admin-dialog.component';
import { GastronomyReservationDialogComponent } from './gastronomy-reservation-dialog.component';
import { GastronomyReservationConfirmDialogComponent, GastronomyReservationConfirmDialogData } from './gastronomy-reservation-confirm-dialog.component';
import { orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from '../../shared/gastronomy-order-labels';

@Component({
  selector: 'app-gastronomy-salon',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatDialogModule, MatIconModule],
  templateUrl: './gastronomy-salon.component.html',
  styleUrl: './gastronomy-salon.component.css',
})
export class GastronomySalonComponent implements OnInit, OnDestroy {
  tables: GastronomyTable[] = [];
  counterOrders: GastronomyOrderResponse[] = [];
  loading = true;
  billRequests: GastronomyBillRequest[] = [];
  reservations: GastronomyReservation[] = [];
  reservationDate = this.localDate();
  reservationsLoading = false;
  showReservationHistory = false;
  private readonly resolving = new Set<number>();
  private readonly updatingReservation = new Set<number>();
  private readonly confirmingReservation = new Set<number>();
  private polling = false;
  private refreshPolling?: Subscription;
  private occupationClock?: Subscription;
  private occupationNow = Date.now();

  get totalTables(): number { return this.tables.length; }
  get freeTables(): number { return this.tables.filter(table => !table.occupied).length; }
  get occupiedTables(): number { return this.tables.filter(table => table.occupied).length; }

  get activeCounterOrders(): GastronomyOrderResponse[] {
    return this.counterOrders;
  }

  get reservationHistoryCount(): number {
    return this.reservations.filter(reservation => this.isReservationHistory(reservation)).length;
  }

  get visibleReservations(): GastronomyReservation[] {
    return this.reservations
      .filter(reservation => this.showReservationHistory || !this.isReservationHistory(reservation))
      .sort((left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt));
  }

  occupationLabel(table: GastronomyTable): string | null {
    if (!table.occupied || !table.orderCreatedAt) return null;
    const openedAt = Date.parse(table.orderCreatedAt);
    if (!Number.isFinite(openedAt) || openedAt > this.occupationNow) return null;
    const minutes = Math.floor((this.occupationNow - openedAt) / 60_000);
    if (minutes < 1) return 'Ocupada hace menos de 1 min';
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return hours === 0
      ? `Ocupada hace ${minutes} min`
      : remainingMinutes === 0
        ? `Ocupada hace ${hours} h`
        : `Ocupada hace ${hours} h ${remainingMinutes} min`;
  }

  constructor(
    private readonly gastronomyService: GastronomyService,
    private readonly toastr: ToastrService,
    private readonly dialog: MatDialog,
  ) {}

  ngOnInit(): void {
    this.occupationNow = Date.now();
    this.load();
    this.loadReservations(false);
    this.refreshPolling = interval(10_000).subscribe(() => {
      this.load(false);
      this.loadReservations(false);
    });
    this.occupationClock = interval(60_000).subscribe(() => this.occupationNow = Date.now());
  }

  loadReservations(showError = true): void {
    if (this.reservationsLoading) return;
    this.reservationsLoading = true;
    this.gastronomyService.listReservations(this.reservationDate).subscribe({
      next: reservations => {
        this.reservations = reservations;
        this.reservationsLoading = false;
      },
      error: error => {
        this.reservations = [];
        this.reservationsLoading = false;
        if (showError) this.toastr.error(error?.error?.message ?? 'No se pudieron cargar las reservas.');
      },
    });
  }

  changeReservationDate(value: string): void {
    this.reservationDate = value;
    this.loadReservations();
  }

  toggleReservationHistory(): void {
    this.showReservationHistory = !this.showReservationHistory;
  }

  openReservation(reservation?: GastronomyReservation): void {
    this.dialog.open(GastronomyReservationDialogComponent, {
      width: '620px',
      maxWidth: '94vw',
      data: { tables: this.tables, date: this.reservationDate, reservation },
    }).afterClosed().subscribe((saved: GastronomyReservation | undefined) => {
      if (saved) this.loadReservations(false);
    });
  }

  isUpdatingReservation(id: number): boolean {
    return this.updatingReservation.has(id) || this.confirmingReservation.has(id);
  }

  canEditReservation(reservation: GastronomyReservation): boolean {
    return reservation.status === 'PENDING' || reservation.status === 'CONFIRMED';
  }

  canConfirmReservation(reservation: GastronomyReservation): boolean {
    return reservation.status === 'PENDING';
  }

  canCancelReservation(reservation: GastronomyReservation): boolean {
    return reservation.status === 'PENDING' || reservation.status === 'CONFIRMED';
  }

  canSeatReservation(reservation: GastronomyReservation): boolean {
    return reservation.status === 'CONFIRMED';
  }

  reservationStatusLabel(status: GastronomyReservationStatus): string {
    return ({ PENDING: 'Pendiente', CONFIRMED: 'Confirmada', SEATED: 'Sentada', CANCELLED: 'Cancelada', NO_SHOW: 'Ausente' })[status];
  }

  confirmReservation(reservation: GastronomyReservation): void {
    this.confirmReservationAction(reservation, 'confirm', 'Reserva confirmada.', {
      title: 'Confirmar reserva',
      message: `¿Estás seguro de que querés confirmar la reserva de ${reservation.customerName}?`,
      confirmLabel: 'Confirmar acción',
      icon: 'check_circle',
      tone: 'primary',
    });
  }

  cancelReservation(reservation: GastronomyReservation): void {
    this.confirmReservationAction(reservation, 'cancel', 'Reserva cancelada.', {
      title: 'Cancelar reserva',
      message: `¿Estás seguro de que querés cancelar la reserva de ${reservation.customerName}?`,
      confirmLabel: 'Confirmar acción',
      icon: 'cancel',
      tone: 'danger',
    });
  }

  noShowReservation(reservation: GastronomyReservation): void {
    this.confirmReservationAction(reservation, 'no-show', 'Reserva marcada como ausencia.', {
      title: 'Marcar ausencia',
      message: `¿Estás seguro de que querés marcar como ausente a ${reservation.customerName}?`,
      detail: 'La reserva quedará registrada en el historial.',
      confirmLabel: 'Confirmar acción',
      icon: 'person_off',
      tone: 'warning',
    });
  }

  seatReservation(reservation: GastronomyReservation): void {
    if (this.updatingReservation.has(reservation.id)) return;
    this.updatingReservation.add(reservation.id);
    this.gastronomyService.seatReservation(reservation.id).subscribe({
      next: () => {
        this.updatingReservation.delete(reservation.id);
        this.toastr.success('Cliente sentado y comanda abierta.');
        this.loadReservations(false);
        this.load(false);
      },
      error: error => {
        this.updatingReservation.delete(reservation.id);
        this.toastr.error(error?.error?.message ?? 'No se pudo sentar al cliente.');
      },
    });
  }
  ngOnDestroy(): void {
    this.refreshPolling?.unsubscribe();
    this.occupationClock?.unsubscribe();
  }

  load(showError = true): void {
    if (this.polling) return;
    this.polling = true;
    this.loading = true;
    forkJoin({ tables: this.gastronomyService.listTables(), counterOrders: this.gastronomyService.activeCounterOrders(), billRequests: this.gastronomyService.pendingBillRequests() }).subscribe({
      next: ({ tables, counterOrders, billRequests }) => {
        this.tables = tables.filter(table => table.active === true);
        this.counterOrders = counterOrders;
        this.billRequests = billRequests;
        this.loading = false;
        this.polling = false;
      },
      error: () => {
        this.tables = [];
        this.counterOrders = [];
        this.billRequests = [];
        this.loading = false;
        this.polling = false;
        if (showError) this.toastr.error('No se pudieron cargar las mesas del salón.');
      },
    });
  }

  openTableAdministration(): void {
    this.dialog.open(GastronomyTableAdminDialogComponent, {
      width: '680px',
      maxWidth: '94vw',
      data: { refreshSalon: () => this.load() },
    });
  }

  openCourierAdministration(): void {
    this.dialog.open(GastronomyCourierAdminDialogComponent, { width: '620px', maxWidth: '95vw', maxHeight: '90vh' });
  }

  openCounterOrder(consumptionType: 'PICKUP' | 'DELIVERY'): void {
    this.dialog.open(GastronomyCounterOrderDialogComponent, {
      width: '500px',
      maxWidth: '94vw',
      data: { consumptionType },
    }).afterClosed().subscribe((order: GastronomyOrderResponse | undefined) => {
      if (order) this.openOrder(order.id);
    });
  }

  selectTable(table: GastronomyTable): void {
    if (table.occupied) {
      if (table.orderId === null) {
        this.toastr.error('No se pudo identificar la comanda de la mesa.');
        return;
      }
      this.openOrder(table.orderId);
      return;
    }

    this.dialog.open(GastronomyOpenTableDialogComponent, {
      width: '400px',
      maxWidth: '94vw',
      data: { table, refreshSalon: () => this.load() },
    });
  }

  openOrder(orderId: number): void {
    this.dialog.open(GastronomyOrderDialogComponent, {
      width: '1100px',
      maxWidth: '96vw',
      height: 'calc(92vh + 20px)',
      maxHeight: 'calc(92vh + 20px)',
      panelClass: 'gastronomy-order-dialog-panel',
      data: { orderId },
    }).afterClosed().subscribe(() => this.load());
  }

  isResolving(requestId: number): boolean { return this.resolving.has(requestId); }
  resolveBillRequest(request: GastronomyBillRequest): void {
    if (this.resolving.has(request.id)) return;
    this.resolving.add(request.id);
    this.gastronomyService.resolveBillRequest(request.id).subscribe({
      next: () => { this.resolving.delete(request.id); this.load(false); },
      error: error => { this.resolving.delete(request.id); this.toastr.error(error?.error?.message ?? 'No se pudo resolver la solicitud.'); },
    });
  }

  orderStatusLabel(value?: string | null): string { return orderStatusLabel(value); }
  paymentMethodLabel(value?: string | null): string { return paymentMethodLabel(value); }
  paymentStatusLabel(value?: string | null): string { return paymentStatusLabel(value); }

  private updateReservation(reservation: GastronomyReservation, action: 'confirm' | 'cancel' | 'no-show', successMessage: string): void {
    if (this.updatingReservation.has(reservation.id)) return;
    this.updatingReservation.add(reservation.id);
    const request = action === 'confirm'
      ? this.gastronomyService.confirmReservation(reservation.id)
      : action === 'cancel'
        ? this.gastronomyService.cancelReservation(reservation.id)
        : this.gastronomyService.noShowReservation(reservation.id);

    request.subscribe({
      next: () => {
        this.updatingReservation.delete(reservation.id);
        this.toastr.success(successMessage);
        this.loadReservations(false);
      },
      error: error => {
        this.updatingReservation.delete(reservation.id);
        this.toastr.error(error?.error?.message ?? 'No se pudo actualizar la reserva.');
      },
    });
  }

  private confirmReservationAction(reservation: GastronomyReservation, action: 'confirm' | 'cancel' | 'no-show', successMessage: string, data: GastronomyReservationConfirmDialogData): void {
    if (this.isUpdatingReservation(reservation.id)) return;
    this.confirmingReservation.add(reservation.id);
    this.dialog.open(GastronomyReservationConfirmDialogComponent, {
      width: '420px',
      maxWidth: '94vw',
      autoFocus: false,
      data,
    }).afterClosed().subscribe(confirmed => {
      this.confirmingReservation.delete(reservation.id);
      if (confirmed === true) this.updateReservation(reservation, action, successMessage);
    });
  }

  private isReservationHistory(reservation: GastronomyReservation): boolean {
    return reservation.status === 'CANCELLED' || reservation.status === 'NO_SHOW';
  }

  private localDate(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}
