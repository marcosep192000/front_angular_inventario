import { DetallesVentasCajaComponent } from '../detalles-ventas-caja/detalles-ventas-caja.component';
import { CashClosingComponent } from './cash-closing.component';

describe('CashClosingComponent ventas facturadas', () => {
  it('consulta la sesión de Caja que está visible, sin resolver un punto ambiguo', () => {
    const dialog = jasmine.createSpyObj('MatDialog', ['open']);
    const component = Object.create(CashClosingComponent.prototype) as CashClosingComponent;
    (component as any).dialog = dialog;
    component.caja = { id: 146 } as any;

    component.mostrarVentasFacturadas();

    expect(dialog.open).toHaveBeenCalledWith(DetallesVentasCajaComponent,
      jasmine.objectContaining({ data: { cajaId: 146 } }));
  });
});
