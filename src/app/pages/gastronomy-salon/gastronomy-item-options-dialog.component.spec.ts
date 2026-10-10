import { GastronomyGroup } from '../../interfaces/gastronomy';
import { GastronomyItemOptionsDialogComponent } from './gastronomy-item-options-dialog.component';

describe('GastronomyItemOptionsDialogComponent', () => {
  let ref: jasmine.SpyObj<any>;
  const group = (selectionType: 'SINGLE' | 'MULTIPLE', minSelections = 0, maxSelections = 2, required = false): GastronomyGroup => ({
    id: 1, name: 'Adicionales', selectionType, minSelections, maxSelections, required, sortOrder: 0,
    options: [{ id: 11, name: 'Cheddar', priceAdjustment: 1000, sortOrder: 0 }, { id: 12, name: 'Bacon', priceAdjustment: 1500, sortOrder: 1 }],
  });
  const create = (groups: GastronomyGroup[], optionIds: number[] = []) => {
    ref = jasmine.createSpyObj('MatDialogRef', ['close']);
    return new GastronomyItemOptionsDialogComponent({ product: { id: 4, name: 'Hamburguesa' }, groups, quantity: 1, observation: '', optionIds }, ref);
  };

  it('usa selección única para SINGLE', () => {
    const component = create([group('SINGLE', 0, 4)]);
    component.selectSingle(component.data.groups[0], 11);
    component.selectSingle(component.data.groups[0], 12);
    expect(component.selectedCount(component.data.groups[0])).toBe(1);
    expect(component.isSelected(12)).toBeTrue();
  });

  it('permite MULTIPLE dentro del rango y devuelve optionIds sin duplicados', () => {
    const component = create([group('MULTIPLE')]);
    component.toggleMultiple(component.data.groups[0], 11);
    component.toggleMultiple(component.data.groups[0], 12);
    component.confirm();
    expect(ref.close).toHaveBeenCalledWith(jasmine.objectContaining({ optionIds: [11, 12], quantity: 1, observation: '' }));
  });

  it('no confirma required ni mínimo incumplido', () => {
    const required = create([group('MULTIPLE', 0, 2, true)]);
    required.confirm();
    expect(ref.close).not.toHaveBeenCalled();
    expect(required.validationMessage).toContain('al menos 1');
    const minimum = create([group('MULTIPLE', 2)]);
    minimum.toggleMultiple(minimum.data.groups[0], 11);
    minimum.confirm();
    expect(ref.close).not.toHaveBeenCalled();
    expect(minimum.validationMessage).toContain('al menos 2');
  });

  it('no permite exceder el máximo efectivo', () => {
    const component = create([group('SINGLE', 0, 5)]);
    component.selectSingle(component.data.groups[0], 11);
    component.toggleMultiple(component.data.groups[0], 12);
    expect(component.selectedCount(component.data.groups[0])).toBe(1);
    expect(component.validationMessage).toContain('máximo 1');
  });

  it('conserva observación separada y cancelar no devuelve resultado', () => {
    const component = create([group('MULTIPLE')]);
    component.observation = 'Sin cebolla';
    component.toggleMultiple(component.data.groups[0], 11);
    component.confirm();
    expect(ref.close).toHaveBeenCalledWith(jasmine.objectContaining({ observation: 'Sin cebolla', optionIds: [11] }));
    component.cancel();
    expect(ref.close).toHaveBeenCalledWith();
  });
});
