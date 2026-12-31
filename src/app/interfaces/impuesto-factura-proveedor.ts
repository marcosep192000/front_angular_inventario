export interface ImpuestoFacturaProveedor {

  tipo: string;

  descripcion: string | null;

  porcentaje: number | null;

  baseImponible?: number;

  importe?: number;

}
