export interface detalleCajaTipoContado{
id:number;
  fechaHora?: any;
	tipo: string;
	monto: number;
	descripcion?: any;
	numeroComprobante?: any;
	medioPago ?: any;categoriaMovimiento: string;
	referenciaPago?: string;
	observacion?: string;
	usuarioResponsableId?: number;
	usuarioResponsable?: string;
	turnoCajaId?: number;
}
