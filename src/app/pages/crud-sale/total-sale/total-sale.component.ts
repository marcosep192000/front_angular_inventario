import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ToastrService } from 'ngx-toastr';
import { Client } from '../../../interfaces/Client';
import { ClientService } from '../../../services/client.service';
import { FormClientComponent } from '../../crud-client/form-client/form-client.component';

import { MedioPago, PagoTicketRequest } from '../../../interfaces/pago-ticket';
import { compareMoneyCents, moneyCentsToApi, subtractMoneyCents, sumMoneyCents, toMoneyCents } from '../../../shared/utils/money';
import { SaldoInsuficienteDialogComponent } from './saldo-insuficiente-dialog.component';

interface TotalSaleData {
  client: number;
  clienteNombre?: string;
  totalPrice: number;
  tipoDocumento: string;
  cuentaCorriente?: { habilitada: boolean; disponible: number };
}

@Component({
  selector: 'app-total-sale',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
  ],
  templateUrl: './total-sale.component.html',
  styleUrl: './total-sale.component.css',
})
export class TotalSaleComponent implements OnInit {
  readonly mediosPago: { valor: MedioPago; etiqueta: string }[] = [
    { valor: 'EFECTIVO', etiqueta: 'Efectivo' },
    { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
    { valor: 'DEBITO', etiqueta: 'Tarjeta de débito' },
    { valor: 'CREDITO', etiqueta: 'Tarjeta de crédito' },
    { valor: 'MERCADO_PAGO', etiqueta: 'Mercado Pago' },
    { valor: 'CHEQUE', etiqueta: 'Cheque' },
    { valor: 'CUENTA_CORRIENTE', etiqueta: 'Cuenta corriente' },
    { valor: 'OTRO', etiqueta: 'Otro' },
  ];

  pagos: PagoTicketRequest[] = [];
  private pagoAutomaticoEditado = false;
  responsablesCheque: Client[] = [];

  constructor(
    @Inject(MAT_DIALOG_DATA) public readonly data: TotalSaleData,
    private readonly dialogRef: MatDialogRef<TotalSaleComponent>,
    private readonly dialog: MatDialog,
    private readonly toastr: ToastrService,
    private readonly clientService?: ClientService,
  ) {}

  ngOnInit(): void {
    this.pagos = [{ medioPago: 'EFECTIVO', monto: moneyCentsToApi(this.totalVentaCentavos), referencia: null }];
    this.cargarResponsablesCheque();
  }

  get totalVenta(): number {
    return moneyCentsToApi(this.totalVentaCentavos);
  }

  get totalIngresado(): number {
    const total = this.totalIngresadoCentavos;
    return total === null ? 0 : moneyCentsToApi(total);
  }

  get restante(): number {
    const restante = this.restanteCentavos;
    return restante === null ? 0 : moneyCentsToApi(restante);
  }

  get totalCuentaCorriente(): number {
    const total = this.totalCuentaCorrienteCentavos;
    return total === null ? 0 : moneyCentsToApi(total);
  }

  get saldoCuentaCorriente(): number { return moneyCentsToApi(this.saldoCuentaCorrienteCentavos); }

  get cuentaCorrienteInvalida(): boolean {
    const total = this.totalCuentaCorrienteCentavos;
    return total === null || (total > 0n && (!this.data.cuentaCorriente?.habilitada || compareMoneyCents(total, this.saldoCuentaCorrienteCentavos) > 0));
  }

  get puedeConfirmar(): boolean {
    const restante = this.restanteCentavos;
    return this.pagos.length > 0 &&
      this.pagos.every(pago => (toMoneyCents(pago.monto) ?? 0n) > 0n) &&
      restante === 0n &&
      !this.pagos.some(pago => pago.medioPago === 'CHEQUE' && this.chequeInvalido(pago));
  }

  get tienePagosCheque(): boolean {
    return this.pagos.some((pago) => pago.medioPago === 'CHEQUE');
  }

  agregarPago(): void {
    const restante = this.restanteCentavos;
    this.pagos = [
      ...this.pagos,
      { medioPago: 'EFECTIVO', monto: moneyCentsToApi(restante !== null && restante > 0n ? restante : 0n), referencia: null },
    ];
  }
  prepararCheque(pago: PagoTicketRequest): void { if (pago.medioPago === 'CHEQUE' && !pago.datosCheque) pago.datosCheque = { banco:'', numeroCheque:'', titularCheque:'', documentoEmisor:null, responsableReclamoId:null, importe:pago.monto, fechaEmision:'', fechaCobro:'' }; }
  chequeInvalido(pago: PagoTicketRequest): boolean { const c=pago.datosCheque; return !c || !c.banco.trim() || !c.numeroCheque.trim() || !c.titularCheque.trim() || !c.documentoEmisor?.trim() || !c.responsableReclamoId || (toMoneyCents(c.importe) ?? 0n) <= 0n || toMoneyCents(c.importe)!==toMoneyCents(pago.monto) || !c.fechaEmision || !c.fechaCobro || c.fechaCobro < c.fechaEmision; }
  crearResponsableCheque(): void { this.dialog.open(FormClientComponent, { disableClose: true, autoFocus: true, hasBackdrop: true, data: { tipo: 'createClient' } }).afterClosed().subscribe((cliente?: Client) => { if (!cliente) return; this.cargarResponsablesCheque(cliente.id); }); }

  eliminarPago(index: number): void {
    if (this.pagos.length <= 1) {
      this.toastr.info('Debe quedar al menos un medio de pago.');
      return;
    }

    this.pagos = this.pagos.filter((_, currentIndex) => currentIndex !== index);
  }

  requiereReferencia(medio: MedioPago): boolean {
    return ['TRANSFERENCIA', 'DEBITO', 'CREDITO', 'MERCADO_PAGO', 'CHEQUE'].includes(medio);
  }

  confirmar(): void {
    if (!this.puedeConfirmar) {
      this.toastr.error('La suma de los pagos debe coincidir exactamente con el total de la venta.');
      return;
    }

    if (this.cuentaCorrienteInvalida) { this.mostrarSaldoInsuficiente(); return; }

    const pagos = this.pagos.map(pago => ({
      medioPago: pago.medioPago,
      monto: moneyCentsToApi(toMoneyCents(pago.monto)!),
      referencia: pago.referencia?.trim() || null,
      datosCheque: pago.datosCheque || null,
    }));

    this.dialogRef.close({ pagos, totalPrice: this.totalVenta, pagoAutomatico: !this.pagoAutomaticoEditado && pagos.length === 1 });
  }

  marcarPagoAutomaticoEditado(): void { this.pagoAutomaticoEditado = true; }

  cancelar(): void {
    this.dialogRef.close();
  }

  private mostrarSaldoInsuficiente(): void {
    this.dialog.open(SaldoInsuficienteDialogComponent, { width: '480px', maxWidth: '94vw', autoFocus: false, data: { cliente: this.data.clienteNombre || 'el cliente seleccionado', disponible: this.saldoCuentaCorriente, solicitado: this.totalCuentaCorriente, sinCuenta: !this.data.cuentaCorriente?.habilitada } });
  }
  private cargarResponsablesCheque(seleccionarId?: number): void { this.clientService?.getClients().subscribe({ next: (clientes) => { this.responsablesCheque = clientes.filter((cliente) => !this.esConsumidorFinal(cliente)); if (seleccionarId && this.responsablesCheque.some((cliente) => cliente.id === seleccionarId)) this.pagos.filter((pago) => pago.medioPago === 'CHEQUE').forEach((pago) => { if (pago.datosCheque) pago.datosCheque.responsableReclamoId = seleccionarId; }); }, error: () => this.toastr.error('No se pudieron cargar los responsables de cheque.') }); }
  private esConsumidorFinal(cliente: Client): boolean { return String(cliente.cuit ?? '').replace(/\D/g, '') === '0' || cliente.condicionIva === 'CONSUMIDOR_FINAL'; }

  private get totalVentaCentavos(): bigint {
    return toMoneyCents(this.data.totalPrice) ?? 0n;
  }

  private get totalIngresadoCentavos(): bigint | null {
    const importes = this.pagos.map(pago => toMoneyCents(pago.monto));
    return importes.some((importe): importe is null => importe === null) ? null : sumMoneyCents(importes as bigint[]);
  }

  private get restanteCentavos(): bigint | null {
    const ingresado = this.totalIngresadoCentavos;
    return ingresado === null ? null : subtractMoneyCents(this.totalVentaCentavos, ingresado);
  }

  private get totalCuentaCorrienteCentavos(): bigint | null {
    const importes = this.pagos.filter(pago => pago.medioPago === 'CUENTA_CORRIENTE').map(pago => toMoneyCents(pago.monto));
    return importes.some((importe): importe is null => importe === null) ? null : sumMoneyCents(importes as bigint[]);
  }

  private get saldoCuentaCorrienteCentavos(): bigint {
    const saldo = toMoneyCents(this.data.cuentaCorriente?.disponible);
    return saldo !== null && saldo > 0n ? saldo : 0n;
  }
}
