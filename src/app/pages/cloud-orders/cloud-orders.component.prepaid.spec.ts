import { of, Subject, throwError } from 'rxjs';

import { CloudOrdersComponent } from './cloud-orders.component';
import { CloudOrderDetail } from '../../interfaces/cloud-order';

const prepaid = (overrides: Record<string, unknown> = {}): CloudOrderDetail => ({
  id: 71,
  fulfillmentType: 'DELIVERY',
  paymentMethod: 'MERCADO_PAGO',
  paymentStatus: 'APPROVED',
  externalPaymentId: 'mp-71',
  paymentCurrency: 'ARS',
  paidAmount: 1200,
  total: 1200,
  status: 'READY',
  ...overrides,
} as CloudOrderDetail);

describe('CloudOrdersComponent prepaid delivery', () => {
  it('recognizes only the verified Mercado Pago snapshot, never a transfer selection', () => {
    const context: any = {
      isGastronomy: () => true,
      isApprovedMercadoPago: (order: CloudOrderDetail) => CloudOrdersComponent.prototype.isApprovedMercadoPago.call({}, order),
    };
    expect(CloudOrdersComponent.prototype.isPrepaidDelivery.call(context, prepaid())).toBeTrue();
    expect(CloudOrdersComponent.prototype.isPrepaidDelivery.call(context, prepaid({ paymentMethod: 'TRANSFERENCIA' }))).toBeFalse();
    expect(CloudOrdersComponent.prototype.isPrepaidDelivery.call(context, prepaid({ paymentStatus: 'PENDING' }))).toBeFalse();
    expect(CloudOrdersComponent.prototype.isPrepaidDelivery.call(context, prepaid({ paymentCurrency: 'USD' }))).toBeFalse();
    expect(CloudOrdersComponent.prototype.isPrepaidDelivery.call(context, prepaid({ paidAmount: 1199 }))).toBeFalse();
  });

  it('loads only Web-enabled cadetes when opening a prepaid delivery', () => {
    const context: any = {
      codCouriers: [], codCourierId: undefined, isCurrentSelection: () => true,
      gastronomy: { couriers: () => of([
        { id: 4, name: 'Ada', webEnabled: true },
        { id: 5, name: 'Inactivo', webEnabled: false },
        { id: 6, name: 'Local', webEnabled: false },
      ]) },
      toast: jasmine.createSpyObj('ToastrService', ['error']),
    };
    (CloudOrdersComponent.prototype as any).loadCodCouriers.call(context, prepaid(), 1);
    expect(context.codCouriers.map((courier: any) => courier.id)).toEqual([4]);
    expect(context.codCourierId).toBe(4);
  });

  it('dispatches once only from READY with a selected cadete and refreshes on success', () => {
    const order = prepaid({ logisticsStatus: 'READY' });
    const response = new Subject<unknown>();
    const dispatchPrepaidDelivery = jasmine.createSpy('dispatchPrepaidDelivery').and.returnValue(response);
    const context: any = {
      selected: order, codCourierId: 4, codDispatching: false,
      isPrepaidDelivery: () => true,
      deliveryStatus: (value: CloudOrderDetail) => CloudOrdersComponent.prototype.deliveryStatus.call({}, value),
      gastronomy: { dispatchPrepaidDelivery }, toast: jasmine.createSpyObj('ToastrService', ['success', 'error']),
      load: jasmine.createSpy('load'), open: jasmine.createSpy('open'),
    };
    CloudOrdersComponent.prototype.dispatchPrepaidDelivery.call(context);
    CloudOrdersComponent.prototype.dispatchPrepaidDelivery.call(context);
    expect(dispatchPrepaidDelivery).toHaveBeenCalledTimes(1);
    expect(dispatchPrepaidDelivery).toHaveBeenCalledWith(71, 4);
    response.next({});
    expect(context.load).toHaveBeenCalledWith();
    expect(context.open).toHaveBeenCalledWith(71);
  });

  it('does not update local state after a failed prepaid delivery request', () => {
    const order = prepaid({ status: 'OUT_FOR_DELIVERY' });
    const context: any = {
      selected: order, codCollecting: false, isPrepaidDelivery: () => true,
      deliveryStatus: () => 'OUT_FOR_DELIVERY',
      gastronomy: { confirmPrepaidDelivery: () => throwError(() => ({ error: { message: 'Operación rechazada' } })) },
      toast: jasmine.createSpyObj('ToastrService', ['success', 'error']), load: jasmine.createSpy('load'), open: jasmine.createSpy('open'),
    };
    CloudOrdersComponent.prototype.confirmPrepaidDelivery.call(context);
    expect(context.codCollecting).toBeFalse();
    expect(context.selected.status).toBe('OUT_FOR_DELIVERY');
    expect(context.load).not.toHaveBeenCalled();
    expect(context.toast.error).toHaveBeenCalledWith('Operación rechazada');
  });
});
