import {
  baseUnitRequest,
  bulkDraftErrors,
  bulkVariantDrafts,
  inventoryBaseFormState,
} from './inventory-config.utils';

describe('configuración base de inventario', () => {
  const config = (fractionable: boolean): any => ({
    unit: { id: '8', name: 'KILOGRAMO', symbol: 'kg' },
    stock: 999,
    availableStock: 18.7,
    minimumStock: 2,
    fractionable,
    variantStockManaged: false,
  });

  it('carga marcado cuando fractionable=true', () =>
    expect(inventoryBaseFormState(config(true)).fractionable).toBeTrue());

  it('carga desmarcado cuando fractionable=false', () =>
    expect(inventoryBaseFormState(config(false)).fractionable).toBeFalse());

  it('normaliza el id y envía fractionable=true', () => {
    const state = inventoryBaseFormState(config(false));
    state.fractionable = true;
    expect(baseUnitRequest(state)).toEqual({
      unitId: 8,
      stock: 18.7,
      minimumStock: 2,
      fractionable: true,
      variantStockManaged: false,
    });
  });

  it('conserva fractionable=true al volver a cargar', () => {
    const reopened = inventoryBaseFormState(config(true));
    expect(reopened.fractionable).toBeTrue();
  });
});

describe('generación masiva de variantes', () => {
  const color: any = { id: 1, name: 'Color' }, talle: any = { id: 2, name: 'Talle' };
  const values: any = { 1: [{ id: 11, attribute: color, value: 'Negro' }, { id: 12, attribute: color, value: 'Blanco' }], 2: [{ id: 21, attribute: talle, value: '38' }, { id: 22, attribute: talle, value: '39' }, { id: 23, attribute: talle, value: '40' }] };
  it('genera 2 colores por 3 talles', () => expect(bulkVariantDrafts([color, talle], values, { 1: [11, 12], 2: [21, 22, 23] }, [])).toHaveSize(6));
  it('excluye combinaciones existentes incluso inactivas', () => expect(bulkVariantDrafts([color, talle], values, { 1: [11, 12], 2: [21, 22, 23] }, [{ attributes: { Color: 'Negro', Talle: '38' }, active: false } as any])).toHaveSize(5));
  it('acepta stock cero y rechaza sku o barcode repetidos', () => {
    const drafts: any[] = [{ sku: '001', barcode: '0001', stock: 0 }, { sku: '001', barcode: '0001', stock: 2 }];
    expect(bulkDraftErrors(drafts)).toEqual(['', 'SKU repetido en la previsualización']);
  });
});
