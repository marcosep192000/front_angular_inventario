export interface Supplier {
    id?: number;
  name: string;
  cuit: string; 
  contact: string;
  address: string;
  phone: string;
  email: string;
}

export interface SupplierDeletionImpact {
  providerId: number;
  providerName: string;
  associatedProducts: number;
  exclusiveProducts: number;
  sharedProducts: number;
  purchaseInvoices: number;
  operation: 'BAJA_LOGICA';
}

