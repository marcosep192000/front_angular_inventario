import { Subject, of, throwError } from 'rxjs';

import { GastronomyOrderResponse } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';
import { ProductService } from '../../services/product.service';
import { ClientService } from '../../services/client.service';
import { CtaCteService } from '../../services/cta-cte.service';
import { GastronomyOrderDialogComponent } from './gastronomy-order-dialog.component';
import { TotalSaleComponent } from '../crud-sale/total-sale/total-sale.component';
import { ImptimirTicketComponent } from '../crud-sale/imprimir-ticket/imptimir-ticket/imptimir-ticket.component';
import { Router } from '@angular/router';

describe('GastronomyOrderDialogComponent', () => {
  let api: jasmine.SpyObj<GastronomyService>;
  let products: jasmine.SpyObj<ProductService>;
  let clients: jasmine.SpyObj<ClientService>;
  let accounts: jasmine.SpyObj<CtaCteService>;
  let toastr: jasmine.SpyObj<any>;
  let dialogRef: jasmine.SpyObj<any>;
  let dialog: jasmine.SpyObj<any>;
  let router: jasmine.SpyObj<Router>;
  let component: GastronomyOrderDialogComponent;
  const order: GastronomyOrderResponse = {
    id: 45, clientId: null, operatorId: 1, createdAt: '2026-10-06T00:00:00Z', consumptionType: 'TABLE', status: 'OPEN', observation: null, cancellationReason: null, tableId: 2, tableName: 'Mesa 2', total: 2500,
    items: [{ id: 8, productId: 4, productName: 'Hamburguesa', variantSnapshot: null, presentationId: null, presentationName: null, quantity: 1, unitPrice: 2500, subtotal: 2500, observation: 'Sin cebolla', kitchenSentAt: null, preparationStatus: 'NEW', cancelled: false, cancellationReason: null, modifiers: [] }],
  };

  beforeEach(() => {
    spyOn(window, 'confirm').and.returnValue(false);
    api = jasmine.createSpyObj<GastronomyService>('GastronomyService', ['getOrder', 'checkoutOrder', 'addOrderItem', 'updateOrderItem', 'cancelOrderItem', 'cancelEmptyOrder', 'sendToKitchen', 'groups', 'couriers', 'confirmDeliveryOperationally', 'assignDeliveryCourier', 'changeLocalDeliveryStatus']);
    api.groups.and.returnValue(of([]));
    api.couriers.and.returnValue(of([]));
    products = jasmine.createSpyObj<ProductService>('ProductService', ['searchForSale']);
    clients = jasmine.createSpyObj<ClientService>('ClientService', ['obtenerClientePorId']);
    accounts = jasmine.createSpyObj<CtaCteService>('CtaCteService', ['obtenerHistorialCuenta']);
    toastr = jasmine.createSpyObj('ToastrService', ['success', 'error']);
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    dialog = jasmine.createSpyObj('MatDialog', ['open']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    dialog.open.and.returnValue({ afterClosed: () => of(null) });
    component = new GastronomyOrderDialogComponent(api, products, clients, accounts, toastr, dialogRef, dialog, router, { orderId: 45 });
  });

  it('carga y conserva los ítems y total reales de la comanda', () => {
    api.getOrder.and.returnValue(of(order));

    component.ngOnInit();

    expect(api.getOrder).toHaveBeenCalledWith(45);
    expect(component.order?.items[0].productName).toBe('Hamburguesa');
    expect(component.order?.total).toBe(2500);
  });

  it('identifica retiro y delivery sin mezclar el envío en el total de productos', () => {
    component.order = { ...order, consumptionType: 'PICKUP', tableId: null, tableName: null, customerName: 'Ana', customerPhone: '11 5555' };
    expect(component.consumptionLabel).toBe('RETIRO');

    component.order = { ...order, consumptionType: 'DELIVERY', tableId: null, tableName: null, deliveryAddress: 'Calle 1', deliveryFee: 500 };
    expect(component.consumptionLabel).toBe('DELIVERY');
    expect(component.order.total).toBe(2500);
    expect(component.order.deliveryFee).toBe(500);
  });

  it('habilita el despacho local únicamente con cocina lista, confirmación y cadete', () => {
    component.order = { ...order, consumptionType: 'DELIVERY', origin: 'LOCAL', deliveryStatus: 'PENDING', tableId: null, tableName: null, courierId: 9, courierName: 'Mica', operationallyConfirmedAt: '2026-10-13T12:00:00Z', items: [{ ...order.items[0], preparationStatus: 'READY' }] };
    expect(component.isLocalDelivery).toBeTrue();
    expect(component.canMarkOutForDelivery).toBeTrue();
    component.order = { ...component.order, courierId: null };
    expect(component.canMarkOutForDelivery).toBeFalse();
  });

  it('confirma y asigna cadete sólo para delivery local y refresca el detalle', () => {
    const local = { ...order, consumptionType: 'DELIVERY' as const, origin: 'LOCAL' as const, deliveryStatus: 'PENDING' as const, tableId: null, tableName: null, items: [{ ...order.items[0], preparationStatus: 'READY' as const }] };
    api.getOrder.and.returnValue(of(local));
    api.confirmDeliveryOperationally.and.returnValue(of(void 0));
    api.assignDeliveryCourier.and.returnValue(of(void 0));
    component.order = local;
    component.confirmDeliveryOperationally();
    expect(api.confirmDeliveryOperationally).toHaveBeenCalledWith(45);
    component.order = { ...local, operationallyConfirmedAt: '2026-10-13T12:00:00Z' };
    component.selectedCourierId = 7;
    component.assignDeliveryCourier();
    expect(api.assignDeliveryCourier).toHaveBeenCalledWith(45, 7);
  });

  it('does not apply local delivery actions to WEB orders', () => {
    component.order = { ...order, consumptionType: 'DELIVERY', origin: 'WEB', deliveryStatus: 'PENDING', items: [{ ...order.items[0], preparationStatus: 'READY' }] };
    component.confirmDeliveryOperationally();
    component.selectedCourierId = 2;
    component.assignDeliveryCourier();
    expect(api.confirmDeliveryOperationally).not.toHaveBeenCalled();
    expect(api.assignDeliveryCourier).not.toHaveBeenCalled();
  });

  it('agrega el producto con el request real y refresca el detalle', () => {
    api.getOrder.and.returnValue(of(order));
    api.addOrderItem.and.returnValue(of(order));
    component.order = order;
    component.selectedProduct = { id: 9, name: 'Papas', price: 0 } as any;
    component.quantity = 2;
    component.itemObservation = 'Compartir';

    component.addItem();

    expect(api.addOrderItem).toHaveBeenCalledWith(45, { productId: 9, variantId: null, presentationId: null, inputUnitId: null, quantity: 2, observation: 'Compartir', optionIds: null });
    expect(api.getOrder).toHaveBeenCalledWith(45);
  });

  it('mantiene el flujo actual si el producto no tiene grupos activos', () => {
    component.selectProduct({ id: 9, name: 'Papas', price: 0 } as any);

    expect(api.groups).toHaveBeenCalledWith(9);
    expect(dialog.open).not.toHaveBeenCalled();
    expect(component.selectedProduct?.id).toBe(9);
  });

  it('abre el selector y envía una única alta con optionIds al confirmar', () => {
    api.groups.and.returnValue(of([{ id: 1, name: 'Punto', selectionType: 'SINGLE', minSelections: 1, maxSelections: 1, required: true, sortOrder: 0, options: [] }]));
    api.addOrderItem.and.returnValue(of(order));
    api.getOrder.and.returnValue(of(order));
    dialog.open.and.returnValue({ afterClosed: () => of({ quantity: 2, observation: 'Sin cebolla', optionIds: [11, 12] }) });
    component.order = order;

    component.selectProduct({ id: 9, name: 'Hamburguesa', price: 0 } as any);

    expect(dialog.open).toHaveBeenCalled();
    expect(api.addOrderItem).toHaveBeenCalledOnceWith(45, { productId: 9, variantId: null, presentationId: null, inputUnitId: null, quantity: 2, observation: 'Sin cebolla', optionIds: [11, 12] });
  });

  it('edita cantidad y observación usando el contrato GA2', () => {
    api.getOrder.and.returnValue(of(order));
    api.updateOrderItem.and.returnValue(of(order));
    component.order = order;
    component.beginEdit(order.items[0]);
    component.editQuantity = 3;
    component.editObservation = 'Sin sal';

    component.saveEdit(order.items[0]);

    expect(api.updateOrderItem).toHaveBeenCalledWith(45, 8, { productId: null, variantId: null, presentationId: null, inputUnitId: null, quantity: 3, observation: 'Sin sal', optionIds: null });
  });

  it('no permite editar comercialmente una comanda WEB desde Salón', () => {
    component.order = { ...order, origin: 'WEB', cloudPaymentMethod: 'PAY_AT_STORE' };
    component.selectedProduct = { id: 9, name: 'Papas' } as any;
    component.addItem();
    component.beginEdit(order.items[0]);
    component.editQuantity = 3;
    component.saveEdit(order.items[0]);
    expect(api.addOrderItem).not.toHaveBeenCalled();
    expect(api.updateOrderItem).not.toHaveBeenCalled();
    expect(component.isWebOrder).toBeTrue();
  });

  it('preselecciona los optionIds de snapshots al editar un ítem no enviado', () => {
    const item = { ...order.items[0], modifiers: [{ optionGroupId: 2, optionId: 17, groupName: 'Extras', optionName: 'Cheddar', priceAdjustment: 100 }] };
    api.groups.and.returnValue(of([{ id: 2, name: 'Extras', selectionType: 'MULTIPLE', minSelections: 0, maxSelections: 2, required: false, sortOrder: 0, options: [] }]));
    component.order = { ...order, items: [item] };

    component.beginEdit(item);

    expect(dialog.open).toHaveBeenCalledWith(jasmine.anything(), jasmine.objectContaining({ data: jasmine.objectContaining({ optionIds: [17] }) }));
  });

  it('cancela con motivo usando el contrato GA2', () => {
    api.getOrder.and.returnValue(of(order));
    api.cancelOrderItem.and.returnValue(of(order));
    component.order = order;
    component.beginCancel(8);
    component.cancellationReason = 'Pedido duplicado';

    component.confirmCancel(8);

    expect(api.cancelOrderItem).toHaveBeenCalledWith(45, 8, { reason: 'Pedido duplicado' });
  });

  it('sólo permite cancelar una comanda OPEN sin productos activos y evita doble envío', () => {
    const empty = { ...order, items: [], total: 0 };
    const closed = new Subject<string | undefined>();
    dialog.open.and.returnValue({ afterClosed: () => closed.asObservable() });
    api.cancelEmptyOrder.and.returnValue(new Subject<GastronomyOrderResponse>().asObservable());
    component.order = empty;
    expect(component.canCancelEmpty).toBeTrue();
    component.cancelEmpty(); component.cancelEmpty(); closed.next('Mesa libre'); closed.next('Mesa libre');
    expect(api.cancelEmptyOrder).toHaveBeenCalledOnceWith(45, { reason: 'Mesa libre' });
    component.order = { ...empty, items: [order.items[0]] };
    expect(component.canCancelEmpty).toBeFalse();
  });

  it('muestra un error backend sin romper el diálogo', () => {
    api.getOrder.and.returnValue(of(order));
    api.addOrderItem.and.returnValue(throwError(() => ({ error: { message: 'Comanda no editable' } })));
    component.order = order;
    component.selectedProduct = { id: 9, name: 'Papas', price: 0 } as any;

    component.addItem();

    expect(toastr.error).toHaveBeenCalledWith('Comanda no editable');
    expect(component.operating).toBeFalse();
    expect(api.getOrder).toHaveBeenCalledWith(45);
  });

  it('evita doble envío mientras una operación está en curso', () => {
    const pending = new Subject<GastronomyOrderResponse>();
    api.addOrderItem.and.returnValue(pending.asObservable());
    component.order = order;
    component.selectedProduct = { id: 9, name: 'Papas', price: 0 } as any;

    component.addItem();
    component.addItem();

    expect(api.addOrderItem).toHaveBeenCalledTimes(1);
  });

  it('cierra el diálogo', () => {
    component.close();

    expect(dialogRef.close).toHaveBeenCalled();
  });

  it('permite cobrar solo comanda OPEN o READY', () => {
    component.order = { ...order, status: 'OPEN' };
    expect(component.canCheckout).toBeTrue();
    component.order = { ...order, status: 'READY' };
    expect(component.canCheckout).toBeTrue();
    component.order = { ...order, status: 'IN_PREPARATION' };
    expect(component.canCheckout).toBeFalse();
    component.order = { ...order, status: 'CANCELLED' };
    expect(component.canCheckout).toBeFalse();
  });

  it('abre TotalSale con el total de productos para retiro y mesa', () => {
    component.order = order;
    component.checkout();

    expect(dialog.open).toHaveBeenCalledWith(TotalSaleComponent, jasmine.objectContaining({
      data: jasmine.objectContaining({ totalPrice: 2500, tipoDocumento: 'FACTURA_C' }),
    }));
  });

  it('abre TotalSale con productos más envío solamente para delivery', () => {
    component.order = {
      ...order,
      consumptionType: 'DELIVERY',
      tableId: null,
      tableName: null,
      total: 6119.08,
      deliveryFee: 500,
    };

    component.checkout();

    expect(dialog.open).toHaveBeenCalledWith(TotalSaleComponent, jasmine.objectContaining({
      data: jasmine.objectContaining({ totalPrice: 6619.08 }),
    }));
  });

  it('no agrega envío inexistente al cobro delivery', () => {
    component.order = { ...order, consumptionType: 'DELIVERY', tableId: null, tableName: null, deliveryFee: null };

    component.checkout();

    expect(dialog.open).toHaveBeenCalledWith(TotalSaleComponent, jasmine.objectContaining({
      data: jasmine.objectContaining({ totalPrice: 2500 }),
    }));
  });

  it('confirma checkout con el contrato backend y cierra con indicador de éxito', () => {
    const paymentClosed = new Subject<any>();
    dialog.open.and.returnValue({ afterClosed: () => paymentClosed.asObservable() });
    api.checkoutOrder.and.returnValue(of({ orderId: 45, ticketId: 7, orderStatus: 'CLOSED', total: 2500 }));
    component.order = order;
    component.checkoutDocument = 'FACTURA_B';

    component.checkout();
    paymentClosed.next({ pagos: [{ medioPago: 'EFECTIVO', monto: 2500, referencia: null }] });

    expect(api.checkoutOrder).toHaveBeenCalledWith(45, {
      tipoDocumento: 'FACTURA_B', clientId: null, condicionVenta: 'CONTADO', medioPago: 'EFECTIVO',
      pagos: [{ medioPago: 'EFECTIVO', monto: 2500, referencia: null }], ctaCte: null,
      puntoCajaId: null, modoFacturacion: 'INTERNA', sendPendingToKitchen: false,
    });
    expect(toastr.success).toHaveBeenCalledWith('Mesa cobrada correctamente');
    expect(dialogRef.close).toHaveBeenCalledWith({ checkoutSuccess: true, orderId: 45 });
    expect(dialog.open).toHaveBeenCalledWith(ImptimirTicketComponent, jasmine.objectContaining({
      data: { tipo: 'VENTA', id: 7 },
    }));
  });

  it('evita doble checkout mientras el primero está en curso', () => {
    const paymentClosed = new Subject<any>();
    dialog.open.and.returnValue({ afterClosed: () => paymentClosed.asObservable() });
    component.order = order;

    component.checkout();
    component.checkout();

    expect(dialog.open).toHaveBeenCalledTimes(1);
  });

  it('mantiene el diálogo abierto y notifica el error de checkout', () => {
    const paymentClosed = new Subject<any>();
    dialog.open.and.returnValue({ afterClosed: () => paymentClosed.asObservable() });
    api.checkoutOrder.and.returnValue(throwError(() => ({ error: { message: 'Caja cerrada' } })));
    component.order = order;

    component.checkout();
    paymentClosed.next({ pagos: [{ medioPago: 'EFECTIVO', monto: 2500, referencia: null }] });

    expect(toastr.error).toHaveBeenCalledWith('Caja cerrada');
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(component.checkoutInProgress).toBeFalse();
  });

  it('envía a cocina, confirma, cierra el diálogo y navega a Cocina', () => {
    api.getOrder.and.returnValues(of(order), of({ ...order, status: 'IN_PREPARATION', items: [{ ...order.items[0], kitchenSentAt: '2026-10-07T12:00:00Z' }] }));
    api.sendToKitchen.and.returnValue(of(order));
    component.order = order;

    expect(component.canSendToKitchen).toBeTrue();
    component.sendToKitchen();

    expect(api.sendToKitchen).toHaveBeenCalledOnceWith(45);
    expect(toastr.success).toHaveBeenCalledWith('Pedido enviado a cocina');
    expect(dialogRef.close).toHaveBeenCalledWith({ kitchenSent: true, orderId: 45 });
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard/gastronomy/kitchen']);
  });

  it('bloquea doble submit mientras el envío a cocina está en curso', () => {
    const pending = new Subject<GastronomyOrderResponse>();
    api.sendToKitchen.and.returnValue(pending.asObservable());
    component.order = order;
    component.sendToKitchen();
    component.sendToKitchen();
    expect(api.sendToKitchen).toHaveBeenCalledTimes(1);
    expect(component.sendingToKitchen).toBeTrue();
  });

  it('usa kitchenSentAt, no NEW, para permitir un nuevo envío y bloquea edición/cancelación enviados', () => {
    const sent = { ...order.items[0], kitchenSentAt: '2026-10-07T12:00:00Z' };
    component.order = { ...order, status: 'IN_PREPARATION', items: [sent] };
    expect(component.canSendToKitchen).toBeFalse();
    component.beginEdit(sent); component.beginCancel(sent.id);
    expect(component.editingItemId).toBeNull(); expect(component.cancellingItemId).toBeNull();
    component.order = { ...component.order, items: [...component.order.items, { ...order.items[0], id: 9, productName: 'Papas', kitchenSentAt: null }] };
    expect(component.canSendToKitchen).toBeTrue();
  });

  it('un error no inventa kitchenSentAt localmente', () => {
    api.getOrder.and.returnValue(of(order));
    api.sendToKitchen.and.returnValue(throwError(() => ({ error: { message: 'Mesa cerrada' } })));
    component.order = order;
    component.sendToKitchen();
    expect(component.order.items[0].kitchenSentAt).toBeNull();
    expect(toastr.error).toHaveBeenCalledWith('Mesa cerrada');
  });
});
