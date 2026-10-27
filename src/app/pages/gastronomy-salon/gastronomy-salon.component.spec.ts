import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { MatDialog } from '@angular/material/dialog';

import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomySalonComponent } from './gastronomy-salon.component';
import { GastronomyOpenTableDialogComponent } from './gastronomy-open-table-dialog.component';
import { GastronomyReservationDialogComponent } from './gastronomy-reservation-dialog.component';
import { GastronomyReservationConfirmDialogComponent } from './gastronomy-reservation-confirm-dialog.component';

describe('GastronomySalonComponent', () => {
  let fixture: ComponentFixture<GastronomySalonComponent>;
  let api: jasmine.SpyObj<GastronomyService>;
  let toastr: jasmine.SpyObj<ToastrService>;
  let dialog: jasmine.SpyObj<MatDialog>;

  const tables = [
    { id: 1, name: 'Mesa libre', active: true, sortOrder: 0, occupied: false, orderId: null, orderTotal: null },
    { id: 2, name: 'Mesa ocupada', active: true, sortOrder: 1, occupied: true, orderId: 45, orderTotal: 3500, orderCreatedAt: '2026-10-12T14:45:00Z' },
    { id: 3, name: 'Mesa inactiva', active: false, sortOrder: 2, occupied: false, orderId: null, orderTotal: null },
  ];

  const activeOrders = [
    { id: 12, origin: 'WEB', consumptionType: 'PICKUP', status: 'OPEN', customerName: 'Juan', customerPhone: '1111', cloudOrderNumber: '1025', cloudPaymentMethod: 'MERCADO_PAGO', cloudPaymentStatus: 'APPROVED', total: 15000 },
    { id: 13, origin: 'WEB', consumptionType: 'DELIVERY', status: 'READY', customerName: 'Maria', customerPhone: '2222', deliveryAddress: 'Av. Siempre Viva 742', cloudOrderNumber: '1026', cloudPaymentMethod: 'PAY_IN_STORE', cloudPaymentStatus: 'PENDING', total: 22000 },
    { id: 14, origin: 'LOCAL', consumptionType: 'PICKUP', status: 'OPEN', customerName: 'Ana', total: 9000 },
    { id: 15, origin: 'LOCAL', consumptionType: 'DELIVERY', status: 'IN_PREPARATION', customerName: 'Luis', deliveryAddress: 'Calle 5', total: 18000 },
  ];

  beforeEach(async () => {
    api = jasmine.createSpyObj<GastronomyService>('GastronomyService', ['listTables', 'activeCounterOrders', 'pendingBillRequests', 'resolveBillRequest', 'listReservations', 'confirmReservation', 'cancelReservation', 'noShowReservation', 'seatReservation']);
    toastr = jasmine.createSpyObj<ToastrService>('ToastrService', ['error', 'success']);
    dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
    dialog.open.and.returnValue({ afterClosed: () => of(null) } as any);
    api.listTables.and.returnValue(of(tables));
    api.activeCounterOrders.and.returnValue(of([]));
    api.pendingBillRequests.and.returnValue(of([]));
    api.listReservations.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [GastronomySalonComponent, NoopAnimationsModule],
      providers: [
        { provide: GastronomyService, useValue: api },
        { provide: ToastrService, useValue: toastr },
        { provide: MatDialog, useValue: dialog },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(GastronomySalonComponent);
    Object.assign(fixture.componentInstance, { dialog });
  });

  it('loads active tables and calculates their summary', () => {
    fixture.detectChanges();

    expect(api.listTables).toHaveBeenCalled();
    expect(fixture.componentInstance.tables.map(table => table.id)).toEqual([1, 2]);
    expect(fixture.componentInstance.totalTables).toBe(2);
    expect(fixture.componentInstance.freeTables).toBe(1);
    expect(fixture.componentInstance.occupiedTables).toBe(1);
  });

  it('loads the daily reservations and opens the existing reservation dialog', () => {
    api.listReservations.and.returnValue(of([{ id: 31, tableId: 1, tableName: 'Mesa libre', customerName: 'Carla', customerPhone: null, partySize: 4, startsAt: '2026-10-14T18:00:00Z', endsAt: '2026-10-14T20:00:00Z', observation: null, status: 'PENDING', createdAt: '2026-10-10T12:00:00Z', updatedAt: '2026-10-10T12:00:00Z' }] as any));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Carla');
    expect(fixture.nativeElement.textContent).toContain('Pendiente');
    fixture.componentInstance.openReservation();
    expect(dialog.open).toHaveBeenCalledWith(GastronomyReservationDialogComponent, jasmine.objectContaining({ data: jasmine.objectContaining({ tables: tables.filter(table => table.active) }) }));
  });

  it('hides cancelled and absent reservations by default, and shows them chronologically from history', () => {
    api.listReservations.and.returnValue(of([
      { id: 3, customerName: 'Ausente', startsAt: '2026-10-14T21:00:00Z', endsAt: '2026-10-14T22:00:00Z', status: 'NO_SHOW' },
      { id: 1, customerName: 'Confirmada', startsAt: '2026-10-14T19:00:00Z', endsAt: '2026-10-14T20:00:00Z', status: 'CONFIRMED' },
      { id: 2, customerName: 'Cancelada', startsAt: '2026-10-14T18:00:00Z', endsAt: '2026-10-14T19:00:00Z', status: 'CANCELLED' },
      { id: 4, customerName: 'Sentada', startsAt: '2026-10-14T20:00:00Z', endsAt: '2026-10-14T21:00:00Z', status: 'SEATED' },
    ] as any));
    fixture.detectChanges();

    expect(fixture.componentInstance.reservationHistoryCount).toBe(2);
    expect(fixture.componentInstance.visibleReservations.map(reservation => reservation.id)).toEqual([1, 4]);
    expect(fixture.nativeElement.textContent).toContain('Mostrar historial (2)');
    expect(fixture.nativeElement.textContent).not.toContain('Cancelada');

    fixture.componentInstance.toggleReservationHistory();
    fixture.detectChanges();

    expect(fixture.componentInstance.visibleReservations.map(reservation => reservation.id)).toEqual([2, 1, 4, 3]);
    expect(fixture.nativeElement.textContent).toContain('Ocultar historial');
    expect(fixture.nativeElement.textContent).toContain('Cancelada');
    expect(fixture.nativeElement.textContent).toContain('Ausente');
  });

  it('keeps history accessible when there are no active reservations', () => {
    api.listReservations.and.returnValue(of([{ id: 9, customerName: 'Historial', startsAt: '2026-10-14T19:00:00Z', endsAt: '2026-10-14T20:00:00Z', status: 'CANCELLED' }] as any));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No hay reservas pendientes o confirmadas para esta fecha.');
    expect(fixture.nativeElement.textContent).toContain('Mostrar historial (1)');

    fixture.componentInstance.toggleReservationHistory();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Historial');
  });

  it('confirms a pending reservation and refreshes the agenda', () => {
    const reservation = { id: 31, customerName: 'Carla', status: 'PENDING' } as any;
    api.confirmReservation.and.returnValue(of({ ...reservation, status: 'CONFIRMED' }));
    dialog.open.and.returnValue({ afterClosed: () => of(true) } as any);
    fixture.detectChanges();
    const callsBeforeUpdate = api.listReservations.calls.count();

    fixture.componentInstance.confirmReservation(reservation);

    expect(dialog.open).toHaveBeenCalledWith(GastronomyReservationConfirmDialogComponent, jasmine.objectContaining({ data: jasmine.objectContaining({
      title: 'Confirmar reserva',
      message: '¿Estás seguro de que querés confirmar la reserva de Carla?',
      confirmLabel: 'Confirmar acción',
      icon: 'check_circle',
    }) }));
    expect(api.confirmReservation).toHaveBeenCalledWith(31);
    expect(api.listReservations.calls.count()).toBe(callsBeforeUpdate + 1);
  });

  it('does not call the backend when a reservation confirmation is dismissed', () => {
    const reservation = { id: 31, customerName: 'Carla', status: 'PENDING' } as any;
    fixture.detectChanges();

    fixture.componentInstance.cancelReservation(reservation);

    expect(dialog.open).toHaveBeenCalledWith(GastronomyReservationConfirmDialogComponent, jasmine.objectContaining({ data: jasmine.objectContaining({
      title: 'Cancelar reserva',
      message: '¿Estás seguro de que querés cancelar la reserva de Carla?',
      confirmLabel: 'Confirmar acción',
      icon: 'cancel',
    }) }));
    expect(api.cancelReservation).not.toHaveBeenCalled();
  });

  it('removes cancelled and absent reservations from the active agenda after refresh', () => {
    const reservation = { id: 31, status: 'PENDING' } as any;
    api.listReservations.and.returnValues(
      of([reservation]),
      of([{ ...reservation, status: 'CANCELLED' }]),
      of([{ ...reservation, status: 'NO_SHOW' }]),
    );
    api.cancelReservation.and.returnValue(of({ ...reservation, status: 'CANCELLED' }));
    api.noShowReservation.and.returnValue(of({ ...reservation, status: 'NO_SHOW' }));
    dialog.open.and.returnValue({ afterClosed: () => of(true) } as any);
    fixture.detectChanges();

    fixture.componentInstance.cancelReservation(reservation);
    expect(fixture.componentInstance.visibleReservations).toEqual([]);
    expect(fixture.componentInstance.reservationHistoryCount).toBe(1);

    fixture.componentInstance.noShowReservation(reservation);
    expect(fixture.componentInstance.visibleReservations).toEqual([]);
    expect(fixture.componentInstance.reservationHistoryCount).toBe(1);
  });

  it('asks before marking a reservation absent and keeps the history notice', () => {
    const reservation = { id: 31, customerName: 'Carla', status: 'PENDING' } as any;
    fixture.detectChanges();

    fixture.componentInstance.noShowReservation(reservation);

    expect(dialog.open).toHaveBeenCalledWith(GastronomyReservationConfirmDialogComponent, jasmine.objectContaining({ data: jasmine.objectContaining({
      title: 'Marcar ausencia',
      message: '¿Estás seguro de que querés marcar como ausente a Carla?',
      detail: 'La reserva quedará registrada en el historial.',
      confirmLabel: 'Confirmar acción',
      icon: 'person_off',
    }) }));
    expect(api.noShowReservation).not.toHaveBeenCalled();
  });

  it('seats a confirmed reservation and refreshes both agenda and tables', () => {
    const reservation = { id: 31, status: 'CONFIRMED' } as any;
    api.seatReservation.and.returnValue(of({ ...reservation, status: 'SEATED', orderId: 77 }));
    fixture.detectChanges();
    const agendaCalls = api.listReservations.calls.count();
    const tableCalls = api.listTables.calls.count();

    fixture.componentInstance.seatReservation(reservation);

    expect(api.seatReservation).toHaveBeenCalledWith(31);
    expect(api.listReservations.calls.count()).toBe(agendaCalls + 1);
    expect(api.listTables.calls.count()).toBe(tableCalls + 1);
  });

  it('shows pending bill requests and resolves one without creating a sale', () => {
    api.pendingBillRequests.and.returnValue(of([{ id: 8, orderId: 45, tableId: 2, tableName: 'Mesa ocupada', waiterId: 3, waiterName: 'Ana', currentTotal: 3500, status: 'PENDING', requestedAt: '2026-10-12T12:00:00Z', cancelledAt: null, resolvedAt: null }] as any));
    api.resolveBillRequest.and.returnValue(of({} as any));
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('.bill-request-card') as HTMLElement;
    expect(card.textContent).toContain('Mesa ocupada');
    expect(card.textContent).toContain('Ana');
    (card.querySelector('button') as HTMLButtonElement).click();
    expect(api.resolveBillRequest).toHaveBeenCalledWith(8);
  });

  it('identifies WEB pickup and delivery orders with their Cloud number', () => {
    api.activeCounterOrders.and.returnValue(of(activeOrders as any));
    fixture.detectChanges();
    const orders = fixture.nativeElement.querySelectorAll('.counter-order') as NodeListOf<HTMLElement>;

    expect(fixture.nativeElement.textContent).toContain('Pedidos activos');
    expect(orders).toHaveSize(4);
    expect(orders[0].textContent).toContain('WEB');
    expect(orders[0].textContent).toContain('RETIRO');
    expect(orders[0].textContent).toContain('Pedido WEB #1025');
    expect(orders[1].textContent).toContain('DELIVERY');
    expect(orders[1].textContent).toContain('Dirección: Av. Siempre Viva 742');
  });

  it('identifies LOCAL pickup and delivery without Cloud data', () => {
    api.activeCounterOrders.and.returnValue(of(activeOrders as any));
    fixture.detectChanges();
    const orders = fixture.nativeElement.querySelectorAll('.counter-order') as NodeListOf<HTMLElement>;

    expect(orders[2].textContent).toContain('LOCAL');
    expect(orders[2].textContent).toContain('RETIRO');
    expect(orders[3].textContent).toContain('LOCAL');
    expect(orders[3].textContent).toContain('DELIVERY');
    expect(orders[2].textContent).not.toContain('Pedido WEB');
    expect(orders[3].textContent).not.toContain('Pago:');
  });

  it('shows the factual Cloud payment method and status without claiming payment confirmation', () => {
    api.activeCounterOrders.and.returnValue(of(activeOrders as any));
    fixture.detectChanges();
    const orders = fixture.nativeElement.querySelectorAll('.counter-order') as NodeListOf<HTMLElement>;

    expect(orders[0].textContent).toContain('Pago: Mercado Pago · Aprobado');
    expect(orders[0].textContent).not.toContain('PAGADO');
    expect(orders[1].textContent).toContain('Pago: Pago en el local · Pendiente de pago');
  });

  it('keeps optional order data absent without breaking the active orders interface', () => {
    api.activeCounterOrders.and.returnValue(of([{ id: 16, origin: 'WEB', consumptionType: 'DELIVERY', status: 'OPEN', cloudOrderNumber: null, cloudPaymentMethod: null, cloudPaymentStatus: null, total: 1000 }] as any));
    fixture.detectChanges();
    const order = fixture.nativeElement.querySelector('.counter-order') as HTMLElement;

    expect(order.textContent).toContain('Comanda #16');
    expect(order.textContent).not.toContain('Cliente:');
    expect(order.textContent).not.toContain('Teléfono:');
    expect(order.textContent).not.toContain('Pedido WEB');
    expect(order.textContent).not.toContain('Pago:');
  });

  it('opens the selected active order once and renders no duplicate cards', () => {
    api.activeCounterOrders.and.returnValue(of(activeOrders as any));
    fixture.detectChanges();
    const orders = fixture.nativeElement.querySelectorAll('.counter-order') as NodeListOf<HTMLElement>;

    orders[1].click();
    expect(orders).toHaveSize(activeOrders.length);
    expect(dialog.open).toHaveBeenCalledWith(jasmine.any(Function), jasmine.objectContaining({ data: { orderId: 13 } }));
  });

  it('renders FREE without an associated order and OCCUPIED with its total', () => {
    fixture.detectChanges();

    const freeCard = fixture.nativeElement.querySelector('.table-card') as HTMLElement;
    const occupiedCard = fixture.nativeElement.querySelector('.table-card--occupied') as HTMLElement;
    expect(freeCard.textContent).toContain('LIBRE');
    expect(freeCard.textContent).not.toContain('Comanda');
    expect(occupiedCard.textContent).toContain('OCUPADA');
    expect(occupiedCard.textContent).toContain('Comanda #45');
    expect(occupiedCard.textContent).toContain('3,500.00');
  });

  it('shows the empty state and reports a table load failure', () => {
    api.listTables.and.returnValue(of([tables[2]]));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hay mesas activas configuradas.');

    api.listTables.and.returnValue(throwError(() => new Error('offline')));
    fixture.componentInstance.load();
    expect(fixture.componentInstance.tables).toEqual([]);
    expect(toastr.error).toHaveBeenCalledWith('No se pudieron cargar las mesas del salón.');
  });

  it('opens the existing dialogs for free and occupied tables', () => {
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.table-card--clickable') as HTMLElement).click();
    expect(dialog.open).toHaveBeenCalledWith(GastronomyOpenTableDialogComponent, jasmine.objectContaining({ data: jasmine.objectContaining({ table: tables[0] }) }));

    (fixture.nativeElement.querySelector('.table-card--occupied') as HTMLElement).click();
    expect(dialog.open).toHaveBeenCalledWith(jasmine.any(Function), jasmine.objectContaining({ data: { orderId: 45 } }));
  });

  it('refreshes the salon when an order dialog closes after checkout', () => {
    const closed = new Subject<{ checkoutSuccess: boolean }>();
    dialog.open.and.returnValue({ afterClosed: () => closed.asObservable() } as any);
    fixture.detectChanges();
    const callsBeforeClose = api.listTables.calls.count();

    (fixture.nativeElement.querySelector('.table-card--occupied') as HTMLElement).click();
    closed.next({ checkoutSuccess: true });

    expect(api.listTables.calls.count()).toBe(callsBeforeClose + 1);
  });

  it('shows the elapsed occupation time only for an occupied table with a valid opening date', () => {
    const component = fixture.componentInstance;
    (component as any).occupationNow = Date.parse('2026-10-12T16:00:00Z');

    expect(component.occupationLabel(tables[1])).toBe('Ocupada hace 1 h 15 min');
    expect(component.occupationLabel(tables[0])).toBeNull();
  });

  it('hides the occupation time for null, invalid, and future opening dates', () => {
    const component = fixture.componentInstance;
    (component as any).occupationNow = Date.parse('2026-10-12T16:00:00Z');

    expect(component.occupationLabel({ ...tables[1], orderCreatedAt: null })).toBeNull();
    expect(component.occupationLabel({ ...tables[1], orderCreatedAt: 'not-a-date' })).toBeNull();
    expect(component.occupationLabel({ ...tables[1], orderCreatedAt: '2026-10-12T16:01:00Z' })).toBeNull();
  });

  it('updates every minute with one shared occupation clock', fakeAsync(() => {
    const component = fixture.componentInstance;
    const start = Date.parse('2026-10-12T16:00:00Z');
    spyOn(Date, 'now').and.returnValue(start);
    fixture.detectChanges();
    expect(component.occupationLabel({ ...tables[1], orderCreatedAt: '2026-10-12T15:52:00Z' })).toBe('Ocupada hace 8 min');

    (Date.now as jasmine.Spy).and.returnValue(start + 60_000);
    tick(60_000);
    expect(component.occupationLabel({ ...tables[1], orderCreatedAt: '2026-10-12T15:52:00Z' })).toBe('Ocupada hace 9 min');
    component.ngOnDestroy();
  }));

  it('hides the counter immediately when the refreshed table becomes free', () => {
    api.listTables.and.returnValues(of([tables[1]]), of([{ ...tables[1], occupied: false, orderId: null, orderTotal: null, orderCreatedAt: null }]));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.table-card__occupation')).not.toBeNull();

    fixture.componentInstance.load(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.table-card__occupation')).toBeNull();
  });

  it('cleans the shared occupation clock on destroy', () => {
    fixture.detectChanges();
    const clock = (fixture.componentInstance as any).occupationClock;
    spyOn(clock, 'unsubscribe').and.callThrough();

    fixture.componentInstance.ngOnDestroy();

    expect(clock.unsubscribe).toHaveBeenCalled();
  });
});
