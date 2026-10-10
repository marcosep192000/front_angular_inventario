import { FormBuilder } from '@angular/forms';
import { of, throwError } from 'rxjs';

import { GastronomyTable } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomyTableAdminDialogComponent } from './gastronomy-table-admin-dialog.component';

describe('GastronomyTableAdminDialogComponent', () => {
  let api: jasmine.SpyObj<GastronomyService>;
  let toastr: jasmine.SpyObj<any>;
  let refreshSalon: jasmine.Spy;
  let component: GastronomyTableAdminDialogComponent;
  const table: GastronomyTable = { id: 1, name: 'Mesa 1', active: true, sortOrder: 2, occupied: false, orderId: null, orderTotal: null };

  beforeEach(() => {
    api = jasmine.createSpyObj<GastronomyService>('GastronomyService', ['listTables', 'createTable', 'updateTable']);
    toastr = jasmine.createSpyObj('ToastrService', ['success', 'error']);
    refreshSalon = jasmine.createSpy('refreshSalon');
    api.listTables.and.returnValue(of([table, { ...table, id: 2, name: 'Mesa inactiva', active: false }]));
    component = new GastronomyTableAdminDialogComponent(
      new FormBuilder(),
      api,
      toastr,
      jasmine.createSpyObj('MatDialogRef', ['close']),
      { refreshSalon },
    );
  });

  it('carga el listado completo, incluidas las mesas inactivas', () => {
    component.ngOnInit();

    expect(component.tables.length).toBe(2);
    expect(component.tables[1].active).toBeFalse();
  });

  it('crea una mesa con los defaults y refresca el Salón', () => {
    api.createTable.and.returnValue(of(table));
    component.newTable();
    component.form.patchValue({ name: 'Mesa nueva' });
    component.save();

    expect(api.createTable).toHaveBeenCalledWith({ name: 'Mesa nueva', sortOrder: 0, active: true });
    expect(refreshSalon).toHaveBeenCalled();
    expect(component.showForm).toBeFalse();
  });

  it('edita el nombre, orden y permite activar o desactivar', () => {
    api.updateTable.and.returnValue(of(table));
    component.editTable(table);
    component.form.patchValue({ name: 'Mesa editada', sortOrder: 5, active: false });
    component.save();
    component.editTable(table);
    component.form.patchValue({ active: true });
    component.save();

    expect(api.updateTable).toHaveBeenCalledWith(1, { name: 'Mesa editada', sortOrder: 5, active: false });
    expect(api.updateTable).toHaveBeenCalledWith(1, { name: 'Mesa 1', sortOrder: 2, active: true });
  });

  it('muestra el error backend sin romper el formulario ni refrescar el Salón', () => {
    api.updateTable.and.returnValue(throwError(() => ({ error: { message: 'Mesa ocupada' } })));
    component.editTable(table);
    component.form.patchValue({ active: false });
    component.save();

    expect(toastr.error).toHaveBeenCalledWith('Mesa ocupada');
    expect(component.showForm).toBeTrue();
    expect(refreshSalon).not.toHaveBeenCalled();
  });
});
