import { Subject } from 'rxjs';

import { CloudOrdersComponent } from './cloud-orders.component';
import { GastronomyOrderDialogComponent } from '../gastronomy-salon/gastronomy-order-dialog.component';

describe('CloudOrdersComponent dialog transition', () => {
  it('closes the Cloud detail before opening its linked gastronomy order and restores it afterwards', () => {
    const closed = new Subject<void>();
    const dialog = jasmine.createSpyObj('MatDialog', ['open']);
    dialog.open.and.returnValue({ afterClosed: () => closed.asObservable() } as any);
    const context: any = {
      selected: { id: 27, gastronomyOrderId: 81 },
      mapUrl: {} as any,
      processing: false,
      detailRequestVersion: 0,
      resetCodState: jasmine.createSpy('resetCodState'),
      dialog,
      open: jasmine.createSpy('open'),
    };

    CloudOrdersComponent.prototype.openGastronomyOrder.call(context);

    expect(context.selected).toBeUndefined();
    expect(context.mapUrl).toBeUndefined();
    expect(dialog.open).toHaveBeenCalledWith(
      GastronomyOrderDialogComponent,
      jasmine.objectContaining({ data: { orderId: 81 }, autoFocus: false }),
    );
    closed.next();
    expect(context.open).toHaveBeenCalledOnceWith(27);
  });

  it('does not open a second detail when no linked order exists or the Cloud action is processing', () => {
    const dialog = jasmine.createSpyObj('MatDialog', ['open']);
    const context: any = { selected: { id: 27, gastronomyOrderId: null }, processing: false, dialog };

    CloudOrdersComponent.prototype.openGastronomyOrder.call(context);
    context.selected = { id: 27, gastronomyOrderId: 81 };
    context.processing = true;
    CloudOrdersComponent.prototype.openGastronomyOrder.call(context);

    expect(dialog.open).not.toHaveBeenCalled();
  });
});
