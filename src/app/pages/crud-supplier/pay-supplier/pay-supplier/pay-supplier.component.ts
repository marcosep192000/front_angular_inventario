import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit, Optional } from '@angular/core';
import { finalize, forkJoin, Observable } from 'rxjs';
import {
  VerPagosFacturaComponent
} from './ver-pagos-factura/ver-pagos-factura.component';
import { ReporteChequesProveedorComponent } from './reporte-cheques-proveedor/reporte-cheques-proveedor.component';
import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';

import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';

import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { ToastrModule, ToastrService } from 'ngx-toastr';

import { Supplier } from '../../../../interfaces/supplier';
import { BancoService, ChequeTercero, CuentaBancaria, Chequera, ChequeraNumero } from '../../../../services/banco.service';

import { ChequeProveedor } from '../../../../interfaces/cheque-proveedor';

import {
  FacturaCuentaCorriente,
  CuentaCorrienteProveedor,
} from '../../../../interfaces/cuenta-corriente-proveedor';

import { FacturasProveedor } from '../../../../interfaces/facturasProveedor';

import { SupplierPaymentService } from '../../../../services/supplier-payment.service';
import { ChequeProveedorEstadoRequest } from '../../../../services/supplier-payment.service';
import { ChequeAccionDialogComponent, AccionCheque, ConfirmacionPagoProveedor } from './cheque-accion-dialog/cheque-accion-dialog.component';

import { SupplierService } from '../../../../services/supplier.service';
import { environments } from '../../../../../environments/environments';

import { VerDetalleFacturaComponent } from './ver-detalle-factura/ver-detalle-factura.component';
import { SupplierCreditApplicationDialogComponent } from './supplier-credit-application-dialog.component';
import { SupplierReturnDialogComponent } from './supplier-return-dialog.component';
import { SupplierCreditApplicationHistory, SupplierCreditBalance, SupplierReturn, SupplierReturnableDetail } from '../../../../interfaces/supplier-return';
import { TokenService } from '../../../../services/token.service';

// =========================================================
// REQUEST PAGO
// =========================================================

interface PagoContadoRequest {
  formaDePago: string;

  medioPago: string;

  monto: number;

  proveedor: number;

  facturaCompra: number;

  descripcion: string;

  // -------------------------------------------------------
  // CHEQUE
  // -------------------------------------------------------

  numeroCheque?: string;

  banco?: string;

  titular?: string;

  quienEntrego?: string;

  nombreEntrega?: string;

  fechaEmision?: string;

  fechaCobro?: string;

  observacionCheque?: string;
  origenCheque?: 'PROPIO' | 'TERCERO' | 'NO_DETERMINADO';
  cuentaBancariaId?: number;
  chequeraId?: number;
  chequeTerceroId?: number;
  requestId?: string;
}

interface CreditInvoiceGroup {
  invoiceProviderId: number;
  invoiceNumber: string;
  credits: SupplierCreditBalance[];
  generatedAmount: number;
  appliedAmount: number;
  availableAmount: number;
}

interface CreditTargetInvoice {
  facturaId: number;
  numeroFactura: string;
  saldo: number;
  condicion: 'CONTADO' | 'CTA_CTE';
}

// =========================================================
// COMPONENTE
// =========================================================

@Component({
  selector: 'app-pay-supplier',

  standalone: true,

  imports: [
    CommonModule,

    FormsModule,

    ReactiveFormsModule,

    MatDialogModule,

    MatButtonModule,

    MatFormFieldModule,

    MatInputModule,

    MatSelectModule,

    MatIconModule,

    MatTabsModule,

    MatTableModule,

    MatProgressSpinnerModule,

    MatTooltipModule,
    MatExpansionModule,
    MatSnackBarModule,

    ToastrModule,
  ],

  templateUrl: './pay-supplier.component.html',

  styleUrl: './pay-supplier.component.css',
})
export class PaySupplierComponent implements OnInit {
  // =========================================================
  // PROVEEDOR
  // =========================================================

  supplier: Supplier | null = null;

  proveedorId = 0;

  // =========================================================
  // FACTURAS
  // =========================================================

  facturas: FacturasProveedor[] = [];

  facturasCuentaCorriente: FacturaCuentaCorriente[] = [];

  facturaSeleccionada: FacturasProveedor | FacturaCuentaCorriente | null = null;

  // =========================================================
  // CUENTA CORRIENTE
  // =========================================================

  cuentaCorriente: CuentaCorrienteProveedor | null = null;
  creditosProveedor: SupplierCreditBalance[] = [];
  aplicacionesCredito: Record<number, SupplierCreditApplicationHistory[]> = {};
  devolucionesProveedor: SupplierReturn[] = [];
  facturasConDevolucionesConfirmadas = new Set<number>();
  gruposCreditoPorFactura: CreditInvoiceGroup[] = [];
  resumenCreditosProveedor: Pick<CreditInvoiceGroup,'generatedAmount'|'appliedAmount'|'availableAmount'> = { generatedAmount: 0, appliedAmount: 0, availableAmount: 0 };

  // =========================================================
  // CHEQUES
  // =========================================================

  cheques: ChequeProveedor[] = [];
  private readonly chequesEnProceso = new Set<number>();

  // =========================================================
  // FORMULARIO DE PAGO
  // =========================================================

  formPago!: FormGroup;

  mostrarFormularioPago = false;

  mostrarDatosCheque = false;

  procesandoPago = false;
  confirmandoPago = false;
  cuentasCheque: CuentaBancaria[]=[]; chequerasCheque: Chequera[]=[]; siguienteCheque=''; chequeraPago?:Chequera; numerosChequera:ChequeraNumero[]=[]; readonly emisionChequePropioHabilitada=environments.ownSupplierCheckDevelopmentEnabled===true;
  chequesTercerosDisponibles: ChequeTercero[]=[];
  chequeTerceroSeleccionado?: ChequeTercero;
  cargandoChequesTerceros=false;
  advertenciaChequeTercero='';
  esChequeTercero=false;
  readonly chequesTercerosExcedidos=new Set<number>();

  // =========================================================
  // ESTADOS
  // =========================================================

  loadingFacturas = false;

  loadingCuenta = false;

  loadingCheques = false;

  errorFacturas = false;

  errorCuenta = false;

  errorCheques = false;

  // =========================================================
  // TAB
  // =========================================================

  tabSeleccionada = 0;

  // =========================================================
  // DIALOG
  // IMPORTANTE:
  // PUBLIC porque el template lo utiliza
  // =========================================================

  public readonly dialogRef: MatDialogRef<PaySupplierComponent> | null;

  // =========================================================
  // COLUMNAS FACTURAS
  // =========================================================

  columnasFacturas = [
    'numero',

    'fecha',

    'tipo',

    'total',

    'pagado',

    'credito',

    'saldo',

    'estado',

    'acciones',
  ];

  // =========================================================
  // COLUMNAS CHEQUES
  // =========================================================

  columnasCheques = [
    'numero',

    'banco',

    'titular',

    'monto',

    'emision',

    'cobro',

    'estado',

    'acciones',
  ];

  // =========================================================
  // CONSTRUCTOR
  // =========================================================

  constructor(
    private supplierPaymentService: SupplierPaymentService,

    private supplierService: SupplierService,
    private bancoService: BancoService,

    private fb: FormBuilder,

    private toastr: ToastrService,
    private snackBar: MatSnackBar,

    private dialog: MatDialog,
    private token: TokenService,

    @Optional()
    @Inject(MAT_DIALOG_DATA)
    public data: any,

    @Optional()
    dialogRef: MatDialogRef<PaySupplierComponent> | null,
  ) {
    this.dialogRef = dialogRef;
  }

  // =========================================================
  // INIT
  // =========================================================

  ngOnInit(): void {
    console.log('========== PAY SUPPLIER ==========');

    console.log('Datos recibidos:', this.data);

    this.inicializarFormulario();

    this.obtenerProveedor();
  }
  get puedeGestionarCreditos(): boolean { const roles=this.token.getAuthorities(); return roles.includes('ADMIN')||roles.includes('ROLE_ADMIN')||this.token.hasPermission('PROVEEDORES_CREDITOS_GESTIONAR'); }
  get puedeRegistrarDevoluciones(): boolean { const roles=this.token.getAuthorities(); return roles.includes('ADMIN')||roles.includes('ROLE_ADMIN')||this.token.hasPermission('PROVEEDORES_DEVOLUCIONES_REGISTRAR'); }
  registrarDevolucionFactura(factura: FacturasProveedor | FacturaCuentaCorriente): void { const invoiceId=this.obtenerIdFactura(factura); if(!invoiceId||!this.proveedorId)return; forkJoin({lines:this.supplierPaymentService.getReturnableDetails(invoiceId),facturas:this.supplierPaymentService.getAllFacturasProveedor(this.proveedorId)}).subscribe({next:({lines,facturas})=>{if(!this.hayCantidadesDevolvibles(lines)){this.mostrarSinProductosDevolvibles();return;}const facturaActual=(facturas||[]).find(item=>item.id===invoiceId);if(!facturaActual||facturaActual.deudaNetaPendiente==null){this.toastr.error('No se pudo determinar la deuda neta actual de la factura.');return;}this.abrirDevolucion(invoiceId,lines,Number(facturaActual.deudaNetaPendiente));},error:()=>this.toastr.error('No se pudieron consultar las líneas devolvibles o la deuda neta actual.')}); }
  private abrirDevolucion(invoiceId:number, lines:SupplierReturnableDetail[], deudaNetaPendiente:number): void { this.dialog.open(SupplierReturnDialogComponent,{width:'760px',maxWidth:'95vw',maxHeight:'92vh',disableClose:true,data:{invoiceId,providerId:this.proveedorId,returnableDetails:lines,deudaNetaPendiente}}).afterClosed().subscribe(r=>{if(r?.saved){this.cargarFacturas();this.cargarCuentaCorriente();this.cargarCreditosProveedor();this.cargarDevolucionesConfirmadas();}}); }
  private hayCantidadesDevolvibles(lines: SupplierReturnableDetail[]): boolean { return (lines || []).some(line => Number(line.availableQuantity) > 0); }
  private mostrarSinProductosDevolvibles(): void { this.snackBar.open('No hay productos disponibles para devolver. Toda la mercadería de esta factura ya fue devuelta.', 'Cerrar', { duration: 6000 }); }
  cargarCreditosProveedor(): void { if(!this.proveedorId)return; this.supplierPaymentService.getSupplierCredits(this.proveedorId).subscribe({next:credits=>{this.creditosProveedor=Array.isArray(credits)?credits:[];this.recalcularGruposCredito();this.aplicacionesCredito={};this.creditosProveedor.forEach(c=>this.supplierPaymentService.getSupplierCreditApplications(c.supplierReturnId).subscribe({next:a=>this.aplicacionesCredito[c.supplierReturnId]=Array.isArray(a)?a:[],error:error=>console.error('Error cargando historial de crédito:',error)}));},error:error=>{console.error('Error cargando créditos a favor:',error);this.creditosProveedor=[];this.aplicacionesCredito={};this.recalcularGruposCredito();}}); }
  cargarDevolucionesConfirmadas(): void { if(!this.proveedorId)return; this.supplierPaymentService.getSupplierReturns(this.proveedorId).subscribe({next:(returns: SupplierReturn[])=>{this.devolucionesProveedor=returns||[];this.facturasConDevolucionesConfirmadas=new Set(this.devolucionesProveedor.filter(item=>item.status==='CONFIRMED').map(item=>item.invoiceProviderId));},error:()=>{this.devolucionesProveedor=[];this.facturasConDevolucionesConfirmadas=new Set();}}); }
  tieneDevolucionesConfirmadas(factura: FacturasProveedor | FacturaCuentaCorriente): boolean { return this.facturasConDevolucionesConfirmadas.has(this.obtenerIdFactura(factura)); }
  aplicarCredito(credit:SupplierCreditBalance):void { const invoices=this.facturasElegiblesParaCredito(); if(!invoices.length){this.toastr.info('No hay facturas con deuda neta pendiente.');return;} this.dialog.open(SupplierCreditApplicationDialogComponent,{width:'440px',maxWidth:'94vw',disableClose:true,data:{credit,invoices}}).afterClosed().subscribe(r=>{if(r?.saved){this.cargarCreditosProveedor();this.cargarCuentaCorriente();this.cargarFacturas();}}); }
  private facturasElegiblesParaCredito(): CreditTargetInvoice[] { const destino=new Map<number,CreditTargetInvoice>(); this.facturas.forEach(factura=>this.agregarFacturaElegible(destino,factura.id,factura.idInvoice,Number(factura.deudaNetaPendiente??0),'CONTADO',factura.estadoCancelacion)); this.facturasCuentaCorriente.forEach(factura=>this.agregarFacturaElegible(destino,factura.facturaId,factura.numeroFactura,Number(factura.deudaNetaPendiente??factura.saldo??0),'CTA_CTE',factura.estadoCancelacion??factura.estado)); return [...destino.values()]; }
  private agregarFacturaElegible(destino: Map<number,CreditTargetInvoice>, facturaId:number, numeroFactura:string, saldo:number, condicion:'CONTADO'|'CTA_CTE', estado?:string): void { if(!facturaId||!Number.isFinite(saldo)||saldo<=0||String(estado??'').toUpperCase()==='ANULADA'||destino.has(facturaId))return; destino.set(facturaId,{facturaId,numeroFactura,saldo,condicion}); }
  private recalcularGruposCredito(): void { const groups=new Map<number,CreditInvoiceGroup>();for(const credit of this.creditosProveedor){let group=groups.get(credit.invoiceProviderId);if(!group){group={invoiceProviderId:credit.invoiceProviderId,invoiceNumber:this.numeroFacturaCredito(credit.invoiceProviderId),credits:[],generatedAmount:0,appliedAmount:0,availableAmount:0};groups.set(credit.invoiceProviderId,group);}group.credits.push(credit);group.generatedAmount+=Number(credit.generatedAmount)||0;group.appliedAmount+=Number(credit.appliedAmount)||0;group.availableAmount+=Number(credit.availableAmount)||0;}this.gruposCreditoPorFactura=[...groups.values()];this.resumenCreditosProveedor=this.gruposCreditoPorFactura.reduce((total,group)=>({generatedAmount:total.generatedAmount+group.generatedAmount,appliedAmount:total.appliedAmount+group.appliedAmount,availableAmount:total.availableAmount+group.availableAmount}),{generatedAmount:0,appliedAmount:0,availableAmount:0}); }
  politicaCredito(credit: SupplierCreditBalance): string { return this.devolucionesProveedor.find(item=>item.id===credit.supplierReturnId)?.creditApplicationPolicy==='DEJAR_DISPONIBLE'?'Dejar disponible':'Aplicar a origen'; }
  private numeroFacturaCredito(invoiceProviderId:number): string { const factura=this.facturas.find(item=>item.id===invoiceProviderId);if(factura)return factura.idInvoice;const facturasCuenta=Array.isArray(this.cuentaCorriente?.facturas)?this.cuentaCorriente!.facturas:[];return facturasCuenta.find(item=>item.facturaId===invoiceProviderId)?.numeroFactura||`#${invoiceProviderId}`; }



  // =========================================================
// VER HISTORIAL DE PAGOS
// =========================================================

verPagosFactura(
  factura: FacturasProveedor | FacturaCuentaCorriente
): void {

  const facturaId =
    this.obtenerIdFactura(factura);

  if (!facturaId) {

    this.toastr.error(
      'La factura no tiene un ID válido.'
    );

    return;
  }

  this.dialog.open(
    VerPagosFacturaComponent,
    {
      width: '1050px',

      maxWidth: '95vw',

      maxHeight: '90vh',

      autoFocus: false,

      data: {
        facturaId,
        factura
      }
    }
  );
}

  // =========================================================
  // OBTENER PROVEEDOR
  // =========================================================

  private obtenerProveedor(): void {
    const id =
      this.data?.proveedorId ??
      this.data?.supplierId ??
      this.data?.id ??
      this.data?.supplier?.id;

    if (!id) {
      console.error('No se recibió ID de proveedor.');

      this.toastr.error('No se pudo identificar el proveedor.');

      return;
    }

    this.proveedorId = Number(id);

    this.supplier = this.data?.supplier ?? null;

    if (!this.supplier) {
      this.supplierService.findById(this.proveedorId).subscribe({
        next: (supplier: Supplier) => {
          this.supplier = supplier;

          this.cargarDatosProveedor();
        },

        error: (error) => {
          console.error('Error obteniendo proveedor:', error);

          this.cargarDatosProveedor();
        },
      });
    } else {
      this.cargarDatosProveedor();
    }
  }

  // =========================================================
  // TIPO DE CUENTA
  // =========================================================

  esFacturaContado(factura: FacturasProveedor | any): boolean {
    const tipo = String(factura?.tipoDeCuentaEnum ?? factura?.tipoCuenta ?? '')
      .trim()
      .toUpperCase();

    return tipo === '' || tipo === 'CONTADO';
  }

  esFacturaCuentaCorriente(
    factura: FacturasProveedor | FacturaCuentaCorriente | any,
  ): boolean {
    const tipo = String(factura?.tipoDeCuentaEnum ?? factura?.tipoCuenta ?? '')
      .trim()
      .toUpperCase();

    return (
      tipo === 'CTA_CTE' ||
      tipo === 'CUENTA_CORRIENTE' ||
      tipo === 'CUENTA CORRIENTE'
    );
  }

  // =========================================================
  // CARGAR DATOS DEL PROVEEDOR
  // =========================================================

  private cargarDatosProveedor(): void {
    this.cargarFacturas();

    this.cargarCuentaCorriente();
    this.cargarCreditosProveedor();
    this.cargarDevolucionesConfirmadas();

    this.cargarCheques();
  }

  // =========================================================
  // FACTURAS
  // =========================================================

  cargarFacturas(): void {
    if (!this.proveedorId) {
      return;
    }

    this.loadingFacturas = true;

    this.errorFacturas = false;

    this.supplierPaymentService
      .getAllFacturasProveedor(this.proveedorId)
      .subscribe({
        next: (facturas: FacturasProveedor[]) => {
          const todasLasFacturas = Array.isArray(facturas) ? facturas : [];

          // FACTURAS: solamente CONTADO.
          // CTA_CTE se administra en Cuenta Corriente.
          this.facturas = todasLasFacturas.filter((factura) =>
            this.esFacturaContado(factura),
          );
          this.recalcularGruposCredito();

          console.log('Facturas proveedor:', this.facturas);

          this.loadingFacturas = false;
        },

        error: (error) => {
          console.error('Error cargando facturas:', error);

          this.facturas = [];
          this.recalcularGruposCredito();

          this.loadingFacturas = false;

          this.errorFacturas = true;
        },
      });
  }

  // =========================================================
  // CUENTA CORRIENTE
  // =========================================================

  cargarCuentaCorriente(): void {
    if (!this.proveedorId) {
      return;
    }

    this.loadingCuenta = true;

    this.errorCuenta = false;

    this.supplierPaymentService
      .getCuentaCorrienteProveedor(this.proveedorId)
      .subscribe({
        next: (cuenta: CuentaCorrienteProveedor) => {
          this.cuentaCorriente = cuenta;

          console.log('Cuenta corriente:', cuenta);

          this.procesarCuentaCorriente();

          this.loadingCuenta = false;
        },

        error: (error) => {
          console.error('Error cuenta corriente:', error);

          this.cuentaCorriente = null;

          this.facturasCuentaCorriente = [];

          this.loadingCuenta = false;

          this.errorCuenta = true;
        },
      });
  }

  // =========================================================
  // PROCESAR CUENTA CORRIENTE
  // =========================================================

  private procesarCuentaCorriente(): void {
    if (!this.cuentaCorriente) {
      return;
    }

    this.facturasCuentaCorriente = Array.isArray(this.cuentaCorriente.facturas)
      ? this.cuentaCorriente.facturas
      : [];
    this.recalcularGruposCredito();
  }

  get resumenFinancieroDisponible(): boolean {
    return !!this.cuentaCorriente && !this.loadingCuenta && !this.errorCuenta;
  }

  get saldoPendienteProveedorDisponible(): boolean {
    return this.resumenFinancieroDisponible && !this.loadingFacturas && !this.errorFacturas;
  }

  get saldoPendienteProveedor(): number {
    const saldoContado = this.facturas.reduce(
      (total, factura) => total + Number(factura.deudaNetaPendiente ?? 0),
      0,
    );

    return saldoContado + Number(this.cuentaCorriente?.saldoPendiente ?? 0);
  }

  get estadoResumenFinanciero(): string {
    return this.loadingCuenta ? 'Cargando…' : 'No disponible';
  }

  // =========================================================
  // CUENTA CORRIENTE POR FECHA
  // =========================================================

  cargarCuentaPorFecha(desde: string, hasta: string): void {
    if (!this.proveedorId) {
      return;
    }

    this.loadingCuenta = true;

    this.supplierPaymentService
      .getCuentaCorrienteProveedorPorFecha(
        this.proveedorId,

        desde,

        hasta,
      )
      .subscribe({
        next: (cuenta: CuentaCorrienteProveedor) => {
          this.cuentaCorriente = cuenta;

          this.procesarCuentaCorriente();

          this.loadingCuenta = false;
        },

        error: (error) => {
          console.error('Error cuenta corriente por fecha:', error);

          this.loadingCuenta = false;
        },
      });
  }

  // =========================================================
  // CHEQUES
  // =========================================================

  cargarCheques(): void {
    if (!this.proveedorId) {
      return;
    }

    this.loadingCheques = true;

    this.errorCheques = false;

    this.supplierPaymentService
      .getChequesPendientesProveedor(this.proveedorId)
      .subscribe({
        next: (cheques: ChequeProveedor[]) => {
          this.cheques = Array.isArray(cheques) ? cheques : [];

          console.log('Cheques:', this.cheques);

          this.loadingCheques = false;
        },

        error: (error) => {
          console.error('Error cargando cheques:', error);

          this.cheques = [];

          this.loadingCheques = false;

          this.errorCheques = true;
        },
      });
  }

  verReporteCheques(): void {
    if (!this.proveedorId) {
      this.toastr.error('No se pudo identificar el proveedor.');

      return;
    }

    this.dialog.open(ReporteChequesProveedorComponent, {
      width: '1200px',
      maxWidth: '96vw',
      maxHeight: '92vh',
      autoFocus: false,
      panelClass: 'reporte-cheques-dialog',
      data: {
        proveedorId: this.proveedorId,
        proveedorNombre: this.supplier?.name ?? 'Proveedor',
      },
    });
  }

  // =========================================================
  // VER DETALLE DE FACTURA
  // =========================================================

  verDetalleFactura(factura: FacturasProveedor | FacturaCuentaCorriente): void {
    const facturaId = this.obtenerIdFactura(factura);

    if (!facturaId) {
      this.toastr.error('La factura no tiene un ID válido.');

      return;
    }

    this.dialog.open(VerDetalleFacturaComponent, {
      width: '1100px',

      maxWidth: '95vw',

      maxHeight: '90vh',

      autoFocus: false,

      panelClass: 'detalle-factura-dialog',

      data: {
        factura,

        facturaId,

        updateSupplier: facturaId,
        providerId: this.proveedorId,
      },
    });
  }

  // =========================================================
  // SELECCIONAR FACTURA PARA PAGAR
  // =========================================================

  pagarFactura(factura: FacturasProveedor): void {
    const facturaId = this.obtenerIdFactura(factura);

    if (!facturaId) {
      this.toastr.error('No se pudo identificar la factura.');

      return;
    }

    const saldo = this.obtenerSaldoFacturaEnCentavos(factura);

    if (saldo === null || saldo <= 0n) {
      this.toastr.info('Esta factura ya está pagada.');

      return;
    }

    this.facturaSeleccionada = factura;

    this.mostrarFormularioPago = true;

    this.formPago.patchValue({
      facturaCompra: facturaId,

      proveedor: this.proveedorId,

      monto: this.montoParaInput(saldo),

      medioPago: 'EFECTIVO',
      requestId: this.nuevoRequestId(),
    });

    this.mostrarDatosCheque = false;
     this.actualizarChequesTercerosExcedidos();

    this.tabSeleccionada = 0;

    window.setTimeout(() => {
      const elemento = document.getElementById('formulario-pago-proveedor');

      elemento?.scrollIntoView({
        behavior: 'smooth',

        block: 'start',
      });
    });
  }

  // =========================================================
  // PAGAR FACTURA DE CUENTA CORRIENTE
  // =========================================================

  pagarFacturaCuentaCorriente(factura: FacturaCuentaCorriente): void {
    const facturaId = this.obtenerIdFactura(factura);

    if (!facturaId) {
      this.toastr.error('No se pudo identificar la factura.');

      return;
    }

    const saldo = this.obtenerSaldoFacturaEnCentavos(factura);

    if (saldo === null || saldo <= 0n) {
      this.toastr.info('Esta factura ya está pagada.');

      return;
    }

    this.facturaSeleccionada = factura;

    this.mostrarFormularioPago = true;

    // La factura ya es CTA_CTE.
    // Al pagarla solamente elegimos el medio de pago.
    this.formPago.patchValue({
      facturaCompra: facturaId,

      proveedor: this.proveedorId,

      monto: this.montoParaInput(saldo),

      medioPago: 'EFECTIVO',
      requestId: this.nuevoRequestId(),
    });

    this.mostrarDatosCheque = false;
     this.actualizarChequesTercerosExcedidos();

    this.tabSeleccionada = 1;

    window.setTimeout(() => {
      document.getElementById('formulario-pago-proveedor')?.scrollIntoView({
        behavior: 'smooth',

        block: 'start',
      });
    });
  }

  // =========================================================
  // FORMULARIO
  // =========================================================

  private inicializarFormulario(): void {
    this.formPago = this.fb.group({
      medioPago: ['EFECTIVO', Validators.required],

      monto: [0, [Validators.required, Validators.min(0.01)]],

      proveedor: [0, Validators.required],

      facturaCompra: [0, Validators.required],

      descripcion: [''],

      numeroCheque: [''],

      banco: [''],

      titular: [''],

      quienEntrego: [''],

      nombreEntrega: [''],

      fechaEmision: [''],

      fechaCobro: [''],

      observacionCheque: [''],
      origenCheque: ['PROPIO'],
      cuentaBancariaId: [null],
      chequeraId: [null],
       chequeTerceroId: [null],
       requestId: [''],
    }, { validators: (grupo) => {
      const emision = grupo.get('fechaEmision')?.value;
      const cobro = grupo.get('fechaCobro')?.value;
      return emision && cobro && emision > cobro ? { fechaChequeInvalida: true } : null;
    }});

    this.formPago.get('medioPago')?.valueChanges.subscribe((medio) => {
      this.mostrarDatosCheque = medio === 'CHEQUE';
       this.actualizarModoChequeTercero();
      this.configurarValidacionesCheque();
    });
     this.formPago.get('origenCheque')?.valueChanges.subscribe(() => this.actualizarModoChequeTercero());
     this.formPago.get('chequeTerceroId')?.valueChanges.subscribe(id => this.seleccionarChequeTercero(Number(id)));
    this.bancoService.cuentas().subscribe({next:x=>this.cuentasCheque=x.filter(c=>c.activo),error:()=>this.toastr.error('No se pudieron cargar las cuentas bancarias.')});
    this.formPago.get('cuentaBancariaId')?.valueChanges.subscribe(id=>{this.chequerasCheque=[];this.chequeraPago=undefined;this.numerosChequera=[];this.siguienteCheque='';this.formPago.patchValue({chequeraId:null,numeroCheque:''},{emitEvent:false});if(id)this.bancoService.chequeras(+id).subscribe({next:x=>this.chequerasCheque=x.filter(c=>c.activa),error:()=>this.toastr.error('No se pudieron cargar las chequeras.')});this.configurarValidacionesCheque();});
    this.formPago.get('chequeraId')?.valueChanges.subscribe(id=>{this.chequeraPago=this.chequerasCheque.find(c=>c.id===+id);this.numerosChequera=[];this.siguienteCheque='';this.formPago.patchValue({numeroCheque:''},{emitEvent:false});if(id){this.bancoService.siguienteChequera(+id).subscribe({next:x=>{this.siguienteCheque=x.numero;this.formPago.patchValue({numeroCheque:x.numero});},error:()=>this.toastr.error('No se pudo consultar el próximo número.')});this.bancoService.historialChequera(+id).subscribe({next:x=>this.numerosChequera=x,error:()=>this.toastr.error('No se pudo validar la numeración.')});}this.configurarValidacionesCheque();});

    this.configurarValidacionesCheque();
    this.formPago.get('cuentaBancariaId')?.valueChanges.subscribe(id => {
      const cuenta = this.cuentasCheque.find(item => item.id === Number(id));
      this.formPago.patchValue({
        banco: cuenta?.banco ?? '',
        titular: cuenta?.titular ?? '',
      }, { emitEvent: false });
    });
  }

  // =========================================================
  // VALIDACIONES CHEQUE
  // =========================================================

  private configurarValidacionesCheque(): void {
    const campos = [
      'numeroCheque',

      'banco',

      'titular',

      'quienEntrego',

      'nombreEntrega',

      'fechaEmision',

      'fechaCobro',
    ];

     const esCheque = this.formPago?.get('medioPago')?.value === 'CHEQUE';
     const esTercero = esCheque && this.esChequeTercero;

    campos.forEach((campo) => {
      const control = this.formPago.get(campo);

      if (!control) {
        return;
      }

       if (esCheque && !esTercero) {
        control.setValidators([Validators.required]);
      } else {
        control.clearValidators();
      }

      control.updateValueAndValidity({
        emitEvent: false,
      });
    });
    ['cuentaBancariaId','chequeraId'].forEach(campo=>{const control=this.formPago.get(campo);if(!control)return;if(esCheque&&this.formPago.get('origenCheque')?.value==='PROPIO')control.setValidators([Validators.required]);else control.clearValidators();control.updateValueAndValidity({emitEvent:false});});
     const tercero=this.formPago.get('chequeTerceroId');
     if(tercero){if(esTercero)tercero.setValidators([Validators.required]);else tercero.clearValidators();tercero.updateValueAndValidity({emitEvent:false});}
  }

  private actualizarModoChequeTercero(): void {
    this.esChequeTercero=this.formPago.get('medioPago')?.value==='CHEQUE'&&this.formPago.get('origenCheque')?.value==='TERCERO';
    if(this.esChequeTercero){
      this.cargarChequesTerceros();
      this.formPago.patchValue({cuentaBancariaId:null,chequeraId:null,numeroCheque:'',banco:'',titular:'',quienEntrego:'',nombreEntrega:'',fechaEmision:'',fechaCobro:'',observacionCheque:''},{emitEvent:false});
    }else{
      this.chequeTerceroSeleccionado=undefined;
      this.advertenciaChequeTercero='';
      this.formPago.get('monto')?.enable({emitEvent:false});
      this.formPago.patchValue({chequeTerceroId:null},{emitEvent:false});
    }
    this.configurarValidacionesCheque();
  }

  private cargarChequesTerceros(): void {
    if(this.cargandoChequesTerceros)return;
    this.cargandoChequesTerceros=true;
    this.bancoService.chequesTerceros().subscribe({next:cheques=>{this.chequesTercerosDisponibles=cheques.filter(cheque=>cheque.estado==='DISPONIBLE');this.actualizarChequesTercerosExcedidos();this.cargandoChequesTerceros=false;},error:()=>{this.cargandoChequesTerceros=false;this.toastr.error('No se pudo cargar la cartera de cheques de terceros.');}});
  }

  private actualizarChequesTercerosExcedidos(): void {
    this.chequesTercerosExcedidos.clear();
    const saldo=this.facturaSeleccionada?this.obtenerSaldoFacturaEnCentavos(this.facturaSeleccionada):null;
    if(saldo===null)return;
    this.chequesTercerosDisponibles.forEach(cheque=>{const importe=this.aCentavos(cheque.monto);if(importe===null||importe>saldo)this.chequesTercerosExcedidos.add(cheque.id);});
  }

  private seleccionarChequeTercero(id: number): void {
    if(!this.esChequeTercero)return;
    const cheque=this.chequesTercerosDisponibles.find(item=>item.id===id);
    this.chequeTerceroSeleccionado=cheque;
    this.advertenciaChequeTercero='';
    if(!cheque)return;
    if(this.chequesTercerosExcedidos.has(cheque.id)){this.advertenciaChequeTercero='El importe completo del cheque supera la deuda neta de esta factura.';this.formPago.patchValue({chequeTerceroId:null},{emitEvent:false});this.chequeTerceroSeleccionado=undefined;return;}
    const importe=this.aCentavos(cheque.monto);
    if(importe===null){this.advertenciaChequeTercero='El importe del cheque no es valido.';return;}
    this.formPago.patchValue({monto:this.montoParaInput(importe),requestId:this.nuevoRequestId()},{emitEvent:false});
    this.formPago.get('monto')?.disable({emitEvent:false});
  }

  private nuevoRequestId(): string {
    return typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function'?crypto.randomUUID():`supplier-payment-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  // =========================================================
  // REGISTRAR PAGO
  // =========================================================

  registrarPago(): void {
    if (this.procesandoPago || this.confirmandoPago) {
      return;
    }
    if(this.formPago.get('medioPago')?.value==='CHEQUE'&&this.formPago.get('origenCheque')?.value==='PROPIO'){
      const numero=String(this.formPago.get('numeroCheque')?.value||'').trim(),c=this.chequeraPago;
      if(!c||!/^\d+$/.test(numero)||numero.length!==c.numeroInicial.length||BigInt(numero)<BigInt(c.numeroInicial)||BigInt(numero)>BigInt(c.numeroFinal)||this.numerosChequera.some(n=>n.numero===numero&&!n.liberadoEn)){this.toastr.error('El número de cheque debe estar disponible y dentro del rango de la chequera.');return;}
      if(!this.emisionChequePropioHabilitada){this.toastr.warning('La emisión de cheques propios permanece protegida hasta completar la validación financiera.');return;}
    }
    if(this.esChequeTercero&&!this.chequeTerceroSeleccionado){this.toastr.error('Selecciona un cheque de tercero disponible.');return;}
    if (this.formPago.invalid) {
      this.formPago.markAllAsTouched();

      this.toastr.error('Completá los datos obligatorios del pago.');

      return;
    }

    if (!this.facturaSeleccionada) {
      this.toastr.error('Seleccioná una factura.');

      return;
    }

    const request = this.construirRequestPago();

    if (this.formPago.get('medioPago')?.value === 'CHEQUE' && this.formPago.get('origenCheque')?.value === 'PROPIO') {
      this.bancoService.siguienteChequera(this.chequeraPago!.id).subscribe({
        next: ({ numero }) => {
          this.siguienteCheque = numero;
          this.abrirConfirmacionPago(request, numero);
        },
        error: () => this.toastr.error('No se pudo validar el próximo número de cheque.'),
      });
      return;
    }

    this.abrirConfirmacionPago(request);
  }

  private abrirConfirmacionPago(request: PagoContadoRequest, numeroChequeEsperado?: string): void {
    const confirmacion = this.construirConfirmacionPago(numeroChequeEsperado);
    if (!confirmacion) {
      return;
    }

    this.confirmandoPago = true;
    this.dialog.open(ChequeAccionDialogComponent, {
      width: '560px',
      maxWidth: '94vw',
      autoFocus: false,
      disableClose: true,
      data: { pagoProveedor: confirmacion },
    }).afterClosed().subscribe(confirmado => {
      this.confirmandoPago = false;
      if (confirmado !== true || this.procesandoPago) {
        return;
      }
      this.enviarPago(request);
    });
  }

  private enviarPago(request: PagoContadoRequest): void {
    this.procesandoPago = true;
    this.supplierPaymentService.registrarPagoProveedor(request).subscribe({
      next: () => {
        this.procesandoPago = false;
        this.toastr.success('Pago registrado correctamente.');
        this.cancelarPago();
        this.cargarFacturas();
        this.cargarCuentaCorriente();
        this.cargarCheques();
         this.cargarChequesTerceros();
      },
      error: (error) => {
        this.procesandoPago = false;
        console.error('Error registrando pago:', error);
        this.toastr.error(error?.error?.message ?? 'No fue posible registrar el pago.');
      },
    });
  }

  private construirConfirmacionPago(numeroChequeEsperado?: string): ConfirmacionPagoProveedor | null {
    if (!this.facturaSeleccionada) {
      return null;
    }

    const totalFactura = this.obtenerTotalFacturaEnCentavos(this.facturaSeleccionada);
    const saldoAnterior = this.obtenerSaldoFacturaEnCentavos(this.facturaSeleccionada);
    const importe = this.aCentavos(this.formPago.get('monto')?.value);

    if (totalFactura === null || saldoAnterior === null || importe === null || importe <= 0n) {
      this.toastr.error('El importe del pago no es válido.');
      return null;
    }

    if (importe > saldoAnterior) {
      this.toastr.error(`El importe supera el saldo pendiente de $ ${this.formatearCentavos(saldoAnterior)}.`);
      return null;
    }

    const medioPago = String(this.formPago.get('medioPago')?.value ?? '');
    const chequePropio = medioPago === 'CHEQUE' && this.formPago.get('origenCheque')?.value === 'PROPIO';

    return {
      proveedor: this.supplier?.name ?? 'Proveedor',
      factura: this.obtenerNumeroFactura(this.facturaSeleccionada),
      medioPago: medioPago.replaceAll('_', ' '),
      totalFactura: this.formatearCentavos(totalFactura),
      saldoAnterior: this.formatearCentavos(saldoAnterior),
      importe: this.formatearCentavos(importe),
      saldoRestante: this.formatearCentavos(saldoAnterior - importe),
      esPagoTotal: importe === saldoAnterior,
      chequePropio,
      numeroChequeEsperado: chequePropio && numeroChequeEsperado && numeroChequeEsperado !== String(this.formPago.get('numeroCheque')?.value ?? '').trim()
        ? numeroChequeEsperado
        : undefined,
      numeroChequeSeleccionado: chequePropio ? String(this.formPago.get('numeroCheque')?.value ?? '').trim() : undefined,
    };
  }

  private obtenerTotalFacturaEnCentavos(factura: FacturasProveedor | FacturaCuentaCorriente): bigint | null {
    const valor = 'montoTotalDecimal' in factura && factura.montoTotalDecimal != null
      ? factura.montoTotalDecimal
      : 'montoTotal' in factura ? factura.montoTotal
      : 'total' in factura ? factura.total
      : null;
    return this.aCentavos(valor);
  }

  private obtenerSaldoFacturaEnCentavos(factura: FacturasProveedor | FacturaCuentaCorriente): bigint | null {
    if ('deudaNetaPendiente' in factura && factura.deudaNetaPendiente != null) {
      return this.aCentavos(factura.deudaNetaPendiente);
    }
    if ('saldoPendiente' in factura && factura.saldoPendiente != null) {
      return this.aCentavos(factura.saldoPendiente);
    }
    if ('saldo' in factura && factura.saldo != null) {
      return this.aCentavos(factura.saldo);
    }
    const total = this.obtenerTotalFacturaEnCentavos(factura);
    const pagado = this.aCentavos('totalPagado' in factura ? factura.totalPagado : 0);
    return total === null || pagado === null ? null : total - pagado;
  }

  private aCentavos(valor: unknown): bigint | null {
    const texto = String(valor ?? '').trim().replace(',', '.');
    const partes = /^(\d+)(?:\.(\d+))?$/.exec(texto);
    if (!partes) {
      return null;
    }
    const entero = BigInt(partes[1]);
    const fraccion = partes[2] ?? '';
    let centavos = BigInt(fraccion.slice(0, 2).padEnd(2, '0'));
    if (fraccion.length > 2 && fraccion[2] >= '5') {
      centavos += 1n;
    }
    return entero * 100n + centavos;
  }

  private montoParaInput(centavos: bigint): string {
    return `${centavos / 100n}.${(centavos % 100n).toString().padStart(2, '0')}`;
  }

  private montoParaRequest(valor: unknown): number {
    const centavos = this.aCentavos(valor);
    return centavos === null ? Number.NaN : Number(centavos) / 100;
  }

  private formatearCentavos(centavos: bigint): string {
    const entero = (centavos / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const decimales = (centavos % 100n).toString().padStart(2, '0');
    return `${entero},${decimales}`;
  }

  // =========================================================
  // CONSTRUIR REQUEST
  // =========================================================

  private construirRequestPago(): PagoContadoRequest {
    const value = this.formPago.getRawValue();

    const request: PagoContadoRequest = {
      formaDePago: 'CONTADO',

      medioPago: value.medioPago,

      monto: this.montoParaRequest(value.monto),

      proveedor: Number(value.proveedor),

      facturaCompra: Number(value.facturaCompra),

      descripcion: value.descripcion ?? '',
      requestId: String(value.requestId ?? ''),
    };

    // -------------------------------------------------------
    // DATOS DEL CHEQUE
    // -------------------------------------------------------

    if (value.medioPago === 'CHEQUE') {
      if(value.origenCheque==='TERCERO'){
        request.origenCheque='TERCERO';
        request.chequeTerceroId=Number(value.chequeTerceroId);
        return request;
      }
      request.numeroCheque = value.numeroCheque;

      request.banco = value.banco;

      request.titular = value.titular;

      request.quienEntrego = value.quienEntrego;

      request.nombreEntrega = value.nombreEntrega;

      request.fechaEmision = value.fechaEmision;

      request.fechaCobro = value.fechaCobro;

      request.observacionCheque = value.observacionCheque;
      request.origenCheque = value.origenCheque;
      request.cuentaBancariaId = value.cuentaBancariaId == null ? undefined : Number(value.cuentaBancariaId);
      request.chequeraId = value.chequeraId == null ? undefined : Number(value.chequeraId);
    }

    return request;
  }

  // =========================================================
  // CANCELAR PAGO
  // =========================================================

  cancelarPago(): void {
    this.facturaSeleccionada = null;

    this.mostrarFormularioPago = false;

    this.mostrarDatosCheque = false;

    this.formPago.reset({
      medioPago: 'EFECTIVO',

      monto: 0,

      proveedor: this.proveedorId,

      facturaCompra: 0,

      descripcion: '',

      numeroCheque: '',

      banco: '',

      titular: '',

      quienEntrego: '',

      nombreEntrega: '',

      fechaEmision: '',

      fechaCobro: '',

      observacionCheque: '',

      origenCheque: 'PROPIO',

      cuentaBancariaId: null,

      chequeraId: null,
      chequeTerceroId: null,
      requestId: '',
    });
  }

  // =========================================================
  // COBRAR CHEQUE
  // =========================================================

  cobrarCheque(cheque: ChequeProveedor): void {
    const id = this.obtenerIdCheque(cheque);
    const facturaId = this.obtenerNumero(cheque?.facturaId);

    if (!id) {
      this.toastr.error('El cheque no tiene un ID válido.');

      return;
    }

    if (!facturaId) {
      this.toastr.error('El cheque no tiene una factura asociada válida.');

      return;
    }

    if (this.chequeTieneCobroFuturo(cheque)) {
      this.toastr.info(`Este cheque podrá pagarse a partir del ${this.formatearFecha(cheque.fechaCobro)}.`);
      return;
    }
    this.abrirAccionCheque('PAGAR', cheque, () => this.supplierPaymentService.cobrarCheque(facturaId, id), 'Cheque pagado correctamente.');
  }

  rechazarCheque(cheque: ChequeProveedor): void {
    const id = this.obtenerIdCheque(cheque);
    const facturaId = this.obtenerNumero(cheque?.facturaId);
    if (!id || !facturaId) { this.toastr.error('El cheque no tiene una factura asociada válida.'); return; }
    this.abrirAccionCheque('RECHAZAR', cheque, (request) => this.supplierPaymentService.rechazarCheque(facturaId, id, request!), 'Cheque rechazado correctamente.');
  }

  anularCheque(cheque: ChequeProveedor): void {
    const id = this.obtenerIdCheque(cheque);
    const facturaId = this.obtenerNumero(cheque?.facturaId);
    if (!id || !facturaId) { this.toastr.error('El cheque no tiene una factura asociada válida.'); return; }
    this.abrirAccionCheque('ANULAR', cheque, (request) => this.supplierPaymentService.anularCheque(facturaId, id, request!), 'Cheque anulado correctamente.');
  }

  procesandoCheque(cheque: ChequeProveedor): boolean { return this.chequesEnProceso.has(this.obtenerIdCheque(cheque)); }
  chequeTieneCobroFuturo(cheque: ChequeProveedor): boolean { return !!cheque.fechaCobro && cheque.fechaCobro > this.fechaActual(); }
  formatearFecha(fecha: string): string { return fecha ? new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR') : '-'; }

  private abrirAccionCheque(
    accion: AccionCheque,
    cheque: ChequeProveedor,
    ejecutar: (request?: ChequeProveedorEstadoRequest) => Observable<unknown>,
    exito: string,
  ): void {
    const id = this.obtenerIdCheque(cheque);
    if (!id || this.chequesEnProceso.has(id)) return;
    this.dialog.open(ChequeAccionDialogComponent, { width: '560px', maxWidth: '94vw', disableClose: true, autoFocus: false, data: { accion, cheque } })
      .afterClosed().subscribe((request?: ChequeProveedorEstadoRequest | false | '') => {
        if (!request || typeof request !== 'object') return;
        this.chequesEnProceso.add(id);
        ejecutar(request).pipe(finalize(() => this.chequesEnProceso.delete(id))).subscribe({
      next: () => {
        this.toastr.success(exito);
        this.cargarCheques();
        this.cargarCuentaCorriente();
        this.cargarFacturas();
      },
      error: (error: any) => {
        console.error(`Error al ${accion.toLowerCase()} cheque:`, error);
        this.toastr.error(error?.error?.message ?? this.mensajeErrorAccion(accion));
      },
        });
      });
  }

  private mensajeErrorAccion(accion: AccionCheque): string {
    if (accion === 'RECHAZAR') return 'No fue posible rechazar el cheque.';
    if (accion === 'ANULAR') return 'No fue posible anular el cheque.';
    return 'No fue posible pagar el cheque.';
  }

  private fechaActual(): string { return new Date().toISOString().slice(0, 10); }






  // =========================================================pppppppppppppppppppppppppppppppppppppppppppppppp


// =========================================================
// NÚMERO DE FACTURA
// =========================================================




// =========================================================
// FECHA DE FACTURA
// =========================================================


// =========================================================
// TOTAL DE FACTURA
// =========================================================

obtenerTotalFactura(
  factura:
    | FacturasProveedor
    | FacturaCuentaCorriente
    | null
): number {

  if (!factura) {
    return 0;
  }

  if ('montoTotalDecimal' in factura && factura.montoTotalDecimal != null) {
    return Number(factura.montoTotalDecimal) || 0;
  }

  if ('montoTotal' in factura) {
    return Number(factura.montoTotal) || 0;
  }

  if ('total' in factura) {
    return Number(factura.total) || 0;
  }

  return 0;
}









  // =========================================================ppppppppppppppppppppppppppppppppppppppppppppppppp














// =========================================================
// FECHA DE FACTURA
// =========================================================

obtenerFechaFactura(
  factura:
    | FacturasProveedor
    | FacturaCuentaCorriente
    | null
): string | null {

  if (!factura) {
    return null;
  }

  if ('dateOfEntry' in factura) {
    return factura.dateOfEntry;
  }

  if ('fecha' in factura) {
    return factura.fecha;
  }

  return null;
}
  // =========================================================
  // UTILIDAD: NÚMERO
  // =========================================================

  obtenerNumero(valor: unknown): number {
    const numero = Number(valor);

    return Number.isFinite(numero) ? numero : 0;
  }
// =========================================================
// NÚMERO DE FACTURA
// =========================================================

obtenerNumeroFactura(
  factura:
    | FacturasProveedor
    | FacturaCuentaCorriente
    | null
): string {

  if (!factura) {
    return '-';
  }

  if ('idInvoice' in factura) {
    return factura.idInvoice || '-';
  }

  if ('numeroFactura' in factura) {
    return factura.numeroFactura || '-';
  }

  return '-';
}
  // =========================================================
  // ID FACTURA
  // =========================================================

  obtenerIdFactura(
    factura: FacturasProveedor | FacturaCuentaCorriente | any,
  ): number {
    if (!factura) {
      return 0;
    }

    // -------------------------------------------------------
    // FacturasProveedor
    // -------------------------------------------------------

    if (factura.id !== undefined && factura.id !== null) {
      return this.obtenerNumero(factura.id);
    }

    // -------------------------------------------------------
    // FacturaCuentaCorriente
    // -------------------------------------------------------

    if (factura.facturaId !== undefined && factura.facturaId !== null) {
      return this.obtenerNumero(factura.facturaId);
    }

    return this.obtenerNumero(factura.invoiceId);
  }

  // =========================================================
  // SALDO FACTURA
  // =========================================================

  obtenerSaldoFactura(
    factura: FacturasProveedor | FacturaCuentaCorriente | any,
  ): number {
    if (!factura) {
      return 0;
    }

    // -------------------------------------------------------
    // FacturasProveedor
    // -------------------------------------------------------

    const saldo = this.obtenerSaldoFacturaEnCentavos(factura);
    return saldo === null || saldo <= 0n ? 0 : Number(saldo) / 100;
  }

  // =========================================================
  // ESTADO FACTURA
  // =========================================================

  obtenerEstadoFactura(
    factura: FacturasProveedor | FacturaCuentaCorriente | any,
  ): string {
    if (factura?.estadoCancelacion) {
      return factura.estadoCancelacion;
    }

    if (factura?.estado) {
      return factura.estado;
    }

    if (factura?.payamentStatus === true) {
      return 'PAGADA';
    }

    const saldo = this.obtenerSaldoFactura(factura);

    const total = this.obtenerNumero(
      factura?.montoTotalDecimal ?? factura?.montoTotal ?? factura?.total ?? factura?.amount,
    );

    if (saldo <= 0) {
      return 'PAGADA';
    }

    if (saldo < total) {
      return 'PARCIAL';
    }

    return 'PENDIENTE';
  }

  // =========================================================
  // TIPO DE CUENTA
  // =========================================================

  obtenerTipoCuenta(
    factura: FacturasProveedor | FacturaCuentaCorriente | any,
  ): string {
    return factura?.tipoDeCuentaEnum ?? factura?.tipoCuenta ?? 'CONTADO';
  }

  // =========================================================
  // ID CHEQUE
  // =========================================================

  obtenerIdCheque(cheque: ChequeProveedor): number {
    return this.obtenerNumero(cheque?.id);
  }

  // =========================================================
  // CERRAR
  // =========================================================

  cerrar(): void {
    this.dialogRef?.close();
  }
}
