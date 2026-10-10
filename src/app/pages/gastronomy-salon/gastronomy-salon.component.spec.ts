import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { MatDialog } from '@angular/material/dialog';

import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomySalonComponent } from './gastronomy-salon.component';
import { GastronomyOpenTableDialogComponent } from './gastronomy-open-table-dialog.component';

describe('GastronomySalonComponent', () => {
  let fixture: ComponentFixture<GastronomySalonComponent>;
  let api: jasmine.SpyObj<GastronomyService>;
  let toastr: jasmine.SpyObj<ToastrService>;
  let dialog: jasmine.SpyObj<MatDialog>;

  const tables = [
    { id: 1, name: 'Mesa libre', active: true, sortOrder: 0, occupied: false, orderId: null, orderTotal: null },
    { id: 2, name: 'Mesa ocupada', active: true, sortOrder: 1, occupied: true, orderId: 45, orderTotal: 3500 },
    { id: 3, name: 'Mesa inactiva', active: false, sortOrder: 2, occupied: false, orderId: null, orderTotal: null },
  ];

  const activeOrders = [
    { id: 12, origin: 'WEB', consumptionType: 'PICKUP', status: 'OPEN', customerName: 'Juan', customerPhone: '1111', cloudOrderNumber: '1025', cloudPaymentMethod: 'MERCADO_PAGO', cloudPaymentStatus: 'APPROVED', total: 15000 },
    { id: 13, origin: 'WEB', consumptionType: 'DELIVERY', status: 'READY', customerName: 'Maria', customerPhone: '2222', deliveryAddress: 'Av. Siempre Viva 742', cloudOrderNumber: '1026', cloudPaymentMethod: 'PAY_IN_STORE', cloudPaymentStatus: 'PENDING', total: 22000 },
    { id: 14, origin: 'LOCAL', consumptionType: 'PICKUP', status: 'OPEN', customerName: 'Ana', total: 9000 },
    { id: 15, origin: 'LOCAL', consumptionType: 'DELIVERY', status: 'IN_PREPARATION', customerName: 'Luis', deliveryAddress: 'Calle 5', total: 18000 },
  ];

  beforeEach(async () => {
    api = jasmine.createSpyObj<GastronomyService>('GastronomyService', ['listTables', 'activeCounterOrders']);
    toastr = jasmine.createSpyObj<ToastrService>('ToastrService', ['error']);
    dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
    dialog.open.and.returnValue({ afterClosed: () => of(null) } as any);
    api.listTables.and.returnValue(of(tables));
    api.activeCounterOrders.and.returnValue(of([]));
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
});
