import { of, throwError } from 'rxjs';
import { InventoryConfigComponent } from './inventory-config.component';

describe('InventoryConfigComponent: CRUD de atributos y valores', () => {
  let component: InventoryConfigComponent;
  let api: jasmine.SpyObj<any>;
  let dialog: jasmine.SpyObj<any>;

  beforeEach(() => {
    api = jasmine.createSpyObj('InventoryService', [
      'updateAttribute', 'deleteAttribute', 'updateAttributeValue', 'deleteAttributeValue',
    ]);
    dialog = jasmine.createSpyObj('MatDialog', ['open']);
    component = new InventoryConfigComponent(
      { productId: 1, productName: 'Remera' }, api, jasmine.createSpyObj('ToastrService', ['success', 'error']), dialog, {} as any,
    );
  });

  it('edita un atributo conservando su acción explícita', () => {
    spyOn(component, 'reload'); api.updateAttribute.and.returnValue(of({ id: 1, name: 'MATERIAL' }));
    component.editAttribute({ id: 1, name: 'FFDSFD', active: true });
    component.editingAttributeName = 'Material'; component.saveAttribute(1);
    expect(api.updateAttribute).toHaveBeenCalledWith(1, 'Material'); expect(component.reload).toHaveBeenCalled();
  });

  it('confirma antes de eliminar un atributo', () => {
    spyOn(component, 'reload'); api.deleteAttribute.and.returnValue(of(void 0));
    dialog.open.and.returnValue({ afterClosed: () => of(true) });
    component.deleteAttribute({ id: 1, name: 'FFDSFD', active: true });
    expect(dialog.open).toHaveBeenCalled(); expect(api.deleteAttribute).toHaveBeenCalledWith(1); expect(component.reload).toHaveBeenCalled();
  });

  it('edita un valor y actualiza la lista visual', () => {
    spyOn(component, 'loadValues'); api.updateAttributeValue.and.returnValue(of({}));
    const attribute = { id: 1, name: 'COLOR', active: true }; const value = { id: 2, attribute, value: 'rojo', active: true };
    component.editValue(value); component.editingValueText = 'Rojo'; component.saveValue(1, 2);
    expect(api.updateAttributeValue).toHaveBeenCalledWith(1, 2, 'Rojo'); expect(component.loadValues).toHaveBeenCalled();
  });

  it('confirma antes de eliminar un valor', () => {
    spyOn(component, 'loadValues'); api.deleteAttributeValue.and.returnValue(of(void 0));
    dialog.open.and.returnValue({ afterClosed: () => of(true) });
    const attribute = { id: 1, name: 'COLOR', active: true };
    component.deleteValue(1, { id: 2, attribute, value: 'Azul', active: true });
    expect(api.deleteAttributeValue).toHaveBeenCalledWith(1, 2); expect(component.loadValues).toHaveBeenCalled();
  });

  it('muestra el error del servidor cuando un valor está en uso', () => {
    spyOn<any>(component, 'showError');
    api.deleteAttributeValue.and.returnValue(throwError(() => ({ error: { message: 'No se puede eliminar este valor porque está siendo utilizado por una variante.' } })));
    dialog.open.and.returnValue({ afterClosed: () => of(true) });
    const attribute = { id: 1, name: 'COLOR', active: true };
    component.deleteValue(1, { id: 2, attribute, value: 'Rojo', active: true });
    expect((component as any).showError).toHaveBeenCalled();
  });
});
