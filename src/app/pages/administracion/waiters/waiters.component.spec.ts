import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { WaitersComponent } from './waiters.component';
import { AdministracionService } from '../../../services/administracion.service';

describe('WaitersComponent', () => {
  let api: jasmine.SpyObj<AdministracionService>;
  let component: WaitersComponent;
  const toast = jasmine.createSpyObj('ToastrService', ['success', 'error']);
  const waiter = { id: 7, nombre: 'Mozo', apellido: 'Prueba', email: 'mozo@test.local', role: 'VENDEDOR' as const, enabled: true, empresaId: 1, permissions: ['GASTRONOMY_MOZO'], waiterPinEnabled: false };

  beforeEach(() => {
    api = jasmine.createSpyObj<AdministracionService>('AdministracionService', ['crearMozo', 'actualizarMozo', 'listarMozos', 'configurarPinMozoAdministrado']);
    api.crearMozo.and.returnValue(of(waiter));
    api.listarMozos.and.returnValue(of([waiter]));
    component = new WaitersComponent(new FormBuilder(), api, toast);
  });

  it('crea un mozo con el único permiso móvil y sin privilegios administrativos', () => {
    component.form.patchValue({nombre:'Mozo', apellido:'Prueba', email:'mozo@test.local', password:'ClaveSegura1!', enabled:true});
    component.save();
    expect(api.crearMozo).toHaveBeenCalledWith(jasmine.objectContaining({role:'VENDEDOR', permissions:['GASTRONOMY_MOZO']}));
  });

  it('filtra la administración a usuarios con permiso de mozo', () => {
    component.ngOnInit();
    expect(component.mozos).toEqual([waiter]);
  });
});
