import { of, Subject, throwError } from 'rxjs';

import { CloudOrdersComponent } from './cloud-orders.component';
import { CloudOrderDetail } from '../../interfaces/cloud-order';

const codOrder = (overrides: Record<string, unknown> = {}): CloudOrderDetail => ({
  id: 41,
  fulfillmentType: 'DELIVERY',
  paymentMethod: 'PAY_AT_STORE',
  logisticsStatus: 'READY',
  status: 'READY',
  ...overrides,
} as CloudOrderDetail);

describe('CloudOrdersComponent COD dispatch', () => {
  it('recognizes only gastronomic WEB delivery PAY_AT_STORE orders as COD', () => {
    const context: any = { isGastronomy: () => true };

    expect(CloudOrdersComponent.prototype.isCodDelivery.call(context, codOrder())).toBeTrue();
    expect(CloudOrdersComponent.prototype.isCodDelivery.call(context, codOrder({ paymentMethod: 'MERCADO_PAGO' }))).toBeFalse();
    expect(CloudOrdersComponent.prototype.isCodDelivery.call(context, codOrder({ paymentMethod: 'CURRENT_ACCOUNT' }))).toBeFalse();
    expect(CloudOrdersComponent.prototype.isCodDelivery.call(context, codOrder({ fulfillmentType: 'PICKUP' }))).toBeFalse();
    context.isGastronomy = () => false;
    expect(CloudOrdersComponent.prototype.isCodDelivery.call(context, codOrder())).toBeFalse();
  });

  it('shows only active cadetes and selects the unique eligible courier without replacing a valid selection', () => {
    const order = codOrder();
    const context: any = {
      codCouriers: [],
      codCourierId: undefined,
      isCurrentSelection: () => true,
      isActiveCourier: (employee: any) => (CloudOrdersComponent.prototype as any).isActiveCourier.call({}, employee),
      empleados: {
        getAll: () => of([
          { id: 7, nombre: 'Ana', apellido: 'Cadete', activo: true, puesto: 'cAdEtE' },
          { id: 8, nombre: 'Luis', apellido: 'Inactivo', activo: false, puesto: 'CADETE' },
          { id: 9, nombre: 'Marta', apellido: 'Caja', activo: true, puesto: 'Cajera' },
        ]),
      },
      toast: jasmine.createSpyObj('ToastrService', ['error']),
    };

    (CloudOrdersComponent.prototype as any).loadCodCouriers.call(context, order, 1);
    expect(context.codCouriers.map((courier: any) => courier.id)).toEqual([7]);
    expect(context.codCourierId).toBe(7);

    context.codCourierId = 7;
    context.empleados.getAll = () => of([
      { id: 7, nombre: 'Ana', apellido: 'Cadete', activo: true, puesto: 'Cadete' },
      { id: 10, nombre: 'Diego', apellido: 'Cadete', activo: true, puesto: 'CADETE' },
    ]);
    (CloudOrdersComponent.prototype as any).loadCodCouriers.call(context, order, 1);
    expect(context.codCouriers.map((courier: any) => courier.id)).toEqual([7, 10]);
    expect(context.codCourierId).toBe(7);
  });

  it('resolves the persisted Consumidor Final through the standard customer endpoint and preserves a linked client', () => {
    const order = codOrder({ localClientId: undefined });
    const context: any = {
      clientId: undefined,
      codDefaultClientLoading: false,
      codDefaultClientError: false,
      isCurrentSelection: () => true,
      clientService: { getClientByCuit: jasmine.createSpy('getClientByCuit').and.returnValue(of({
        id: 33, name: 'Consumidor Final', cuit: '0', address: '', tel: '', email: '', status: true,
      })) },
      api: { clients: jasmine.createSpy('clients') },
      toast: jasmine.createSpyObj('ToastrService', ['error']),
    };

    (CloudOrdersComponent.prototype as any).resolveCodDefaultClient.call(context, order, 1);
    expect(context.clientService.getClientByCuit).toHaveBeenCalledWith('0');
    expect(context.api.clients).not.toHaveBeenCalled();
    expect(context.clientId).toBe(33);
    expect(context.codDefaultClient).toEqual(jasmine.objectContaining({ id: 33, name: 'Consumidor Final', document: '0' }));

    context.clientId = 44;
    (CloudOrdersComponent.prototype as any).resolveCodDefaultClient.call(context, order, 1);
    expect(context.clientId).toBe(44);
  });

  it('does not apply a late Consumidor Final response to another selected order', () => {
    const context: any = {
      clientId: undefined,
      codDefaultClientLoading: false,
      codDefaultClientError: false,
      isCurrentSelection: () => false,
      clientService: { getClientByCuit: () => of({ id: 33, name: 'Consumidor Final', cuit: '0' }) },
      toast: jasmine.createSpyObj('ToastrService', ['error']),
    };

    (CloudOrdersComponent.prototype as any).resolveCodDefaultClient.call(context, codOrder(), 1);
    expect(context.clientId).toBeUndefined();
    expect(context.codDefaultClient).toBeUndefined();
  });

  it('blocks dispatch when the standard Consumer Final lookup has no persisted document-0 client', () => {
    const context: any = {
      clientId: undefined,
      codDefaultClientLoading: false,
      codDefaultClientError: false,
      isCurrentSelection: () => true,
      clientService: { getClientByCuit: () => of({ id: 33, name: 'Otro cliente', cuit: '20-12345678-9' }) },
      toast: jasmine.createSpyObj('ToastrService', ['error']),
    };

    (CloudOrdersComponent.prototype as any).resolveCodDefaultClient.call(context, codOrder(), 1);

    expect(context.clientId).toBeUndefined();
    expect(context.codDefaultClientError).toBeTrue();
    expect(context.toast.error).toHaveBeenCalledWith('No se encontró el cliente Consumidor Final configurado.');
  });

  it('keeps a manually selected client instead of resolving Consumer Final again', () => {
    const context: any = {
      clientId: 44,
      codDefaultClientLoading: false,
      codDefaultClientError: false,
      clientService: { getClientByCuit: jasmine.createSpy('getClientByCuit') },
    };

    (CloudOrdersComponent.prototype as any).resolveCodDefaultClient.call(context, codOrder(), 1);

    expect(context.clientService.getClientByCuit).not.toHaveBeenCalled();
    expect(context.clientId).toBe(44);
  });

  it('replaces the default with a manually selected persisted client and links that client', () => {
    const context: any = {
      codDefaultClient: { id: 33, name: 'Consumidor Final', document: '0' },
      codDefaultClientError: true,
      clientQuery: '',
      clients: [{ id: 44, name: 'María Pérez', document: '27-12345678-4', currentAccountEnabled: false }],
      link: jasmine.createSpy('link'),
    };

    CloudOrdersComponent.prototype.selectClient.call(context, context.clients[0]);

    expect(context.clientId).toBe(44);
    expect(context.codDefaultClient).toBeUndefined();
    expect(context.codDefaultClientError).toBeFalse();
    expect(context.clientQuery).toBe('María Pérez');
    expect(context.clients).toEqual([]);
    expect(context.link).toHaveBeenCalledTimes(1);
  });

  it('allows Cloud ACCEPTED or READY only when the gastronomic order is ready and all dispatch prerequisites are met', () => {
    const context: any = {
      isCodDelivery: () => true,
      codSettlementKnown: true,
      codOrder: { status: 'READY', items: [{ cancelled: false, kitchenSentAt: '2026-10-09T00:00:00Z', preparationStatus: 'READY' }] },
      codOrderLoading: false,
      codOrderError: false,
      codSettlementLoading: false,
      codSettlementError: false,
      codDispatching: false,
      codCourierId: 7,
      clientId: 9,
      codTipoDocumento: 'FACTURA_B',
      isCodOrderReady: CloudOrdersComponent.prototype.isCodOrderReady,
      tokenService: { hasPermission: (permission: string) => permission === 'VENTAS_CREAR' },
    };

    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder())).toBeTrue();
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder({ status: 'ACCEPTED', logisticsStatus: undefined }))).toBeTrue();
    context.codOrder.items[0].preparationStatus = 'IN_PREPARATION';
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder({ status: 'ACCEPTED', logisticsStatus: undefined }))).toBeFalse();
    context.codOrder.items[0].preparationStatus = 'READY';
    context.codCourierId = undefined;
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder())).toBeFalse();
    context.codCourierId = 7;
    context.clientId = undefined;
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder())).toBeFalse();
    context.clientId = 9;
    context.codTipoDocumento = undefined;
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder())).toBeFalse();
    context.codTipoDocumento = 'FACTURA_B';
    context.codSettlement = { id: 1 };
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder())).toBeFalse();
    context.codSettlement = undefined;
    context.codOrderError = true;
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder({ status: 'ACCEPTED', logisticsStatus: undefined }))).toBeFalse();
    context.codOrderError = false;
    context.codSettlementError = true;
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder({ status: 'ACCEPTED', logisticsStatus: undefined }))).toBeFalse();
    context.codSettlementError = false;
    context.tokenService.hasPermission = () => false;
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, codOrder())).toBeFalse();
  });

  it('blocks a READY COD order with a conventional Ticket only after confirming there is no settlement', () => {
    const context: any = {
      isCodDelivery: () => true,
      codSettlementKnown: true,
      codOrder: { status: 'READY', items: [{ cancelled: false, kitchenSentAt: '2026-10-09T00:00:00Z', preparationStatus: 'READY' }] },
      codOrderLoading: false,
      codOrderError: false,
      codSettlement: undefined,
      codSettlementLoading: false,
      codSettlementError: false,
      codDispatching: false,
      codCourierId: 7,
      clientId: 9,
      codTipoDocumento: 'FACTURA_B',
      isCodOrderReady: CloudOrdersComponent.prototype.isCodOrderReady,
      tokenService: { hasPermission: () => true },
    };
    context.hasConventionalCodTicket = (order: CloudOrderDetail) =>
      CloudOrdersComponent.prototype.hasConventionalCodTicket.call(context, order);

    const invoiced = codOrder({ ticketId: 149 });
    expect(CloudOrdersComponent.prototype.hasConventionalCodTicket.call(context, invoiced)).toBeTrue();
    expect(CloudOrdersComponent.prototype.canDispatchCod.call(context, invoiced)).toBeFalse();
    expect(CloudOrdersComponent.prototype.hasConventionalCodTicket.call(context, codOrder())).toBeFalse();
  });

  it('does not classify a COD Ticket as conventional when the stable GET found its settlement', () => {
    const context: any = {
      isCodDelivery: () => true,
      codSettlementKnown: true,
      codSettlement: { id: 12, status: 'ASSIGNED', expectedAmount: 6619.08 },
    };

    expect(CloudOrdersComponent.prototype.hasConventionalCodTicket.call(context, codOrder({ ticketId: 149 }))).toBeFalse();
  });

  it('allows the historical delivery action only for the verified conventional Ticket without a COD settlement', () => {
    const context: any = {
      hasConventionalCodTicket: () => true,
      historicalFulfillmentCompleting: false,
      tokenService: { hasPermission: () => true },
    };
    expect(CloudOrdersComponent.prototype.canCompleteHistoricalCodDelivery.call(context, codOrder({ ticketId: 149 }))).toBeTrue();
    expect(CloudOrdersComponent.prototype.canCompleteHistoricalCodDelivery.call(context, codOrder({ ticketId: 149, logisticsStatus: 'OUT_FOR_DELIVERY' }))).toBeTrue();
    expect(CloudOrdersComponent.prototype.canCompleteHistoricalCodDelivery.call(context, codOrder({ ticketId: 149, logisticsStatus: 'DELIVERED' }))).toBeFalse();
    expect(CloudOrdersComponent.prototype.canCompleteHistoricalCodDelivery.call(context, codOrder({ ticketId: 149, logisticsStatus: 'PICKED_UP' }))).toBeFalse();
    context.historicalFulfillmentCompleting = true;
    expect(CloudOrdersComponent.prototype.canCompleteHistoricalCodDelivery.call(context, codOrder({ ticketId: 149 }))).toBeFalse();
    context.historicalFulfillmentCompleting = false;
    context.hasConventionalCodTicket = () => false;
    expect(CloudOrdersComponent.prototype.canCompleteHistoricalCodDelivery.call(context, codOrder({ ticketId: 149 }))).toBeFalse();
  });

  it('treats 404 as no settlement and blocks dispatch after any other lookup error', () => {
    const context: any = {
      codSettlementLoading: false,
      codSettlementKnown: false,
      codSettlementError: false,
      isCurrentSelection: () => true,
      gastronomy: { getDeliveryCashSettlementByCloudOrder: () => throwError(() => ({ status: 404 })) },
      toast: jasmine.createSpyObj('ToastrService', ['error']),
    };

    (CloudOrdersComponent.prototype as any).loadCodSettlement.call(context, codOrder(), 1);
    expect(context.codSettlementKnown).toBeTrue();
    expect(context.codSettlement).toBeUndefined();
    expect(context.codSettlementError).toBeFalse();

    context.codSettlementKnown = false;
    context.gastronomy.getDeliveryCashSettlementByCloudOrder = () => throwError(() => ({ status: 500 }));
    (CloudOrdersComponent.prototype as any).loadCodSettlement.call(context, codOrder(), 1);
    expect(context.codSettlementKnown).toBeTrue();
    expect(context.codSettlementError).toBeTrue();
    expect(context.toast.error).toHaveBeenCalled();
  });

  it('uses the stable GET response as the source of truth when a settlement exists', () => {
    const settlement = { id: 12, status: 'ASSIGNED', expectedAmount: 6619.08 };
    const context: any = {
      codSettlementLoading: false,
      isCurrentSelection: () => true,
      gastronomy: { getDeliveryCashSettlementByCloudOrder: () => of(settlement) },
      toast: jasmine.createSpyObj('ToastrService', ['error']),
    };

    (CloudOrdersComponent.prototype as any).loadCodSettlement.call(context, codOrder(), 1);

    expect(context.codSettlement).toEqual(settlement);
    expect(context.codSettlementKnown).toBeTrue();
    expect(context.codSettlementLoading).toBeFalse();
  });

  it('keeps a late settlement response from replacing a newer selected order', () => {
    const context: any = {
      codSettlementLoading: false,
      isCurrentSelection: () => false,
      gastronomy: { getDeliveryCashSettlementByCloudOrder: () => of({ id: 99 }) },
      toast: jasmine.createSpyObj('ToastrService', ['error']),
    };

    (CloudOrdersComponent.prototype as any).loadCodSettlement.call(context, codOrder(), 1);
    expect(context.codSettlement).toBeUndefined();
    expect(context.codSettlementKnown).toBeUndefined();
  });

  it('sends the exact dispatch payload once and refreshes from the stable GET contract', () => {
    const result = new Subject<unknown>();
    const dispatch = jasmine.createSpy('dispatchDeliveryCash').and.returnValue(result.asObservable());
    const context: any = {
      selected: codOrder(),
      codCourierId: 7,
      codTipoDocumento: 'FACTURA_C',
      clientId: 9,
      codDispatching: false,
      detailRequestVersion: 3,
      canDispatchCod: () => !context.codDispatching,
      isCurrentSelection: () => true,
      gastronomy: { dispatchDeliveryCash: dispatch },
      toast: jasmine.createSpyObj('ToastrService', ['success', 'error']),
      notifications: jasmine.createSpyObj('CloudOrderNotificationService', ['refreshNow']),
      load: jasmine.createSpy('load'),
      open: jasmine.createSpy('open'),
    };

    CloudOrdersComponent.prototype.dispatchCod.call(context);
    CloudOrdersComponent.prototype.dispatchCod.call(context);

    expect(dispatch).toHaveBeenCalledTimes(1);
    result.next({ ignored: true });
    result.complete();

    expect(dispatch).toHaveBeenCalledWith(41, { courierEmployeeId: 7, tipoDocumento: 'FACTURA_C', clientId: 9 });
    expect(context.open).toHaveBeenCalledOnceWith(41);
    expect(context.notifications.refreshNow).toHaveBeenCalledTimes(1);
  });

  it('refreshes the real order after a dispatch error instead of simulating success', () => {
    const context: any = {
      selected: codOrder(),
      codCourierId: 7,
      codTipoDocumento: 'FACTURA_B',
      clientId: 9,
      codDispatching: false,
      detailRequestVersion: 3,
      canDispatchCod: () => true,
      isCurrentSelection: () => true,
      gastronomy: { dispatchDeliveryCash: () => throwError(() => ({ error: { message: 'Estado modificado' } })) },
      toast: jasmine.createSpyObj('ToastrService', ['success', 'error']),
      notifications: jasmine.createSpyObj('CloudOrderNotificationService', ['refreshNow']),
      load: jasmine.createSpy('load'),
      open: jasmine.createSpy('open'),
    };

    CloudOrdersComponent.prototype.dispatchCod.call(context);

    expect(context.toast.error).toHaveBeenCalledWith('Estado modificado');
    expect(context.open).toHaveBeenCalledOnceWith(41);
    expect(context.notifications.refreshNow).not.toHaveBeenCalled();
  });

  it('shows collection only for an authorized COD settlement ASSIGNED and OUT_FOR_DELIVERY', () => {
    const context: any = {
      isCodDelivery: () => true,
      codSettlementKnown: true,
      codSettlementLoading: false,
      codSettlementError: false,
      codCollecting: false,
      codSettlement: { id: 12, status: 'ASSIGNED', expectedAmount: 6619.08 },
      tokenService: { hasPermission: () => true },
    };
    const enCamino = codOrder({ logisticsStatus: 'OUT_FOR_DELIVERY' });

    expect(CloudOrdersComponent.prototype.canConfirmCodCollection.call(context, enCamino)).toBeTrue();
    context.codSettlement.status = 'CASH_COLLECTED_PENDING_REMITTANCE';
    expect(CloudOrdersComponent.prototype.canConfirmCodCollection.call(context, enCamino)).toBeFalse();
    context.codSettlement.status = 'ASSIGNED';
    context.tokenService.hasPermission = () => false;
    expect(CloudOrdersComponent.prototype.canConfirmCodCollection.call(context, enCamino)).toBeFalse();
    context.tokenService.hasPermission = () => true;
    expect(CloudOrdersComponent.prototype.canConfirmCodCollection.call(context, codOrder())).toBeFalse();
  });

  it('does not collect when the operator cancels confirmation', () => {
    spyOn(window, 'confirm').and.returnValue(false);
    const collect = jasmine.createSpy('collectDeliveryCash');
    const context: any = {
      selected: codOrder({ logisticsStatus: 'OUT_FOR_DELIVERY' }),
      codSettlement: { id: 12, courierName: 'Ana Cadete', expectedAmount: 6619.08 },
      canConfirmCodCollection: () => true,
      gastronomy: { collectDeliveryCash: collect },
    };

    CloudOrdersComponent.prototype.confirmCodCollection.call(context);

    expect(collect).not.toHaveBeenCalled();
  });

  it('collects the exact backend amount once and refreshes the stable state', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    const result = new Subject<unknown>();
    const collect = jasmine.createSpy('collectDeliveryCash').and.returnValue(result.asObservable());
    const context: any = {
      selected: codOrder({ logisticsStatus: 'OUT_FOR_DELIVERY' }),
      codSettlement: { id: 12, courierName: 'Ana Cadete', expectedAmount: 6619.08 },
      codCollecting: false,
      detailRequestVersion: 3,
      canConfirmCodCollection: () => !context.codCollecting,
      isCurrentSelection: () => true,
      gastronomy: { collectDeliveryCash: collect },
      toast: jasmine.createSpyObj('ToastrService', ['success', 'error']),
      notifications: jasmine.createSpyObj('CloudOrderNotificationService', ['refreshNow']),
      load: jasmine.createSpy('load'),
      open: jasmine.createSpy('open'),
    };

    CloudOrdersComponent.prototype.confirmCodCollection.call(context);
    CloudOrdersComponent.prototype.confirmCodCollection.call(context);
    expect(collect).toHaveBeenCalledTimes(1);
    expect(collect).toHaveBeenCalledWith(12, { amount: 6619.08 });

    result.next({ ignored: true });
    result.complete();
    expect(context.open).toHaveBeenCalledOnceWith(41);
    expect(context.notifications.refreshNow).toHaveBeenCalledTimes(1);
  });

  it('refreshes the settlement after a collection error and ignores a stale success', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    const stale = new Subject<unknown>();
    const context: any = {
      selected: codOrder({ logisticsStatus: 'OUT_FOR_DELIVERY' }),
      codSettlement: { id: 12, expectedAmount: 6619.08 },
      codCollecting: false,
      detailRequestVersion: 3,
      canConfirmCodCollection: () => true,
      isCurrentSelection: () => false,
      gastronomy: { collectDeliveryCash: () => stale.asObservable() },
      toast: jasmine.createSpyObj('ToastrService', ['success', 'error']),
      notifications: jasmine.createSpyObj('CloudOrderNotificationService', ['refreshNow']),
      load: jasmine.createSpy('load'),
      open: jasmine.createSpy('open'),
    };

    CloudOrdersComponent.prototype.confirmCodCollection.call(context);
    stale.next({ ignored: true });
    expect(context.open).not.toHaveBeenCalled();
    expect(context.toast.success).not.toHaveBeenCalled();

    context.isCurrentSelection = () => true;
    context.codCollecting = false;
    context.gastronomy.collectDeliveryCash = () => throwError(() => ({ error: { message: 'Estado actualizado por otro operador' } }));
    CloudOrdersComponent.prototype.confirmCodCollection.call(context);
    expect(context.toast.error).toHaveBeenCalledWith('Estado actualizado por otro operador');
    expect(context.open).toHaveBeenCalledOnceWith(41);
  });

  it('allows remittance for a collected COD settlement even when the order is DELIVERED', () => {
    const context: any = {
      isCodDelivery: () => true,
      codSettlementKnown: true,
      codSettlementLoading: false,
      codSettlementError: false,
      codRemitting: false,
      codSettlement: { id: 12, status: 'CASH_COLLECTED_PENDING_REMITTANCE', collectedAmount: 6619.08 },
      puntoCajaId: 5,
      cajaAbierta: true,
      tokenService: { hasPermission: () => true },
    };
    const delivered = codOrder({ logisticsStatus: 'DELIVERED' });

    expect(CloudOrdersComponent.prototype.canRemitCodCash.call(context, delivered)).toBeTrue();
    context.codSettlement.status = 'ASSIGNED';
    expect(CloudOrdersComponent.prototype.canRemitCodCash.call(context, delivered)).toBeFalse();
    context.codSettlement.status = 'REMITTED';
    expect(CloudOrdersComponent.prototype.canRemitCodCash.call(context, delivered)).toBeFalse();
    context.codSettlement.status = 'CASH_COLLECTED_PENDING_REMITTANCE';
    context.cajaAbierta = false;
    expect(CloudOrdersComponent.prototype.canRemitCodCash.call(context, delivered)).toBeFalse();
    context.cajaAbierta = true;
    context.tokenService.hasPermission = () => false;
    expect(CloudOrdersComponent.prototype.canRemitCodCash.call(context, delivered)).toBeFalse();
  });

  it('does not remit when the operator cancels confirmation', () => {
    spyOn(window, 'confirm').and.returnValue(false);
    const remit = jasmine.createSpy('remitDeliveryCash');
    const context: any = {
      selected: codOrder({ logisticsStatus: 'DELIVERED' }),
      codSettlement: { id: 12, courierName: 'Ana Cadete', collectedAmount: 6619.08 },
      puntoCajaId: 5,
      puntosCaja: [{ id: 5, nombre: 'Principal' }],
      canRemitCodCash: () => true,
      gastronomy: { remitDeliveryCash: remit },
    };

    CloudOrdersComponent.prototype.remitCodCash.call(context);

    expect(remit).not.toHaveBeenCalled();
  });

  it('remits to the selected open cash point once and refreshes detail and cash state', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    const result = new Subject<unknown>();
    const remit = jasmine.createSpy('remitDeliveryCash').and.returnValue(result.asObservable());
    const context: any = {
      selected: codOrder({ logisticsStatus: 'DELIVERED' }),
      codSettlement: { id: 12, courierName: 'Ana Cadete', collectedAmount: 6619.08 },
      puntoCajaId: 5,
      puntosCaja: [{ id: 5, nombre: 'Principal' }],
      codRemitting: false,
      detailRequestVersion: 3,
      canRemitCodCash: () => !context.codRemitting,
      isCurrentSelection: () => true,
      gastronomy: { remitDeliveryCash: remit },
      toast: jasmine.createSpyObj('ToastrService', ['success', 'error']),
      notifications: jasmine.createSpyObj('CloudOrderNotificationService', ['refreshNow']),
      cambiarPuntoCaja: jasmine.createSpy('cambiarPuntoCaja'),
      load: jasmine.createSpy('load'),
      open: jasmine.createSpy('open'),
    };

    CloudOrdersComponent.prototype.remitCodCash.call(context);
    CloudOrdersComponent.prototype.remitCodCash.call(context);
    expect(remit).toHaveBeenCalledTimes(1);
    expect(remit).toHaveBeenCalledWith(12, { puntoCajaId: 5 });

    result.next({ ignored: true });
    result.complete();
    expect(context.cambiarPuntoCaja).toHaveBeenCalledTimes(1);
    expect(context.open).toHaveBeenCalledOnceWith(41);
  });

  it('refreshes state after a remittance error and ignores a stale response', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    const stale = new Subject<unknown>();
    const context: any = {
      selected: codOrder({ logisticsStatus: 'DELIVERED' }),
      codSettlement: { id: 12, collectedAmount: 6619.08 },
      puntoCajaId: 5,
      puntosCaja: [{ id: 5, nombre: 'Principal' }],
      codRemitting: false,
      detailRequestVersion: 3,
      canRemitCodCash: () => true,
      isCurrentSelection: () => false,
      gastronomy: { remitDeliveryCash: () => stale.asObservable() },
      toast: jasmine.createSpyObj('ToastrService', ['success', 'error']),
      notifications: jasmine.createSpyObj('CloudOrderNotificationService', ['refreshNow']),
      cambiarPuntoCaja: jasmine.createSpy('cambiarPuntoCaja'),
      load: jasmine.createSpy('load'),
      open: jasmine.createSpy('open'),
    };

    CloudOrdersComponent.prototype.remitCodCash.call(context);
    stale.next({ ignored: true });
    expect(context.open).not.toHaveBeenCalled();

    context.isCurrentSelection = () => true;
    context.codRemitting = false;
    context.gastronomy.remitDeliveryCash = () => throwError(() => ({ error: { message: 'Caja cerrada' } }));
    CloudOrdersComponent.prototype.remitCodCash.call(context);
    expect(context.toast.error).toHaveBeenCalledWith('Caja cerrada');
    expect(context.cambiarPuntoCaja).toHaveBeenCalledTimes(1);
    expect(context.open).toHaveBeenCalledOnceWith(41);
  });
});
