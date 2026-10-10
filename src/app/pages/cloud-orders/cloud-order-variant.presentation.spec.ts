import { formatVariantAttributes, variantRequiresReview } from './cloud-orders.component';

describe('Cloud order variant presentation', () => {
  it('renders attributes from the historical snapshot generically', () => {
    expect(formatVariantAttributes('{"COLOR":"rojo","TALLE":"xl"}')).toBe('COLOR: rojo · TALLE: xl');
  });
  it('renders every historical attribute without hardcoded names', () => {
    expect(formatVariantAttributes('{"MATERIAL":"cuero","MEDIDA":"39"}')).toBe('MATERIAL: cuero · MEDIDA: 39');
  });
  it('does not render a line for a simple product', () => {
    expect(formatVariantAttributes(undefined)).toBe('');
  });
  it('flags an unresolved external variant for review', () => {
    expect(variantRequiresReview({ externalVariantId: '25', resolvedVariantId: undefined })).toBeTrue();
  });
  it('does not flag a resolved variant', () => {
    expect(variantRequiresReview({ externalVariantId: '25', resolvedVariantId: 25 })).toBeFalse();
  });
});
