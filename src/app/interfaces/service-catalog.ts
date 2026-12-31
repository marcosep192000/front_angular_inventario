export type TipoIva = 'IVA_0'|'IVA_2_5'|'IVA_5'|'IVA_10_5'|'IVA_21'|'IVA_27'|'EXENTO'|'NO_GRAVADO'|'NO_ALCANZADO';
export interface ServiceCatalog { id:number; name:string; description?:string|null; habitualPrice:number; tipoIva:TipoIva; active:boolean; }
export interface ServiceCatalogRequest { name:string; description?:string|null; habitualPrice:number; tipoIva:TipoIva; }
