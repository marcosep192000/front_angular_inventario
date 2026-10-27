import { ImptimirTicketComponent } from './imptimir-ticket.component';

describe('ImptimirTicketComponent', () => {
  it('does not open a blank window for an empty PDF blob', () => {
    const toast = jasmine.createSpyObj('ToastrService', ['error']);
    const component = new ImptimirTicketComponent(
      { tipo: 'VENTA', id: 7 },
      jasmine.createSpyObj('MatDialogRef', ['close']) as any,
      jasmine.createSpyObj('ComprobanteService', ['venta', 'caja']) as any,
      { get: () => ({ formato: 'TICKET_80', accion: 'PREGUNTAR' }), save: () => undefined } as any,
      toast,
    );
    const open = spyOn(window, 'open');

    (component as any).abrirImpresion(new Blob([], { type: 'application/pdf' }));

    expect(open).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('No se pudo generar el PDF del comprobante.');
  });
});
