import {
  BaseUnitRequest,
  ProductSaleConfiguration,
  ProductVariant,
  VariantAttribute,
  VariantAttributeValue,
} from '../../../interfaces/inventory';

export interface BulkVariantDraft {
  attributeValueIds: number[];
  attributes: Record<string, string>;
  sku: string;
  barcode: string;
  stock: number;
  salePrice: number | null;
  purchasePrice: number | null;
  error?: string;
}

export function bulkVariantDrafts(
  attributes: VariantAttribute[], values: Record<number, VariantAttributeValue[]>,
  selected: Record<number, number[]>, existing: ProductVariant[],
): BulkVariantDraft[] {
  const groups = attributes
    .map(attribute => (selected[attribute.id] || []).map(id => values[attribute.id]?.find(value => value.id === id)).filter(Boolean) as VariantAttributeValue[])
    .filter(group => group.length > 0);
  if (!groups.length || groups.length !== attributes.filter(attribute => (selected[attribute.id] || []).length > 0).length) return [];
  const combinations = groups.reduce<VariantAttributeValue[][]>((all, group) => all.flatMap(prefix => group.map(value => [...prefix, value])), [[]]);
  const existingKeys = new Set(existing.map(variant => attributeKey(variant.attributes)));
  return combinations.map(valuesForVariant => ({
    attributeValueIds: valuesForVariant.map(value => value.id),
    attributes: Object.fromEntries(valuesForVariant.map(value => [value.attribute.name, value.value])),
    sku: '', barcode: '', stock: 0, salePrice: null, purchasePrice: null,
  })).filter(draft => !existingKeys.has(attributeKey(draft.attributes)));
}

export function attributeKey(attributes: Record<string, string>): string {
  return Object.entries(attributes).sort(([left], [right]) => left.localeCompare(right)).map(([name, value]) => `${name}=${value}`).join('|');
}

export function bulkDraftErrors(drafts: BulkVariantDraft[]): string[] {
  const skus = new Set<string>(), barcodes = new Set<string>();
  return drafts.map(draft => {
    const sku = draft.sku.trim(), barcode = draft.barcode.trim();
    if (!sku) return 'SKU obligatorio';
    if (skus.has(sku.toLocaleLowerCase())) return 'SKU repetido en la previsualización';
    skus.add(sku.toLocaleLowerCase());
    if (barcode && barcodes.has(barcode.toLocaleLowerCase())) return 'Barcode repetido en la previsualización';
    if (barcode) barcodes.add(barcode.toLocaleLowerCase());
    if (!Number.isFinite(Number(draft.stock)) || Number(draft.stock) < 0) return 'Stock inválido';
    if (draft.salePrice != null && (!Number.isFinite(Number(draft.salePrice)) || Number(draft.salePrice) < 0)) return 'Precio de venta inválido';
    if (draft.purchasePrice != null && (!Number.isFinite(Number(draft.purchasePrice)) || Number(draft.purchasePrice) < 0)) return 'Precio de compra inválido';
    return '';
  });
}

export interface InventoryBaseFormState extends Omit<BaseUnitRequest, 'unitId' | 'stock'> {
  unitId: number | null;
  stockQuantity: number;
}

export function inventoryBaseFormState(
  config: ProductSaleConfiguration,
): InventoryBaseFormState {
  return {
    unitId: config.unit?.id != null ? Number(config.unit.id) : null,
    stockQuantity: config.availableStock,
    minimumStock: config.minimumStock,
    fractionable: config.fractionable === true,
    variantStockManaged: config.variantStockManaged === true,
  };
}

export function baseUnitRequest(
  state: InventoryBaseFormState,
): BaseUnitRequest | null {
  if (state.unitId == null) return null;
  return {
    unitId: Number(state.unitId),
    stock: Number(state.stockQuantity),
    minimumStock: Number(state.minimumStock),
    fractionable: state.fractionable === true,
    variantStockManaged: state.variantStockManaged === true,
  };
}
