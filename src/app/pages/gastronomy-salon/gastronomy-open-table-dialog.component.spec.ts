import { Subject, of, throwError } from 'rxjs';

import { GastronomyOrderResponse, GastronomyTable } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomyOpenTableDialogComponent } from './gastronomy-open-table-dialog.component';

describe('GastronomyOpenTableDialogComponent', () => {
  let api: jasmine.SpyObj<GastronomyService>;
  let toastr: jasmine.SpyObj<any>;
  let dialogRef: jasmine.SpyObj<any>;
  let refreshSalon: jasmine.Spy;
  let component: GastronomyOpenTableDialogComponent;
  const table: GastronomyTable = { id: 7, name: 'Mesa 7', active: true, sortOrder: 0, occupied: false, orderId: null, orderTotal: null };
  const response: GastronomyOrderResponse = { id: 99, clientId: null, operatorId: 1, createdAt: '2026-10-06T00:00:00Z', consumptionType: 'TABLE', status: 'OPEN', observation: null, cancellationReason: null, tableId: 7, tableName: 'Mesa 7', total: 0, items: [] };

  beforeEach(() => {
    api = jasmine.createSpyObj<GastronomyService>('GastronomyService', ['createOrder']);
    toastr = jasmine.createSpyObj('ToastrService', ['success', 'error']);
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    refreshSalon = jasmine.createSpy('refreshSalon');
    component = new GastronomyOpenTableDialogComponent(api, toastr, dialogRef, { table, refreshSalon });
  });

  it('cancela sin crear una comanda', () => {
    component.cancel();

    expect(api.createOrder).not.toHaveBeenCalled();
    expect(dialogRef.close).toHaveBeenCalled();
  });

  it('crea una comanda TABLE para la mesa seleccionada y refresca el salón', () => {
    api.createOrder.and.returnValue(of(response));

    component.confirm();

    expect(api.createOrder).toHaveBeenCalledWith({ clientId: null, consumptionType: 'TABLE', tableId: 7, observation: null });
    expect(dialogRef.close).toHaveBeenCalledWith(true);
    expect(toastr.success).toHaveBeenCalledWith('Mesa abierta correctamente');
    expect(refreshSalon).toHaveBeenCalled();
  });

  it('muestra el error del backend y refresca el salón', () => {
    api.createOrder.and.returnValue(throwError(() => ({ error: { message: 'Mesa ocupada' } })));

    component.confirm();

    expect(toastr.error).toHaveBeenCalledWith('Mesa ocupada');
    expect(refreshSalon).toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(component.opening).toBeFalse();
  });

  it('evita dos POST mientras la creación está pendiente', () => {
    const pending = new Subject<GastronomyOrderResponse>();
    api.createOrder.and.returnValue(pending.asObservable());

    component.confirm();
    component.confirm();

    expect(api.createOrder).toHaveBeenCalledTimes(1);
    expect(component.opening).toBeTrue();
  });
});
