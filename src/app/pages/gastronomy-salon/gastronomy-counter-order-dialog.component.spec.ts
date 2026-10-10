import { Subject, of, throwError } from 'rxjs';

import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomyCounterOrderDialogComponent } from './gastronomy-counter-order-dialog.component';

describe('GastronomyCounterOrderDialogComponent', () => {
  const order: any = { id: 18 };
  const create = (consumptionType: 'PICKUP' | 'DELIVERY') => {
    const api = jasmine.createSpyObj<GastronomyService>('GastronomyService', ['createOrder']);
    const toastr = jasmine.createSpyObj('ToastrService', ['success', 'error']);
    const dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    return { api, toastr, dialogRef, component: new GastronomyCounterOrderDialogComponent(api, toastr, dialogRef, { consumptionType }) };
  };

  it('crea PICKUP sin nombre ni teléfono y sin mesa', () => {
    const { api, component } = create('PICKUP');
    api.createOrder.and.returnValue(of(order));
    component.create();
    expect(api.createOrder).toHaveBeenCalledWith(jasmine.objectContaining({ consumptionType: 'PICKUP', tableId: null, customerName: null, customerPhone: null }));
  });

  it('valida los datos obligatorios y costo no negativo de DELIVERY', () => {
    const { api, component } = create('DELIVERY');
    component.deliveryFee = -1;
    component.create();
    expect(api.createOrder).not.toHaveBeenCalled();
    expect(component.invalid('customerName')).toBeTrue();
    expect(component.invalid('customerPhone')).toBeTrue();
    expect(component.invalid('deliveryAddress')).toBeTrue();
    expect(component.invalid('deliveryFee')).toBeTrue();
  });

  it('crea DELIVERY válido, bloquea doble submit y conserva el diálogo ante error', () => {
    const { api, dialogRef, component } = create('DELIVERY');
    const pending = new Subject<any>();
    api.createOrder.and.returnValue(pending);
    component.customerName = 'Ana'; component.customerPhone = '11 5555'; component.deliveryAddress = 'Calle 1'; component.deliveryFee = 500;
    component.create(); component.create();
    expect(api.createOrder).toHaveBeenCalledTimes(1);
    expect(api.createOrder).toHaveBeenCalledWith(jasmine.objectContaining({ consumptionType: 'DELIVERY', tableId: null, deliveryFee: 500 }));
    pending.error({ error: { message: 'Error' } });
    expect(component.creating).toBeFalse();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('cancelar no crea pedido', () => {
    const { api, dialogRef, component } = create('PICKUP');
    component.cancel();
    expect(api.createOrder).not.toHaveBeenCalled();
    expect(dialogRef.close).toHaveBeenCalledWith();
  });
});
