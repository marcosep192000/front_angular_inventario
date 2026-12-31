import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ToastrService } from 'ngx-toastr';
import { TicketCtaCtePendienteCliente } from '../../../interfaces/TicketCtaCtePendienteCliente';
import { CobroCuentaCorrienteRequest, CobroCuentaCorrienteResponse, MedioPagoCobro, PagoCuentaCorrienteRequest } from '../../../interfaces/cobro-cuenta-corriente';
import { CtaCteService } from '../../../services/cta-cte.service';
import { ClientService } from '../../../services/client.service';
import { Client } from '../../../interfaces/Client';
import { FormClientComponent } from '../../crud-client/form-client/form-client.component';
import { compareMoneyCents, moneyCentsToApi, subtractMoneyCents, sumMoneyCents, toMoneyCents } from '../../../shared/utils/money';

@Component({ selector: 'app-pagos-cta-cte', standalone: true, imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatIconModule, MatInputModule, MatSelectModule, MatTableModule], templateUrl: './pagos-cta-cte.component.html', styleUrl: './pagos-cta-cte.component.css' })
export class PagosCtaCteComponent implements OnInit {
  readonly mediosPago: { value: MedioPagoCobro; label: string }[] = [
    { value: 'EFECTIVO', label: 'Efectivo' }, { value: 'TRANSFERENCIA', label: 'Transferencia' }, { value: 'DEBITO', label: 'Tarjeta de débito' }, { value: 'CREDITO', label: 'Tarjeta de crédito' }, { value: 'MERCADO_PAGO', label: 'Mercado Pago' }, { value: 'CHEQUE', label: 'Cheque' }, { value: 'OTRO', label: 'Otro' },
  ];
  readonly displayedColumns = ['fecha', 'tipo', 'total', 'saldo', 'accion'];
  facturas: TicketCtaCtePendienteCliente[] = [];
  pagos: PagoCuentaCorrienteRequest[] = [{ medioPago: 'EFECTIVO', monto: 0, referencia: null }];
  pagoActivo: PagoCuentaCorrienteRequest = this.pagos[0];
  montosAplicados: Record<number, number> = {};
  observacion = '';
  cargando = false;
  mostrandoHistorial = false;
  historial: CobroCuentaCorrienteResponse[] = [];
  responsablesCheque: Client[] = [];
  facturaSeleccionada: TicketCtaCtePendienteCliente | null = null;
  importeAsignacion: number | null = null;
  private intentoCobro?: { firma: string; requestId: string };
  filtroFactura = '';
  paginaFacturas = 0;
  readonly tamanioPaginaFacturas = 10;
  private readonly seleccionadas = new Map<PagoCuentaCorrienteRequest, Set<number>>();
  private readonly panelesAbiertos = new Set<PagoCuentaCorrienteRequest>();

  constructor(@Inject(MAT_DIALOG_DATA) public data: { idCliente: number }, private readonly dialogRef: MatDialogRef<PagosCtaCteComponent>, private readonly ctaCteService: CtaCteService, private readonly toastr: ToastrService, private readonly clientService: ClientService, private readonly dialog: MatDialog) {}
  ngOnInit(): void { this.cargarFacturas(); this.cargarResponsablesCheque(); }
  get aplicaciones() { return this.facturas.map((factura) => ({ ticketId: factura.id, centavos: toMoneyCents(this.montosAplicados[factura.id]) })).filter((aplicacion): aplicacion is { ticketId: number; centavos: bigint } => aplicacion.centavos !== null && aplicacion.centavos > 0n).map((aplicacion) => ({ ticketId: aplicacion.ticketId, monto: moneyCentsToApi(aplicacion.centavos) })); }
  get totalAplicado(): number { return moneyCentsToApi(this.totalAplicadoCentavos); }
  get totalPagos(): number { return moneyCentsToApi(this.totalPagosCentavos ?? 0n); }
  get diferencia(): number { const pagos = this.totalPagosCentavos; return pagos === null ? 0 : moneyCentsToApi(subtractMoneyCents(this.totalAplicadoCentavos, pagos)); }
  get importesCuadrados(): boolean { const pagos = this.totalPagosCentavos; return pagos !== null && compareMoneyCents(this.totalAplicadoCentavos, pagos) === 0; }
  etiquetaFactura(factura: TicketCtaCtePendienteCliente): string { return `${factura.tipo.replace('FACTURA_', 'Factura ')} N.º ${factura.id}`; }
  asignadoPorFactura(factura: TicketCtaCtePendienteCliente): number { return moneyCentsToApi(sumMoneyCents(this.pagos.map((pago) => toMoneyCents(pago.asignaciones?.find((asignacion) => asignacion.ticketId === factura.id)?.monto) ?? 0n))); }
  saldoRestanteFactura(factura: TicketCtaCtePendienteCliente): number { return moneyCentsToApi(subtractMoneyCents(toMoneyCents(factura.saldoPendiente) ?? 0n, toMoneyCents(this.asignadoPorFactura(factura)) ?? 0n)); }
  saldoDisponiblePara(pago: PagoCuentaCorrienteRequest, factura: TicketCtaCtePendienteCliente): number { const otros = sumMoneyCents(this.pagos.filter((otro) => otro !== pago).map((otro) => toMoneyCents(otro.asignaciones?.find((asignacion) => asignacion.ticketId === factura.id)?.monto) ?? 0n)); return moneyCentsToApi(subtractMoneyCents(toMoneyCents(factura.saldoPendiente) ?? 0n, otros)); }
  pendienteDistribuir(pago: PagoCuentaCorrienteRequest): number { return moneyCentsToApi(subtractMoneyCents(toMoneyCents(pago.monto) ?? 0n, toMoneyCents(this.asignadoPorMedio(pago)) ?? 0n)); }
  distribucionCompleta(pago: PagoCuentaCorrienteRequest): boolean { const monto = toMoneyCents(pago.monto) ?? 0n; return monto > 0n && compareMoneyCents(toMoneyCents(this.asignadoPorMedio(pago)) ?? 0n, monto) === 0; }
  panelAbierto(pago: PagoCuentaCorrienteRequest): boolean { return this.panelesAbiertos.has(pago); }
  alternarPanel(pago: PagoCuentaCorrienteRequest): void { this.panelesAbiertos.has(pago) ? this.panelesAbiertos.delete(pago) : this.panelesAbiertos.add(pago); }
  facturasSeleccionadas(pago: PagoCuentaCorrienteRequest): TicketCtaCtePendienteCliente[] { const ids = this.seleccionadas.get(pago) ?? new Set((pago.asignaciones || []).map(a => a.ticketId)); return this.facturas.filter(f => ids.has(f.id)); }
  facturasEncontradas(pago: PagoCuentaCorrienteRequest): TicketCtaCtePendienteCliente[] { const q = this.filtroFactura.trim().toLowerCase(); const ids = this.seleccionadas.get(pago) ?? new Set<number>(); return this.facturas.filter(f => !ids.has(f.id) && (!q || this.etiquetaFactura(f).toLowerCase().includes(q))).slice(this.paginaFacturas * this.tamanioPaginaFacturas, (this.paginaFacturas + 1) * this.tamanioPaginaFacturas); }
  get hayPaginaAnterior(): boolean { return this.paginaFacturas > 0; }
  get hayPaginaSiguiente(): boolean { const q = this.filtroFactura.trim().toLowerCase(); return this.facturas.filter(f => !q || this.etiquetaFactura(f).toLowerCase().includes(q)).length > (this.paginaFacturas + 1) * this.tamanioPaginaFacturas; }
  cambiarPagina(delta: number): void { this.paginaFacturas = Math.max(0, this.paginaFacturas + delta); }
  buscarFacturas(): void { this.paginaFacturas = 0; }
  cantidadFacturasAfectadas(): number { return new Set(this.pagos.flatMap(p => (p.asignaciones || []).filter(a => toMoneyCents(a.monto)! > 0n).map(a => a.ticketId))).size; }
  seleccionarFactura(pago: PagoCuentaCorrienteRequest, factura: TicketCtaCtePendienteCliente): void { const ids = this.seleccionadas.get(pago) ?? new Set((pago.asignaciones || []).map(a => a.ticketId)); ids.add(factura.id); this.seleccionadas.set(pago, ids); }
  quitarFactura(pago: PagoCuentaCorrienteRequest, factura: TicketCtaCtePendienteCliente): void { this.actualizarAsignacion(pago, factura, 0); this.seleccionadas.get(pago)?.delete(factura.id); }
  distribuirAutomaticamente(pago: PagoCuentaCorrienteRequest): void { let restante = toMoneyCents(pago.monto) ?? 0n; pago.asignaciones = []; const ids = new Set<number>(); for (const factura of [...this.facturas].sort((a, b) => String(a.fechaEmision).localeCompare(String(b.fechaEmision)))) { if (restante <= 0n) break; const ocupado = sumMoneyCents(this.pagos.filter(p => p !== pago).map(p => toMoneyCents(p.asignaciones?.find(a => a.ticketId === factura.id)?.monto) ?? 0n)); const disponible = subtractMoneyCents(toMoneyCents(factura.saldoPendiente) ?? 0n, ocupado); if (disponible <= 0n) continue; const monto = restante < disponible ? restante : disponible; pago.asignaciones.push({ ticketId: factura.id, monto: moneyCentsToApi(monto) }); ids.add(factura.id); restante = subtractMoneyCents(restante, monto); } this.seleccionadas.set(pago, ids); this.panelesAbiertos.add(pago); this.sincronizarMontosAplicados(); }
  get hayFacturaExcedida(): boolean { return this.facturas.some((factura) => compareMoneyCents(toMoneyCents(this.asignadoPorFactura(factura)) ?? 0n, toMoneyCents(factura.saldoPendiente) ?? 0n) > 0); }
  get puedeConfirmar(): boolean {
    return this.aplicaciones.length > 0 && this.pagos.length > 0 &&
      this.pagos.every((pago) => (toMoneyCents(pago.monto) ?? 0n) > 0n) &&
      this.importesCuadrados && !this.hayFacturaExcedida && !this.cargando &&
      this.pagos.every((pago) => (pago.asignaciones || []).every((asignacion) => (toMoneyCents(asignacion.monto) ?? 0n) > 0n) && this.distribucionCompleta(pago) && (pago.medioPago !== 'CHEQUE' || !this.chequeInvalido(pago)));
  }
  cargarFacturas(): void {
    this.cargando = true;
    this.ctaCteService.obtenerFacturasPendientes(this.data.idCliente).subscribe({ next: (facturas) => { this.facturas = facturas; this.montosAplicados = {}; this.cargando = false; }, error: () => { this.cargando = false; this.toastr.error('No se pudieron cargar las facturas pendientes.'); } });
  }
  actualizarAplicacion(factura: TicketCtaCtePendienteCliente, valor: number | string): void {
    const monto = toMoneyCents(valor); const saldo = toMoneyCents(factura.saldoPendiente);
    if (monto === null || saldo === null || monto < 0n) { this.montosAplicados[factura.id] = 0; this.toastr.warning('El importe debe tener como máximo dos decimales y no puede ser negativo.'); return; }
    if (compareMoneyCents(monto, saldo) > 0) { this.montosAplicados[factura.id] = moneyCentsToApi(saldo); this.toastr.warning('No se puede aplicar un importe mayor al saldo pendiente.'); return; }
    this.montosAplicados[factura.id] = moneyCentsToApi(monto);
  }
  aplicarSaldoCompleto(factura: TicketCtaCtePendienteCliente): void { const saldo = toMoneyCents(factura.saldoPendiente); this.montosAplicados[factura.id] = moneyCentsToApi(saldo ?? 0n); }
  agregarPago(): void { const pago = { medioPago: 'EFECTIVO' as MedioPagoCobro, monto: 0, referencia: null }; this.pagos.push(pago); this.pagoActivo = pago; }
  eliminarPago(indice: number): void { if (this.pagos.length > 1) { const eliminado = this.pagos[indice]; this.pagos.splice(indice, 1); if (this.pagoActivo === eliminado) this.pagoActivo = this.pagos[0]; this.sincronizarMontosAplicados(); } }
  activarMedio(pago: PagoCuentaCorrienteRequest): void { this.pagoActivo = pago; }
  prepararCheque(pago: PagoCuentaCorrienteRequest): void { if(pago.medioPago==='CHEQUE'&&!pago.datosCheque)pago.datosCheque={banco:'',numeroCheque:'',titularCheque:'',documentoEmisor:null,responsableReclamoId:null,importe:pago.monto,fechaEmision:'',fechaCobro:''}; }
  asignadoPorMedio(pago: PagoCuentaCorrienteRequest): number { return moneyCentsToApi(sumMoneyCents((pago.asignaciones || []).map(a => toMoneyCents(a.monto) || 0n))); }
  etiquetaFacturaPorId(id: number): string { const factura = this.facturas.find(f => f.id === id); return factura ? this.etiquetaFactura(factura) : `Factura N.º ${id}`; }
  agregarAsignacion(pago: PagoCuentaCorrienteRequest): void { if (!this.facturaSeleccionada) { this.toastr.warning('Seleccioná una factura pendiente.'); return; } this.actualizarAsignacion(pago, this.facturaSeleccionada, this.importeAsignacion ?? 0); this.pagoActivo = pago; this.facturaSeleccionada = null; this.importeAsignacion = null; }
  quitarAsignacion(pago: PagoCuentaCorrienteRequest, ticketId: number): void { const factura = this.facturas.find(f => f.id === ticketId); if (factura) { this.actualizarAsignacion(pago, factura, 0); this.pagoActivo = pago; } }
  usarSaldoPendiente(pago: PagoCuentaCorrienteRequest): void { if (!this.facturaSeleccionada) { this.toastr.warning('Seleccioná una factura pendiente.'); return; } this.importeAsignacion = this.saldoDisponiblePara(pago, this.facturaSeleccionada); this.pagoActivo = pago; }
  cobrarSaldo(factura: TicketCtaCtePendienteCliente): void { const disponible = toMoneyCents(this.saldoRestanteFactura(factura)) ?? 0n; if (disponible <= 0n) { this.toastr.warning('La factura ya está cubierta por las asignaciones actuales.'); return; } const actual = toMoneyCents(this.pagoActivo.asignaciones?.find((asignacion) => asignacion.ticketId === factura.id)?.monto) ?? 0n; this.actualizarAsignacion(this.pagoActivo, factura, moneyCentsToApi(actual + disponible)); }
  montoAsignado(pago: PagoCuentaCorrienteRequest, factura: TicketCtaCtePendienteCliente): number | null { return pago.asignaciones?.find((asignacion) => asignacion.ticketId === factura.id)?.monto ?? null; }
  get tienePagosCheque(): boolean { return this.pagos.some((pago) => pago.medioPago === 'CHEQUE'); }
  actualizarAsignacion(pago: PagoCuentaCorrienteRequest, factura: TicketCtaCtePendienteCliente, valor: number | string): void { const monto = toMoneyCents(valor); if (monto === null || monto < 0n) { this.toastr.warning('El importe debe tener como máximo dos decimales y no puede ser negativo.'); return; } const otras = this.pagos.filter((otro) => otro !== pago).reduce((total, otro) => total + (toMoneyCents(otro.asignaciones?.find((asignacion) => asignacion.ticketId === factura.id)?.monto) ?? 0n), 0n); if (monto + otras > (toMoneyCents(factura.saldoPendiente) ?? 0n)) { this.toastr.warning('La suma por factura supera su saldo pendiente.'); return; } pago.asignaciones = (pago.asignaciones || []).filter((asignacion) => asignacion.ticketId !== factura.id); if (monto > 0n) pago.asignaciones.push({ ticketId: factura.id, monto: moneyCentsToApi(monto) }); this.ajustarImporteMedio(pago); this.sincronizarMontosAplicados(); }
  chequeInvalido(pago: PagoCuentaCorrienteRequest): boolean { const c=pago.datosCheque; return !c||!c.banco.trim()||!c.numeroCheque.trim()||!c.titularCheque.trim()||!c.documentoEmisor?.trim()||!c.responsableReclamoId||(toMoneyCents(c.importe)??0n)<=0n||toMoneyCents(c.importe)!==toMoneyCents(pago.monto)||!c.fechaEmision||!c.fechaCobro||c.fechaCobro<c.fechaEmision; }
  crearResponsableCheque(): void { this.dialog.open(FormClientComponent,{disableClose:true,autoFocus:true,hasBackdrop:true,data:{tipo:'createClient'}}).afterClosed().subscribe((cliente?:Client)=>{if(cliente)this.cargarResponsablesCheque(cliente.id);}); }
  requiereReferencia(medio: MedioPagoCobro): boolean { return ['TRANSFERENCIA', 'DEBITO', 'CREDITO', 'MERCADO_PAGO', 'CHEQUE'].includes(medio); }
  confirmarCobro(): void {
    if (!this.puedeConfirmar) { this.toastr.warning('Los pagos y las aplicaciones deben tener el mismo total y montos mayores a cero.'); return; }
    const pagos = this.pagos.map((pago) => ({ ...pago, monto: moneyCentsToApi(toMoneyCents(pago.monto)!), referencia: pago.referencia?.trim() || null, asignaciones: (pago.asignaciones || []).map((asignacion) => ({ ...asignacion, monto: moneyCentsToApi(toMoneyCents(asignacion.monto)!)})) }));
    const aplicaciones = this.aplicaciones.map((aplicacion) => ({ ...aplicacion, monto: moneyCentsToApi(toMoneyCents(aplicacion.monto)!)}));
    const firma = JSON.stringify({ pagos, aplicaciones, observacion: this.observacion.trim() || null });
    if (!this.intentoCobro || this.intentoCobro.firma !== firma) this.intentoCobro = { firma, requestId: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}` };
    const payload: CobroCuentaCorrienteRequest = { pagos, aplicaciones, observacion: this.observacion.trim() || null, requestId: this.intentoCobro.requestId };
    this.cargando = true;
    this.ctaCteService.registrarCobro(this.data.idCliente, payload).subscribe({ next: (cobro) => { this.cargando = false; this.intentoCobro = undefined; this.toastr.success(`Cobro ${cobro.numeroComprobante} registrado correctamente.`); this.dialogRef.close(true); }, error: (error) => { this.cargando = false; this.toastr.error(error?.error?.error || 'No se pudo registrar el cobro.'); } });
  }
  verHistorial(): void {
    this.mostrandoHistorial = !this.mostrandoHistorial;
    if (!this.mostrandoHistorial || this.historial.length) return;
    this.ctaCteService.obtenerHistorialCobros(this.data.idCliente).subscribe({ next: (historial) => this.historial = historial, error: () => this.toastr.error('No se pudo cargar el historial de cobros.') });
  }
  cerrar(): void { this.dialogRef.close(false); }
  private cargarResponsablesCheque(seleccionarId?: number): void { this.clientService.getClients().subscribe({next:(clientes)=>{this.responsablesCheque=clientes.filter((cliente)=>!this.esConsumidorFinal(cliente));if(seleccionarId)this.pagos.filter((pago)=>pago.medioPago==='CHEQUE').forEach((pago)=>{if(pago.datosCheque)pago.datosCheque.responsableReclamoId=seleccionarId;});},error:()=>this.toastr.error('No se pudieron cargar los responsables de cheque.')}); }
  private esConsumidorFinal(cliente: Client): boolean { return String(cliente.cuit??'').replace(/\D/g,'')==='0'||cliente.condicionIva==='CONSUMIDOR_FINAL'; }
  private ajustarImporteMedio(pago: PagoCuentaCorrienteRequest): void { pago.monto = this.asignadoPorMedio(pago); if (pago.medioPago === 'CHEQUE' && pago.datosCheque) pago.datosCheque.importe = pago.monto; }
  private sincronizarMontosAplicados(): void { const montos: Record<number, number> = {}; this.pagos.forEach(pago => (pago.asignaciones || []).forEach(a => montos[a.ticketId] = moneyCentsToApi((toMoneyCents(montos[a.ticketId]) || 0n) + (toMoneyCents(a.monto) || 0n)))); this.montosAplicados = montos; }
  private get totalAplicadoCentavos(): bigint { return sumMoneyCents(this.aplicaciones.map((aplicacion) => toMoneyCents(aplicacion.monto)!)); }
  private get totalPagosCentavos(): bigint | null { const importes = this.pagos.map((pago) => toMoneyCents(pago.monto)); return importes.some((importe) => importe === null) ? null : sumMoneyCents(importes as bigint[]); }
}
