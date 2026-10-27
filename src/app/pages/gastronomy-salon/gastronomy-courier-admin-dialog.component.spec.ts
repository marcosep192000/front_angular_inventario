import { of } from 'rxjs';

import { Empleado } from '../../interfaces/empleado';
import { GastronomyCourier } from '../../interfaces/gastronomy';
import { EmpleadoService } from '../../services/empleado.service';
import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomyCourierAdminDialogComponent } from './gastronomy-courier-admin-dialog.component';

describe('GastronomyCourierAdminDialogComponent', () => {
  let api: jasmine.SpyObj<GastronomyService>;
  let employeesApi: jasmine.SpyObj<EmpleadoService>;
  let toastr: jasmine.SpyObj<any>;
  let component: GastronomyCourierAdminDialogComponent;
  const courier: GastronomyCourier = { id: 4, name: 'Cadete local', phone: null, active: true, createdAt: '2026-10-13T00:00:00Z', employeeId: null, employeeName: null, webEnabled: false };
  const activeEmployee = { id: 8, nombre: 'Mica', apellido: 'Cadete', activo: true } as Empleado;
  const inactiveEmployee = { id: 9, nombre: 'No', apellido: 'Disponible', activo: false } as Empleado;

  beforeEach(() => {
    api = jasmine.createSpyObj<GastronomyService>('GastronomyService', ['couriers', 'linkCourierEmployee', 'unlinkCourierEmployee']);
    employeesApi = jasmine.createSpyObj<EmpleadoService>('EmpleadoService', ['getAll']);
    toastr = jasmine.createSpyObj('ToastrService', ['success', 'error']);
    api.couriers.and.returnValue(of([courier]));
    employeesApi.getAll.and.returnValue(of([activeEmployee, inactiveEmployee]));
    component = new GastronomyCourierAdminDialogComponent(api, employeesApi, toastr, jasmine.createSpyObj('MatDialogRef', ['close']));
  });

  it('muestra un cadete local y sólo empleados activos para vincular', () => {
    component.ngOnInit();

    expect(component.couriers[0].webEnabled).toBeFalse();
    expect(component.employees).toEqual([activeEmployee]);
  });

  it('vincula el empleado seleccionado sin cambiar el circuito local', () => {
    api.linkCourierEmployee.and.returnValue(of({ ...courier, employeeId: 8, employeeName: 'Mica Cadete', webEnabled: true }));
    component.employeeSelection[courier.id] = 8;

    component.linkEmployee(courier);

    expect(api.linkCourierEmployee).toHaveBeenCalledWith(4, 8);
    expect(component.employeeSelection[4]).toBeUndefined();
    expect(toastr.success).toHaveBeenCalledWith('Empleado vinculado al cadete.');
  });

  it('desvincula sólo luego de confirmar y conserva el cadete', () => {
    const linked = { ...courier, employeeId: 8, employeeName: 'Mica Cadete', webEnabled: true };
    spyOn(window, 'confirm').and.returnValue(true);
    api.unlinkCourierEmployee.and.returnValue(of(courier));

    component.unlinkEmployee(linked);

    expect(api.unlinkCourierEmployee).toHaveBeenCalledWith(4);
    expect(toastr.success).toHaveBeenCalledWith('Empleado desvinculado.');
  });
});
