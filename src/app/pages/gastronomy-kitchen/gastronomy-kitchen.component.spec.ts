import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GastronomyKitchenItem } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomyKitchenComponent } from './gastronomy-kitchen.component';

describe('GastronomyKitchenComponent', () => {
  let fixture: ComponentFixture<GastronomyKitchenComponent>;
  let component: GastronomyKitchenComponent;
  let service: jasmine.SpyObj<GastronomyService>;
  let toastr: jasmine.SpyObj<ToastrService>;
  const item = (itemId: number, preparationStatus: GastronomyKitchenItem['preparationStatus'], consumptionType: GastronomyKitchenItem['consumptionType'] = 'TABLE', orderId = 10): GastronomyKitchenItem => ({ itemId, orderId, tableId: consumptionType === 'TABLE' ? 2 : null, tableName: consumptionType === 'TABLE' ? 'Mesa 2' : null, consumptionType, orderCreatedAt: '2026-01-01T10:00:00Z', kitchenSentAt: '2026-01-01T10:01:00Z', deliveredAt: null, productNameSnapshot: `Producto ${itemId}`, variantSnapshot: 'Grande', quantity: 2, observation: 'Sin cebolla', modifiers: [{ optionGroupId: 1, optionId: 2, groupName: 'Extra', optionName: 'Cheddar', priceAdjustment: 0 }], preparationStatus });

  beforeEach(async () => {
    service = jasmine.createSpyObj<GastronomyService>('GastronomyService', ['kitchenItems', 'changeKitchenPreparation', 'deliverKitchenOrder']);
    toastr = jasmine.createSpyObj<ToastrService>('ToastrService', ['error']);
    service.kitchenItems.and.returnValue(of([item(1, 'NEW', 'TABLE', 10), item(2, 'IN_PREPARATION', 'TABLE', 11), item(3, 'READY', 'TABLE', 12)]));
    await TestBed.configureTestingModule({ imports: [GastronomyKitchenComponent], providers: [{ provide: GastronomyService, useValue: service }, { provide: ToastrService, useValue: toastr }] }).compileComponents();
    fixture = TestBed.createComponent(GastronomyKitchenComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('carga y separa las tres columnas sin alterar el orden', () => { expect(component.itemsFor('NEW').map(value => value.itemId)).toEqual([1]); expect(component.itemsFor('IN_PREPARATION').map(value => value.itemId)).toEqual([2]); expect(component.itemsFor('READY').map(value => value.itemId)).toEqual([3]); expect(component.countFor('READY')).toBe(1); });
  it('agrupa visualmente los items de una misma comanda sin fusionarlos', () => { component.items = [item(1, 'NEW'), { ...item(2, 'NEW'), orderId: 10 }, { ...item(3, 'NEW'), orderId: 11 }]; const grouped = component.ordersFor('NEW'); expect(grouped.map(group => group.orderId)).toEqual([10, 11]); expect(grouped[0].items.map(value => value.itemId)).toEqual([1, 2]); });
  it('muestra contexto operativo y el botón de entrega completa sólo para un pedido READY', () => { const text = fixture.nativeElement.textContent; expect(text).toContain('Mesa 2'); expect(text).toContain('Sin cebolla'); expect(text).toContain('+ Cheddar'); expect(text).toContain('ENTREGAR PEDIDO COMPLETO'); expect(component.consumptionLabel(item(4, 'NEW', 'PICKUP'))).toBe('Retiro'); });
  it('PREPARAR y LISTO usan las transiciones existentes', () => { service.changeKitchenPreparation.and.returnValue(of(item(1, 'IN_PREPARATION'))); component.prepare(item(1, 'NEW')); expect(service.changeKitchenPreparation).toHaveBeenCalledWith(1, { status: 'IN_PREPARATION' }); service.changeKitchenPreparation.and.returnValue(of(item(2, 'READY'))); component.ready(item(2, 'IN_PREPARATION')); expect(service.changeKitchenPreparation).toHaveBeenCalledWith(2, { status: 'READY' }); });
  it('ENTREGAR PEDIDO COMPLETO usa el endpoint por comanda y refresca desde backend', () => { const order = component.ordersFor('READY')[0]; service.deliverKitchenOrder.and.returnValue(of(order.items)); service.kitchenItems.and.returnValue(of([item(1, 'NEW'), item(4, 'READY', 'TABLE')])); component.deliverOrder(order); expect(service.deliverKitchenOrder).toHaveBeenCalledWith(order.orderId); expect(component.itemsFor('READY').map(value => value.itemId)).toEqual([4]); });
  it('bloquea doble click de ENTREGA COMPLETA mientras procesa', () => { const pending = new Subject<GastronomyKitchenItem[]>(); service.deliverKitchenOrder.and.returnValue(pending); const order = component.ordersFor('READY')[0]; component.deliverOrder(order); component.deliverOrder(order); expect(service.deliverKitchenOrder).toHaveBeenCalledTimes(1); expect(component.isDelivering(order.orderId)).toBeTrue(); });
  it('muestra el error específico del backend una sola vez', () => { const order = component.ordersFor('READY')[0]; service.deliverKitchenOrder.and.returnValue(throwError(() => ({ error: { message: 'Todavía hay productos pendientes de preparación' } }))); component.deliverOrder(order); expect(toastr.error).toHaveBeenCalledWith('Todavía hay productos pendientes de preparación'); });
  it('extrae pago pendiente del formato error real del backend', () => { const order = component.ordersFor('READY')[0]; service.deliverKitchenOrder.and.returnValue(throwError(() => ({ status: 400, error: { error: 'Ha ocurrido un error inesperado: Primero registrá el cobro para entregar este pedido' } }))); component.deliverOrder(order); expect(toastr.error).toHaveBeenCalledOnceWith('Primero registrá el cobro para entregar este pedido'); });
  it('mantiene el mensaje específico de pedido ya entregado', () => { const order = component.ordersFor('READY')[0]; service.deliverKitchenOrder.and.returnValue(throwError(() => ({ status: 400, error: { error: 'Ha ocurrido un error inesperado: Este pedido ya fue entregado' } }))); component.deliverOrder(order); expect(toastr.error).toHaveBeenCalledOnceWith('Este pedido ya fue entregado'); });
  it('mantiene un mensaje de conexión para un error sin respuesta', () => { const order = component.ordersFor('READY')[0]; service.deliverKitchenOrder.and.returnValue(throwError(() => ({ status: 0 }))); component.deliverOrder(order); expect(toastr.error).toHaveBeenCalledOnceWith('No se pudo conectar con el servidor.'); });
});
