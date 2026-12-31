export interface Marca {
  id: number;
  marca: string;
}

export interface ProductItemSale {
  barCode: string;
  id: number;
  name: string;
  description: string;
  price: number;
  availableStock: number;
  minimumStock: number;
  variantStockManaged?: boolean;
  fractionable?: boolean;
  /** @deprecated Compatibility only. */
  stock?: number;
  /** @deprecated Compatibility only. */
  stockMin?: number;
  iva: number;
  tipoIva?: import('./tipo-iva').TipoIva;
  salePrice: number;
  marca: Marca;
  quantity: number;
  precioTotal: number;
  totalStock: number;
  variantStock?: number;
  presentationId?: number | null;
  inputUnitId?: number | null;
  variantId?: number | null;
  baseQuantity?: number;
  displayQuantity?: string;
  cartKey?: string;
  variantLabel?: string;
  advancedSale?: boolean;
  conversionFactor?: number;
  /** Commercial quantity shown in the cart when the base unit is length. */
  cartQuantity?: number;
  cartUnitSymbol?: string;
  tipoLinea?: 'PRODUCTO' | 'SERVICIO';
  descuentoTipo?: 'PORCENTAJE' | 'IMPORTE_FIJO' | null;
  descuentoValor?: number | null;
  promotionActive?: boolean;
  promotionDiscountType?: 'PORCENTAJE' | 'IMPORTE_FIJO' | null;
  promotionDiscountValue?: number | null;
  promotionStartsOn?: string | null;
  promotionEndsOn?: string | null;
  promotionDescription?: string | null;
  promotionCashOnly?: boolean;
  promotionScope?: 'PRODUCTO_COMPLETO' | 'PRESENTACION_ESPECIFICA' | null;
  promotionPresentationId?: number | null;
  promotionVariantId?: number | null;
  compositePromotionRequestId?: number | null;
  compositePromotionName?: string | null;
  compositePromotionAvailability?: number | null;
  compositePromotionCashOnly?: boolean;
  /** Cantidad de componentes que el backend expandirá al cotizar esta línea. */
  compositePromotionComponentCount?: number;
}
