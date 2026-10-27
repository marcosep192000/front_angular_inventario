import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GastronomyKitchenItem } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomyKitchenComponent } from './gastronomy-kitchen.component';

describe('GastronomyKitchenComponent', () => {
  let fixture: ComponentFixture<GastronomyKitchenComponent>;
  let component: GastronomyKitchenComponent;
  let service: jasmine.SpyObj<GastronomyService>;
  const item = (itemId: number, preparationStatus: GastronomyKitchenItem['preparationStatus'], orderId = 10): GastronomyKitchenItem => ({
    itemId, orderId, tableId: 4, tableName: 'Mesa 4', consumptionType: 'TABLE', orderCreatedAt: '2026-01-01T10:00:00Z', kitchenSentAt: '2026-01-01T10:01:00Z', deliveredAt: null,
    productNameSnapshot: `Producto ${itemId}`, variantSnapshot: null, quantity: 1, observation: null, modifiers: [], preparationStatus,
  });

  beforeEach(async () => {
    service = jasmine.createSpyObj<GastronomyService>('GastronomyService', ['kitchenItems', 'changeKitchenPreparation']);
    service.kitchenItems.and.returnValue(of([item(1, 'NEW', 32), item(2, 'IN_PREPARATION', 32), item(3, 'READY', 32)]));
    await TestBed.configureTestingModule({ imports: [GastronomyKitchenComponent], providers: [{ provide: GastronomyService, useValue: service }, { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['error']) }] }).compileComponents();
    fixture = TestBed.createComponent(GastronomyKitchenComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('places items from one order in their individual preparation columns', () => {
    expect(component.itemsFor('NEW').map(value => value.itemId)).toEqual([1]);
    expect(component.itemsFor('IN_PREPARATION').map(value => value.itemId)).toEqual([2]);
    expect(component.itemsFor('READY').map(value => value.itemId)).toEqual([3]);
  });

  it('shows the table, order and ready state without a full-order delivery action', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('COMANDA #32');
    expect(text).toContain('Mesa 4');
    expect(text).toContain('LISTO PARA ENTREGAR');
    expect(text).not.toContain('ENTREGAR PEDIDO COMPLETO');
  });

  it('uses the existing forward preparation transitions per item', () => {
    service.changeKitchenPreparation.and.returnValue(of(item(1, 'IN_PREPARATION')));
    component.prepare(item(1, 'NEW'));
    expect(service.changeKitchenPreparation).toHaveBeenCalledWith(1, { status: 'IN_PREPARATION' });
    service.changeKitchenPreparation.and.returnValue(of(item(2, 'READY')));
    component.ready(item(2, 'IN_PREPARATION'));
    expect(service.changeKitchenPreparation).toHaveBeenCalledWith(2, { status: 'READY' });
  });

  it('formats waiting time from the real order creation date and ignores invalid or future dates', () => {
    (component as any).waitNow = Date.parse('2026-10-12T16:00:00Z');
    expect(component.waitElapsed({ ...item(1, 'NEW'), orderCreatedAt: '2026-10-12T14:48:00Z' })).toBe('Hace 1 h 12 min');
    expect(component.waitElapsed({ ...item(1, 'NEW'), orderCreatedAt: 'invalid' })).toBe('');
    expect(component.waitElapsed({ ...item(1, 'NEW'), orderCreatedAt: '2026-10-12T16:01:00Z' })).toBe('');
  });

  it('orders items by the real order creation date while preserving individual product states', () => {
    component.items = [
      { ...item(3, 'NEW', 30), orderCreatedAt: '2026-10-12T12:00:00Z' },
      { ...item(1, 'NEW', 10), orderCreatedAt: '2026-10-12T10:00:00Z' },
      { ...item(2, 'IN_PREPARATION', 10), orderCreatedAt: '2026-10-12T10:00:00Z' },
    ];
    expect(component.itemsFor('NEW').map(value => value.orderId)).toEqual([10, 30]);
    expect(component.itemsFor('IN_PREPARATION').map(value => value.itemId)).toEqual([2]);
  });

  it('does not alert on the initial load, then visually alerts only newly seen order IDs', () => {
    expect(component.newOrderIds).toEqual([]);
    service.kitchenItems.and.returnValue(of([...component.items, item(9, 'NEW', 99)]));
    component.soundEnabled = false;
    component.load(false);
    expect(component.newOrderIds).toEqual([99]);

    component.load(false);
    expect(component.newOrderIds).toEqual([99]);
  });

  it('groups several items from a new order into one alert', () => {
    service.kitchenItems.and.returnValue(of([item(7, 'NEW', 77), item(8, 'NEW', 77)]));
    component.load(false);

    expect(component.newOrderIds).toEqual([77]);
    expect(component.arrivalAlerts).toEqual([jasmine.objectContaining({ orderId: 77, newOrder: true, products: ['Producto 7', 'Producto 8'] })]);
  });

  it('alerts products added to an existing order by their stable item IDs', () => {
    service.kitchenItems.and.returnValue(of([...component.items, item(9, 'NEW', 32)]));
    component.load(false);

    expect(component.newOrderIds).toEqual([]);
    expect(component.arrivalAlerts).toEqual([jasmine.objectContaining({ orderId: 32, newOrder: false, place: 'Mesa 4', products: ['Producto 9'] })]);
  });

  it('groups simultaneous added products into one beep and one visual alert', () => {
    spyOn<any>(component, 'playNewOrderSound').and.returnValue(Promise.resolve());
    service.kitchenItems.and.returnValue(of([...component.items, item(9, 'NEW', 32), item(10, 'NEW', 32)]));
    component.load(false);

    expect((component as any).playNewOrderSound).toHaveBeenCalledTimes(1);
    expect(component.arrivalAlerts).toEqual([jasmine.objectContaining({ orderId: 32, newOrder: false, products: ['Producto 9', 'Producto 10'] })]);
  });

  it('does not alert when a known order only changes product status', () => {
    service.kitchenItems.and.returnValue(of([item(1, 'READY', 32), item(2, 'READY', 32), item(3, 'READY', 32)]));
    component.load(false);
    expect(component.newOrderIds).toEqual([]);
    expect(component.arrivalAlerts).toEqual([]);
  });

  it('does not alert when a known item changes quantity or is received again', () => {
    service.kitchenItems.and.returnValue(of([ { ...item(1, 'NEW', 32), quantity: 5 }, item(2, 'IN_PREPARATION', 32), item(3, 'READY', 32) ]));
    component.load(false);
    component.load(false);

    expect(component.arrivalAlerts).toEqual([]);
  });

  it('keeps the visual alert if browser audio is blocked', () => {
    spyOn<any>(window, 'AudioContext').and.throwError('blocked');
    component.soundEnabled = true;
    service.kitchenItems.and.returnValue(of([item(7, 'NEW', 77)]));
    component.load(false);
    expect(component.newOrderIds).toEqual([77]);
  });

  it('arms sound only after the operator explicitly enables it and exposes a sound test', () => {
    spyOn<any>(component, 'armAudio').and.returnValue(Promise.resolve(true));
    spyOn<any>(component, 'playNewOrderSound').and.returnValue(Promise.resolve());
    expect(component.soundEnabled).toBeFalse();
    component.toggleSound();
    expect(component.soundEnabled).toBeTrue();
    expect((component as any).armAudio).toHaveBeenCalled();
    component.testSound();
    expect((component as any).playNewOrderSound).toHaveBeenCalled();
    component.toggleSound();
    expect(component.soundEnabled).toBeFalse();
  });

  it('resumes a suspended AudioContext and reuses it while it is running', async () => {
    const context: any = { state: 'suspended', resume: jasmine.createSpy('resume').and.callFake(() => { context.state = 'running'; return Promise.resolve(); }), close: jasmine.createSpy('close').and.returnValue(Promise.resolve()) };
    spyOn<any>(window, 'AudioContext').and.returnValue(context);

    expect(await (component as any).armAudio()).toBeTrue();
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(component.audioReady).toBeTrue();
    expect(await (component as any).armAudio()).toBeTrue();
    expect(context.resume).toHaveBeenCalledTimes(1);
  });

  it('updates waiting time with one shared clock and cleans it on destroy', fakeAsync(() => {
    const start = Date.parse('2026-10-12T16:00:00Z');
    spyOn(Date, 'now').and.returnValue(start);
    fixture.destroy();
    fixture = TestBed.createComponent(GastronomyKitchenComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.waitElapsed({ ...item(1, 'NEW'), orderCreatedAt: '2026-10-12T15:52:00Z' })).toBe('Hace 8 min');
    (Date.now as jasmine.Spy).and.returnValue(start + 60_000);
    tick(60_000);
    expect(component.waitElapsed({ ...item(1, 'NEW'), orderCreatedAt: '2026-10-12T15:52:00Z' })).toBe('Hace 9 min');
    const clock = (component as any).waitClock;
    spyOn(clock, 'unsubscribe').and.callThrough();
    component.ngOnDestroy();
    expect(clock.unsubscribe).toHaveBeenCalled();
  }));
});
