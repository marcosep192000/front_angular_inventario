import { ProductItemBuy } from '../../../../interfaces/ProductItemBuy';
import { DescuentoDetalleProveedor } from '../../../../interfaces/descuento-detalle-proveedor';
import { ProductPresentation } from '../../../../interfaces/inventory';

export interface LineaFactura extends ProductItemBuy { precioIncluyeIva?: boolean; }

export const opcionesIva = [
    { porcentaje: 0, tipo: 'IVA_0', etiqueta: 'No gravado / Exento (0%)' },
    { porcentaje: 2.5, tipo: 'IVA_2_5', etiqueta: 'IVA 2,5%' },
    { porcentaje: 5, tipo: 'IVA_5', etiqueta: 'IVA 5%' },
    { porcentaje: 10.5, tipo: 'IVA_10_5', etiqueta: 'IVA 10,5%' },
    { porcentaje: 21, tipo: 'IVA_21', etiqueta: 'IVA 21%' },
    { porcentaje: 27, tipo: 'IVA_27', etiqueta: 'IVA 27%' },
  ];

export function redondear(valor: number, decimales = 2): number {
  const factor = Math.pow(10, decimales);
  return Math.round((Number(valor) + Number.EPSILON) * factor) / factor;
}

export function descuentoValido(valor: number): boolean {
  return Number.isFinite(valor) && valor > 0 && valor <= 100;
}

export function presentacionesCompra(items: ProductPresentation[]) {
  return items.filter(p => p.active && p.purchaseEnabled);
}

export function cantidadBase(cantidad: number, factor?: number) {
  return redondear(cantidad * (Number(factor) || 1), 6);
}

export function descuentoDetectado(esperado: number, neto: number) {
  if (!(esperado > 0) || !(neto >= 0) || neto >= esperado) return null;
  return redondear(((esperado - neto) / esperado) * 100);
}

export function calcularLinea(precio: number, cantidad: number, iva: number,
  incluyeIva: boolean, descuentos: DescuentoDetalleProveedor[]) {
  const listaNeta = incluyeIva && iva > 0 ? precio / (1 + iva / 100) : precio;
  let neto = listaNeta;
  for (const d of [...descuentos].sort((a, b) => a.orden - b.orden)) {
    neto -= neto * (Number(d.porcentaje) || 0) / 100;
  }
  const precioNeto = redondear(Math.max(neto, 0), 4);
  return {
    precioNeto, ...importesDesdeNeto(precioNeto, cantidad, iva),
    descuentoTotal: redondear((listaNeta - neto) * cantidad)
  };
}

// El comprobante calcula el IVA sobre el subtotal redondeado. Trabajar en
// centavos evita perder medio centavo al pasar de 17,955 a 17,96.
export function importesDesdeNeto(precioNeto: number, cantidad: number, iva: number) {
  const subtotalCentavos = Math.round(redondear(precioNeto * cantidad) * 100);
  const ivaCentavos = Math.round(subtotalCentavos * iva / 100);
  return {
    subtotalNeto: subtotalCentavos / 100,
    importeIva: ivaCentavos / 100,
    precioTotal: (subtotalCentavos + ivaCentavos) / 100
  };
}
