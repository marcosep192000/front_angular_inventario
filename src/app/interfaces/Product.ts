import { Category } from "./Category";
import { Marca } from "./marca";
import { Supplier } from "./supplier";
import { TipoIva } from './tipo-iva';
import { UnitOfMeasure } from './inventory';

export type PromotionDiscountType = 'PORCENTAJE' | 'IMPORTE_FIJO';

export interface Product {
  id?: number;
  marca: Marca;
  category: Category;
  provider: Supplier;
  name: string;
  price: Float32Array;
  availableStock: number;
  minimumStock: number;
  variantStockManaged?: boolean;
  fractionable?: boolean;
  /** @deprecated Compatibility only. */
  stock: number;
  baseUnit?: UnitOfMeasure | null;
  iva: number;
  stateIva: boolean;
  tipoIva?: TipoIva;
  /** @deprecated Compatibility only. */
  stockMin: number;
  image: string;
  expiration: number;
  salePrice: Float32Array;
  productUsefulness: Float32Array;
  barCode: string | null;
  status: boolean ;
  cloudPublished?: boolean;
  fechaUltimaActualizacion:string;
  promotionActive?: boolean;
  promotionDiscountType?: PromotionDiscountType | null;
  promotionDiscountValue?: number | null;
  promotionStartsOn?: string | null;
  promotionEndsOn?: string | null;
  promotionDescription?: string | null;
  promotionCashOnly?: boolean;
  promotionScope?: 'PRODUCTO_COMPLETO' | 'PRESENTACION_ESPECIFICA' | null;
  promotionPresentationId?: number | null;
  promotionVariantId?: number | null;
}
