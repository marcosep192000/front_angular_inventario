import { effectiveCartStock, reservedBaseStock, canAddBaseStock } from '../sale-configuration/cart-stock.utils';
import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  QueryList,
  ViewChild,
  ViewChildren,
} from '@angular/core';

import { FormsModule, ReactiveFormsModule, FormBuilder } from '@angular/forms';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { MatOption } from '@angular/material/core';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatSelect } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

import { EMPTY, Subject, Subscription, of, firstValueFrom } from 'rxjs';

import {
  filter,
  debounceTime,
  switchMap,
  catchError,
} from 'rxjs/operators';

import { ToastrService } from 'ngx-toastr';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CompanyDocumentConfig } from '../../../config/company-document.config';
import { TicketService } from '../../../services/ticket.service';
import { AdministracionService } from '../../../services/administracion.service';
import {
  CondicionIvaEmpresa,
  Empresa,
} from '../../../interfaces/administracion';

import { ProductService } from '../../../services/product.service';
import { ProductItemSale } from '../../../interfaces/ProductItemSale';
import { Client } from '../../../interfaces/Client';

import { CommonSaleService } from '../../../services/common-sale.service';
import { CtaCteService } from '../../../services/cta-cte.service';
import { ClientService } from '../../../services/client.service';

import { TotalSaleComponent } from '../total-sale/total-sale.component';
import { SaldoInsuficienteDialogComponent } from '../total-sale/saldo-insuficiente-dialog.component';
import { ArcaService } from '../../../services/arca.service';
import { ArcaStatusResponse, ModoFacturacion } from '../../../interfaces/arca';
import { FiscalStatusComponent } from '../fiscal-status/fiscal-status.component';
import { ImptimirTicketComponent } from '../imprimir-ticket/imptimir-ticket/imptimir-ticket.component';
import { TokenService } from '../../../services/token.service';
import { arcaAvailable } from '../fiscal-status/fiscal-status.utils';
import { BillingModeDialogComponent } from '../billing-mode-dialog/billing-mode-dialog.component';
import { InventoryService } from '../../../services/inventory.service';
import { CajaService } from '../../../services/caja.service';
import { PuntoCaja } from '../../../interfaces/punto-caja';
import { InventorySaleSelection } from '../../../interfaces/inventory';
import { SaleConfigurationComponent } from '../sale-configuration/sale-configuration.component';
import {
  cartIdentity,
  formatVariantAttributes,
  isAdvancedProduct,
  saleDetailPayload,
} from '../sale-configuration/sale-configuration.utils';

import { registrarDeudaCtaCteCliente } from '../../../interfaces/registrarDeudaCtaCteCliente';

import { SaleCommon } from '../../../interfaces/sale-common';
import { PagoTicketRequest } from '../../../interfaces/pago-ticket';
import { compareMoneyCents, moneyCentsToApi, sumMoneyCents, toMoneyCents } from '../../../shared/utils/money';

import { SearchClientByDniComponent } from '../../crud-client/search-client-by-dni/search-client-by-dni.component';

import { IconComponent } from '../../../shared/dasboard/icon/icon.component';
import { ScannerConnectDialogComponent } from '../../../scanner/scanner-connect-dialog.component';
import { ScannerSession } from '../../../scanner/scanner.models';
import { ScannerService } from '../../../scanner/scanner.service';
import { ScannerWebSocketService } from '../../../scanner/scanner-websocket.service';

import {
  ConfirmDocumentComponent,
  ConfirmDocumentData,
  ConfirmDocumentAction,
} from '../confirm-document/confirm-document.component';
import { ServiceSaleDialogComponent, ServiceSaleDialogResult } from '../service-sale-dialog/service-sale-dialog.component';
import { DiscountSaleDialogComponent, SaleDiscount } from '../discount-sale-dialog/discount-sale-dialog.component';
import { CompositePromotion } from '../../../interfaces/composite-promotion';
import { CompositePromotionService } from '../../../services/composite-promotion.service';
import { PromotionSelectionDialogComponent } from '../promotion-selection-dialog/promotion-selection-dialog.component';
import { EnvasesService, Asociacion, Tipo } from '../../envases/envases.service';
import { SaleEnvasesDialogComponent } from './sale-envases-dialog.component';
import { EnvasesQuickDialogComponent } from './envases-quick-dialog.component';
import { EnvasesGuaranteeDialogComponent } from './envases-guarantee-dialog.component';

@Component({
  selector: 'app-new-sale',
  standalone: true,

  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,

    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatTooltipModule,

    IconComponent,

    MatOption,
    MatFormField,
    MatLabel,
    MatSelect,
  ],

  templateUrl: './new-sale.component.html',

  styleUrl: './new-sale.component.css',
})
export class NewSaleComponent implements OnInit, OnDestroy {
  saleDraftPending = false;
  saleDraftLoading = true;
  private saleDraftKey = '';
  private saleDraftTimer?: ReturnType<typeof setTimeout>;
  private saleDraftRestoring = false;
  private saleDraftSuppressed = false;
  get mostrarBorradorVenta(): boolean { return this.saleDraftPending && !!this.saleDraftKey; }
  @HostListener('input') @HostListener('change') onSaleDraftInput(): void { this.scheduleSaleDraft(); }
  @HostListener('window:beforeunload') beforeSaleUnload(): void { this.saveSaleDraft(); }
  private scheduleSaleDraft(): void { if (this.saleDraftPending || this.saleDraftLoading || this.saleDraftRestoring || this.saleDraftSuppressed) return; clearTimeout(this.saleDraftTimer); this.saleDraftTimer = setTimeout(() => this.saveSaleDraft(), 500); }
  private esBorradorVentaSignificativo(data: any): boolean { const c = data?.selectedClient; const cuit = String(c?.cuit ?? c?.cuitCuil ?? '').replace(/\D/g, ''); const consumidorFinal = !!c && ((/^0+$/.test(cuit) && cuit.length > 0) || c?.condicionIva === 'CONSUMIDOR_FINAL' || /consumidor\s*final/i.test(String(c.name ?? c.nombre ?? ''))); const trabajo = Array.isArray(data?.products) && data.products.length > 0 || !!String(data?.code || '').trim() || (!!c && !consumidorFinal); return trabajo || data?.modoFacturacion !== 'INTERNA' || data?.condicionVenta !== 'CONTADO' || data?.medioPago !== 'EFECTIVO' || (!!data?.tipoDocumento && data.tipoDocumento !== 'FACTURA_C' && !consumidorFinal && (!!c || !!String(data?.code || '').trim())); }
  private saveSaleDraft(): void { clearTimeout(this.saleDraftTimer); if (!this.saleDraftKey || this.saleDraftPending || this.saleDraftLoading || this.saleDraftRestoring || this.saleDraftSuppressed) return; const data = { selectedClient: this.selectedClient, tipoDocumento: this.tipoDocumento, modoFacturacion: this.modoFacturacion, condicionVenta: this.condicionVenta, medioPago: this.medioPago, products: this.products, code: this.code, puntoCajaId: this.puntoCajaId, saleCommon: this.saleCommon }; if (!this.esBorradorVentaSignificativo(data)) return; try { localStorage.setItem(this.saleDraftKey, JSON.stringify(data)); } catch { this.toastr.warning('No se pudo guardar el borrador de venta.'); } }
  continuarFacturaBorrador(): void { if (!this.saleDraftKey) return; try { const d = JSON.parse(localStorage.getItem(this.saleDraftKey) || 'null'); if (!d) return; this.saleDraftRestoring = true; this.selectedClient = d.selectedClient || null; this.tipoDocumento = d.tipoDocumento || 'FACTURA_C'; this.modoFacturacion = d.modoFacturacion || 'INTERNA'; this.condicionVenta = d.condicionVenta || 'CONTADO'; this.medioPago = d.medioPago ?? 'EFECTIVO'; this.products = d.products || []; this.code = d.code || ''; this.puntoCajaId = d.puntoCajaId ?? this.puntoCajaId; this.saleCommon = d.saleCommon; this.saleDraftPending = false; this.recotizarDescuentosSiCorresponde(); } catch { this.toastr.error('No se pudo recuperar el borrador de venta.'); } finally { this.saleDraftRestoring = false; } }
  descartarFacturaBorrador(): void { try { localStorage.removeItem(this.saleDraftKey); this.saleDraftPending = false; } catch { this.toastr.error('No se pudo descartar el borrador.'); } }
  @ViewChildren('resultadoProducto', { read: ElementRef })
  private resultadosProducto!: QueryList<ElementRef<HTMLElement>>;
  // =====================================================
  // CLIENTES
  // =====================================================

  clients = new Array<Client>();

  buscarClienteIdCuentaCorriente: any;

  selectedClient: any;

  // =====================================================
  // DOCUMENTO
  // =====================================================

  tipoDocumento: string = 'FACTURA_C';
  modoFacturacion: ModoFacturacion = 'INTERNA';
  arcaStatus: ArcaStatusResponse | null = null;
  consultandoArca = true;
  originalTicketId: number | null = null;
  private condicionIvaEmisor: CondicionIvaEmpresa = 'RESPONSABLE_INSCRIPTO';
  private generarPdfAlGuardar = true;
  guardandoVenta = false;
  private ventaRequestId: string | null = null;
  private empresaDocumento: Partial<Empresa> = {
    name: CompanyDocumentConfig.legalName,
    nombreFantasia: CompanyDocumentConfig.tradeName,
    cuit: CompanyDocumentConfig.cuit,
    address: CompanyDocumentConfig.address,
    phone: CompanyDocumentConfig.phone,
    email: CompanyDocumentConfig.email,
  };

  condicionVenta: string = 'CONTADO';

  medioPago: string | null = 'EFECTIVO';

  // =====================================================
  // PRODUCTOS
  // =====================================================

  products = new Array<ProductItemSale>();
  descuento?: SaleDiscount;
  descuentosLinea = new Map<string, SaleDiscount>();
  cotizacion?: SaleCommon;
  cotizandoDescuento = false;
  private cotizacionVersion = 0;

  nuevoServicio = { descripcion: '', importe: '', tipoIva: 'IVA_21' as import('../../../interfaces/tipo-iva').TipoIva };
  private siguienteServicioId = -1;

  code: string = '';

  product?: ProductItemSale;

  errorMessage?: string;

  // =====================================================
  // BUSCADOR
  // =====================================================

  private busquedaProducto$ = new Subject<string>();

  productosEncontrados: ProductItemSale[] = [];
  compositePromotions: CompositePromotion[] = [];
  envasesAsociaciones: Asociacion[] = [];
  envasesTipos: Tipo[] = [];
  envasesGarantiasRapidas: any[] = [];
  totalGarantiasEnvases(): number { return this.envasesGarantiasRapidas.reduce((total, garantia) => total + Number(garantia.quantity || 0) * Number(garantia.unitAmount || 0), 0); }
  envasesGarantiasPayload(): SaleCommon['envases'] {
    if (!this.envasesGarantiasRapidas.length) return null;
    const identities = this.envasesGarantiasRapidas
      .map(item => {
        const fallback = `${item.firstName ?? ''} ${item.lastName ?? ''}`.trim();
        const reference = String(item.reference ?? fallback).trim();
        const phone = String(item.phone ?? '').trim();
        const borrowerId = item.borrowerId ?? null;
        return reference || phone || borrowerId != null ? { reference, phone, borrowerId } : null;
      })
      .filter(Boolean) as Array<{ reference: string; phone: string; borrowerId: number | null }>;
    const keys = new Set(identities.map(item => `${item.borrowerId ?? ''}|${item.reference}|${item.phone}`));
    if (keys.size > 1) throw new Error('Las garantías de una misma venta deben corresponder al mismo responsable.');
    const identity = identities[0];
    return { borrowerId: identity?.borrowerId ?? null, reference: identity?.reference || null, phone: identity?.phone || null, exchanges: [], guarantees: this.envasesGarantiasRapidas.map(item => ({ typeId: item.typeId, quantity: item.quantity, unitAmount: item.unitAmount })) };
  }
  editarGarantiaEnvase(index: number): void { const garantia = this.envasesGarantiasRapidas[index]; if (!garantia) return; this.dialog.open(EnvasesGuaranteeDialogComponent, { width: '520px', maxWidth: '95vw', maxHeight: '92vh', autoFocus: false, data: { tipos: this.envasesTipos, initial: garantia } }).afterClosed().subscribe((result: any) => { if (result) { this.envasesGarantiasRapidas[index] = result; this.envasesGarantiasRapidas = [...this.envasesGarantiasRapidas]; this.aplicarDescuentosYRecotizar(); } }); }
  eliminarGarantiaEnvase(index: number): void { this.envasesGarantiasRapidas.splice(index, 1); this.envasesGarantiasRapidas = [...this.envasesGarantiasRapidas]; if (this.debeRecotizar()) this.aplicarDescuentosYRecotizar(); else { this.cotizacion = undefined; this.cotizacionVersion++; this.cotizandoDescuento = false; } }
  get envasesAccesoRapidoVisible(): boolean { return this.envasesService.activo() && (this.envasesService.permiso('VENTAS_CREAR') || this.envasesService.permiso('VENTAS_VER')); }
  promocionesEncontradas: CompositePromotion[] = [];

  mostrarResultados = false;

  buscandoProductos = false;

  indiceSeleccionado = -1;
  scannerSession: ScannerSession | null = null;
  creandoScanner = false;
  private scannerBarcodeSubscription?: Subscription;
  private scannerExpiryTimer?: ReturnType<typeof setTimeout>;

  // =====================================================
  // INPUT BUSCADOR
  // =====================================================

  @ViewChild('buscadorProducto')
  buscadorProducto?: ElementRef<HTMLInputElement>;

  // =====================================================
  // VENTA
  // =====================================================

  saleCommon?: SaleCommon;

  today: Date = new Date();
  cajaAbierta: boolean | null = null;
  consultandoCaja = true;
  puntosCaja: PuntoCaja[] = [];
  puntoCajaId: number | null = null;

  // =====================================================
  // CONSTRUCTOR
  // =====================================================

  constructor(
    fb: FormBuilder,

    private productService: ProductService,

    private toastr: ToastrService,

    public dialog: MatDialog,

    private commonSale: CommonSaleService,

    private ctaCteService: CtaCteService,

    private clienteService: ClientService,
    private ticketService: TicketService,
    private administracionService: AdministracionService,
    private arcaService: ArcaService,
    private tokenService: TokenService,
    private inventoryService: InventoryService,
    private cajaService: CajaService,
    private scannerService: ScannerService,
    private scannerWebsocket: ScannerWebSocketService,
    private compositePromotionService: CompositePromotionService,
    private envasesService: EnvasesService,
  ) {}

  // =====================================================
  // INIT
  // =====================================================

  ngOnInit(): void {
    const user = this.tokenService.getUserId() || this.tokenService.getUserName();
    if (user) this.administracionService.obtenerEmpresa().subscribe({ next: e => { this.saleDraftLoading = false; if (!e?.id) return; this.saleDraftKey = `pixels:factura-venta:${e.id}:${encodeURIComponent(String(user))}:venta`; try { const raw = localStorage.getItem(this.saleDraftKey); if (raw) { const draft = JSON.parse(raw); this.saleDraftPending = this.esBorradorVentaSignificativo(draft); if (!this.saleDraftPending) localStorage.removeItem(this.saleDraftKey); } } catch { /* almacenamiento no disponible */ } }, error: () => this.saleDraftLoading = false }); else this.saleDraftLoading = false;
    this.inicializarBuscador();
    this.seleccionarConsumidorFinal();
    this.cargarCondicionIvaEmisor();
    this.cargarEstadoArca();
    this.cargarPuntosCaja();
    this.compositePromotionService.list().subscribe({next: promotions => this.compositePromotions = promotions.filter(p => p.active)});
    this.envasesService.consultar(true).subscribe(enabled => { if (enabled) { this.envasesService.tipos().subscribe(t => this.envasesTipos = t); this.envasesService.asociaciones().subscribe(a => this.envasesAsociaciones = a.filter(x => x.active)); } });
  }

  cargarPuntosCaja(): void {
    this.cajaService.getPuntosActivos().subscribe({
      next: puntos => {
        this.puntosCaja = puntos;
        const guardado = Number(localStorage.getItem('inventario-punto-caja'));
        this.puntoCajaId = puntos.find(p => p.id === guardado)?.id ?? (puntos.length === 1 ? puntos[0].id : null);
        this.cargarEstadoCaja();
      },
      error: () => { this.puntosCaja = []; this.puntoCajaId = null; this.cajaAbierta = false; this.consultandoCaja = false; },
    });
  }

  cambiarPuntoCaja(): void {
    if (this.puntoCajaId) localStorage.setItem('inventario-punto-caja', String(this.puntoCajaId));
    this.cargarEstadoCaja();
  }

  cargarEstadoCaja(): void {
    this.consultandoCaja = true;
    if ((this.puntosCaja?.length ?? 0) > 1 && !this.puntoCajaId) { this.cajaAbierta = false; this.consultandoCaja = false; return; }
    this.cajaService.getCajas(this.puntoCajaId).subscribe({
      next: () => { this.cajaAbierta = true; this.consultandoCaja = false; },
      error: () => { this.cajaAbierta = false; this.consultandoCaja = false; },
    });
  }

  iniciarLectorCelular(): void {
    if (this.creandoScanner) return;
    if (this.scannerSession) { this.abrirDialogoScanner(this.scannerSession); return; }
    this.creandoScanner = true;
    this.scannerService.createSession().subscribe({
      next: session => {
        this.creandoScanner = false;
        this.scannerSession = session;
        this.conectarScanner(session);
        this.abrirDialogoScanner(session);
      },
      error: error => {
        this.creandoScanner = false;
        this.toastr.error([401,403].includes(error?.status) ? 'No tenés autorización para iniciar Lector Pixels.' : 'No se pudo crear la sesión del lector. Verificá la conexión con el servidor.');
      },
    });
  }

  private conectarScanner(session: ScannerSession): void {
    const jwt = this.tokenService.getToken();
    if (!jwt) { this.toastr.error('La sesión de usuario venció. Volvé a iniciar sesión.'); return; }
    this.scannerBarcodeSubscription?.unsubscribe();
    this.scannerBarcodeSubscription = this.scannerWebsocket.barcode$.subscribe(event => this.procesarBarcodeMovil(event.barcode));
    this.scannerWebsocket.connect(session.sessionId, jwt);
    if (this.scannerExpiryTimer) clearTimeout(this.scannerExpiryTimer);
    const delay = Math.max(0, new Date(session.expiresAt).getTime() - Date.now());
    this.scannerExpiryTimer = setTimeout(() => this.scannerWebsocket.markExpired(), delay);
  }

  private procesarBarcodeMovil(barcode: string): void {
    this.code = barcode;
    this.productosEncontrados = [];
    this.mostrarResultados = false;
    this.indiceSeleccionado = -1;
    this.onSubmit();
  }

  private abrirDialogoScanner(session: ScannerSession): void {
    this.dialog.open(ScannerConnectDialogComponent, { width:'520px', maxWidth:'94vw', maxHeight:'94vh', autoFocus:false, disableClose:true, data:session })
      .afterClosed().subscribe(action => this.finalizarLector(action === 'regenerate'));
  }

  private finalizarLector(regenerar = false): void {
    const sessionId = this.scannerSession?.sessionId;
    this.limpiarConexionScanner();
    if (!sessionId) { if (regenerar) this.iniciarLectorCelular(); return; }
    this.scannerService.closeSession(sessionId).subscribe({
      next: () => { if (regenerar) this.iniciarLectorCelular(); },
      error: () => { this.toastr.warning('El lector se cerró localmente, pero el servidor no confirmó el cierre de la sesión.'); if (regenerar) this.iniciarLectorCelular(); },
    });
  }

  private limpiarConexionScanner(): void {
    if (this.scannerExpiryTimer) clearTimeout(this.scannerExpiryTimer);
    this.scannerExpiryTimer = undefined;
    this.scannerBarcodeSubscription?.unsubscribe();
    this.scannerBarcodeSubscription = undefined;
    this.scannerWebsocket.disconnect();
    this.scannerSession = null;
  }

  ngOnDestroy(): void {
    this.saveSaleDraft();
    const sessionId = this.scannerSession?.sessionId;
    this.limpiarConexionScanner();
    if (sessionId) this.scannerService.closeSession(sessionId).subscribe({ error: () => undefined });
  }

  get requiereCajaAbierta(): boolean { return !this.esDocumentoSinCobro(); }
  get cobroBloqueadoPorCaja(): boolean {
    return this.requiereCajaAbierta && this.cajaAbierta !== true;
  }
  get motivoCobroBloqueado(): string | null {
    if (this.products.length === 0 && this.envasesGarantiasRapidas.length === 0) return 'Agregá al menos un producto o una garantía para cobrar.';
    if (this.cobroBloqueadoPorCaja) return 'Abrí la caja para cobrar la venta';
    if (this.cotizandoDescuento) return 'Calculando promociones y descuentos…';
    if (!this.cotizacionDescuentosConsistente()) return 'Esperá una cotización vigente de promociones y descuentos.';
    return null;
  }

  cargarEstadoArca(): void {
    this.consultandoArca = true;
    this.arcaService.getStatus().subscribe({
      next: (s) => {
        this.arcaStatus = s;
        this.consultandoArca = false;
        if (!this.arcaDisponible) this.modoFacturacion = 'INTERNA';
      },
      error: () => {
        this.consultandoArca = false;
        this.arcaStatus = null;
        this.modoFacturacion = 'INTERNA';
      },
    });
  }
  get arcaDisponible(): boolean {
    return arcaAvailable(
      this.arcaStatus,
      this.tokenService.hasPermission('COMPROBANTES_FISCALES_EMITIR'),
    );
  }
  get esComprobanteFiscal(): boolean {
    return /^(FACTURA|NOTA_CREDITO|NOTA_DEBITO)_/.test(this.tipoDocumento);
  }
  get esNotaFiscal(): boolean {
    return /^(NOTA_CREDITO|NOTA_DEBITO)_/.test(this.tipoDocumento);
  }

  get motivoArcaNoDisponible(): string {
    if (this.consultandoArca) return 'Verificando configuración fiscal…';
    if (!this.esComprobanteFiscal)
      return 'ARCA sólo está disponible para facturas y notas fiscales.';
    if (!this.tokenService.hasPermission('COMPROBANTES_FISCALES_EMITIR'))
      return 'No tenés permiso para emitir comprobantes fiscales.';
    return 'Completá y habilitá la configuración ARCA para utilizarlo.';
  }

  solicitarCambioModo(mode: ModoFacturacion): void {
    if (mode === this.modoFacturacion) return;
    if (
      mode === 'ARCA' &&
      (!this.arcaDisponible || !this.esComprobanteFiscal)
    ) {
      this.toastr.warning(this.motivoArcaNoDisponible);
      return;
    }
    this.dialog
      .open(BillingModeDialogComponent, {
        width: '520px',
        maxWidth: '94vw',
        autoFocus: false,
        restoreFocus: true,
        data: {
          mode,
          homologation: this.arcaStatus?.environment === 'HOMOLOGACION',
        },
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.modoFacturacion = mode;
          this.toastr.success(
            mode === 'ARCA'
              ? 'Facturación ARCA seleccionada.'
              : 'Comprobante interno seleccionado.',
          );
        }
      });
  }

  validarModoParaDocumento(): void {
    this.validarTipoFiscalSeleccionado();
    if (this.modoFacturacion === 'ARCA' && !this.esComprobanteFiscal) {
      this.modoFacturacion = 'INTERNA';
      this.toastr.info(
        'Este documento se genera internamente. ARCA sólo admite facturas y notas fiscales.',
      );
    }
  }

  private validarTipoFiscalSeleccionado(): void {
    if (!this.selectedClient || !['FACTURA_A', 'FACTURA_B', 'FACTURA_C'].includes(this.tipoDocumento)) return;
    const esperado = this.tipoFiscalCompatible(this.selectedClient);
    if (this.tipoDocumento === esperado) return;
    const solicitado = this.tipoDocumento.replace('FACTURA_', 'Factura ');
    const sugerido = esperado.replace('FACTURA_', 'Factura ');
    this.tipoDocumento = esperado;
    this.toastr.warning(`${solicitado} no corresponde a la condición IVA del emisor y del cliente. Se seleccionó ${sugerido}; podés elegir otro cliente si necesitás una factura distinta.`);
  }

  private tipoFiscalCompatible(cliente: Client): string {
    if (['MONOTRIBUTISTA', 'EXENTO'].includes(this.condicionIvaEmisor)) return 'FACTURA_C';
    return ['RESPONSABLE_INSCRIPTO', 'MONOTRIBUTISTA'].includes(cliente.condicionIva || '')
      ? 'FACTURA_A'
      : 'FACTURA_B';
  }

  @HostListener('window:keydown', ['$event'])
  manejarAtajos(event: KeyboardEvent): void {
    if (event.repeat || this.dialog.openDialogs.length > 0) return;
    if (event.key === 'F2') {
      event.preventDefault();
      this.getClient();
      return;
    }
    if (event.key === 'F4') {
      event.preventDefault();
      void this.newSale();
    }
  }

  clientePredeterminadoError = false;
  private seleccionarConsumidorFinal(): void {
    this.clientePredeterminadoError = false;
    this.clienteService.getClientByCuit('0').subscribe({
      next: (cliente) => {
        this.selectedClient = cliente;
        this.actualizarTipoFactura(cliente);
        this.recotizarDescuentosSiCorresponde();
      },
      error: () => {
        this.clienteService.getClients().subscribe({
          next: clientes => {
            const consumidorFinal = clientes.find(cliente => String(cliente.cuit ?? '').replace(/\D/g, '') === '0');
            if (!consumidorFinal) { this.selectedClient = undefined; this.clientePredeterminadoError = true; return; }
            this.selectedClient = consumidorFinal;
            this.actualizarTipoFactura(consumidorFinal);
            this.recotizarDescuentosSiCorresponde();
          },
          error: () => { this.selectedClient = undefined; this.clientePredeterminadoError = true; },
        });
      },
    });
  }

  private cargarCondicionIvaEmisor(): void {
    this.administracionService.obtenerEmpresa().subscribe({
      next: (empresa) => {
        this.empresaDocumento = empresa;
        this.condicionIvaEmisor =
          empresa.condicionIva || 'RESPONSABLE_INSCRIPTO';
        if (this.selectedClient)
          this.actualizarTipoFactura(this.selectedClient);
      },
    });
  }

  /** Regla fiscal local; el backend conserva la validación final. */
  private actualizarTipoFactura(cliente: Client): void {
    if (
      this.condicionIvaEmisor === 'MONOTRIBUTISTA' ||
      this.condicionIvaEmisor === 'EXENTO'
    ) {
      this.tipoDocumento = 'FACTURA_C';
      return;
    }

    this.tipoDocumento = this.tipoFiscalCompatible(cliente);

    this.ticketService.obtenerTipoDocumentoSugerido(cliente.id).subscribe({
      next: (tipo) => (this.tipoDocumento = tipo),
      error: () => {
        /* La regla local ya asignó un tipo válido. */
      },
    });
  }

  // =====================================================
  // INICIALIZAR BUSCADOR
  // =====================================================

  private inicializarBuscador(): void {
    this.busquedaProducto$

      .pipe(
        debounceTime(300),

        switchMap((query: string) => {
          const texto = query.trim();
          if (texto !== this.code.trim()) return EMPTY;

          // =============================================
          // BUSCADOR VACÍO
          // =============================================

          if (!texto) {
            this.productosEncontrados = [];
            this.promocionesEncontradas = [];

            this.mostrarResultados = false;

            this.buscandoProductos = false;

            return of([]);
          }

          // =============================================
          // BUSCANDO
          // =============================================

          this.buscandoProductos = true;

          return this.productService

            .searchForSale(texto)

            .pipe(
              catchError((error: any) => {
                if (this.code.trim() !== texto) return EMPTY;
                console.error('Error buscando productos:', error);

                this.toastr.error('No se pudieron buscar los productos.');

                return of([]);
              }),
              filter(() => this.code.trim() === texto),
            );
        }),
      )

      .subscribe((productos) => {
        this.productosEncontrados = productos;
        const text = this.code.trim().toLocaleLowerCase();
        this.promocionesEncontradas = this.compositePromotions.filter(p => p.name.toLocaleLowerCase().includes(text));
        this.mostrarResultados = productos.length > 0 || this.promocionesEncontradas.length > 0;

        this.buscandoProductos = false;

        this.indiceSeleccionado = -1;
      });
  }

  // =====================================================
  // CAMBIO DEL INPUT
  // =====================================================

  buscarProductos(texto: string): void {
    this.productosEncontrados = [];
    this.promocionesEncontradas = [];
    this.mostrarResultados = false;
    this.indiceSeleccionado = -1;
    this.buscandoProductos = false;
    this.busquedaProducto$.next(texto);
  }

  // =====================================================
  // TECLADO BUSCADOR
  // =====================================================

  manejarTeclado(event: KeyboardEvent): void {
    // =============================================
    // ESC
    // =============================================

    if (event.key === 'Escape') {
      event.preventDefault();

      this.mostrarResultados = false;

      this.indiceSeleccionado = -1;

      return;
    }

    // =============================================
    // ENTER
    // =============================================

    if (event.key === 'Enter') {
      event.preventDefault();

      this.onSubmit();
      return;
    }

    const totalResultados = this.productosEncontrados.length + this.promocionesEncontradas.length;
    if (!this.mostrarResultados || totalResultados === 0) {
      return;
    }

    // =============================================
    // FLECHA ABAJO
    // =============================================

    if (event.key === 'ArrowDown') {
      event.preventDefault();

      if (this.indiceSeleccionado < totalResultados - 1) {
        this.indiceSeleccionado++;
      } else {
        this.indiceSeleccionado = 0;
      }

      this.mantenerResultadoSeleccionadoVisible();

      return;
    }

    // =============================================
    // FLECHA ARRIBA
    // =============================================

    if (event.key === 'ArrowUp') {
      event.preventDefault();

      if (this.indiceSeleccionado > 0) {
        this.indiceSeleccionado--;
      } else {
        this.indiceSeleccionado = totalResultados - 1;
      }

      this.mantenerResultadoSeleccionadoVisible();

      return;
    }
  }

  private mantenerResultadoSeleccionadoVisible(): void {
    queueMicrotask(() => {
      this.resultadosProducto
        ?.get(this.indiceSeleccionado)
        ?.nativeElement.scrollIntoView({ block: 'nearest' });
    });
  }

  // =====================================================
  // SELECCIONAR PRODUCTO
  // =====================================================

  seleccionarProducto(producto: ProductItemSale): void {
    this.code = '';

    this.productosEncontrados = [];

    this.mostrarResultados = false;

    this.indiceSeleccionado = -1;

    this.inventoryService.getSaleConfiguration(producto.id).subscribe({
      next: (config) => {
        if (!isAdvancedProduct(config)) {
          this.agregarProducto({ ...producto, availableStock: config.availableStock, minimumStock: config.minimumStock, variantStockManaged: config.variantStockManaged });
          this.enfocarBuscador();
          return;
        }
        this.dialog
          .open(SaleConfigurationComponent, {
            width: '620px',
            maxWidth: '95vw',
            autoFocus: false,
            data: { product: producto, config },
          })
          .afterClosed()
          .subscribe((selection: InventorySaleSelection | undefined) => {
            if (selection)
              this.agregarProductoConfigurado(producto, config, selection);
            this.enfocarBuscador();
          });
      },
      error: () => {
        this.toastr.error('No se pudo obtener la disponibilidad del producto. Reintent? la selecci?n.');
        this.enfocarBuscador();
      },
    });

    // =============================================
    // VOLVER AL BUSCADOR
    // =============================================
  }

  private enfocarBuscador(): void {
    setTimeout(() => this.buscadorProducto?.nativeElement.focus());
  }

  private agregarProductoConfigurado(
    producto: ProductItemSale,
    config: import('../../../interfaces/inventory').ProductSaleConfiguration,
    selection: InventorySaleSelection,
  ): void {
    const key = cartIdentity(
      producto.id,
      selection.presentationId,
      selection.variantId,
      selection.inputUnitId,
    );
    const factor = selection.conversionFactor || 1;
    const variant = config.variants.find(v => v.active && v.id === selection.variantId);
    const candidate = { ...producto, availableStock: config.availableStock,
      variantStockManaged: config.variantStockManaged, variantId: selection.variantId,
      variantStock: variant?.stock };
    if ((config.variantStockManaged && !variant) ||
        !canAddBaseStock(this.products, candidate, selection.baseQuantity)) {
      this.toastr.warning('No hay stock suficiente para agregar esa cantidad.');
      return;
    }
    const existing = this.products.find((p) => p.cartKey === key);
    if (existing) {
      const nextBase =
        (existing.baseQuantity || 0) + selection.baseQuantity;
      existing.availableStock = config.availableStock;
      existing.variantStock = variant?.stock;
      existing.quantity += selection.quantity;
      existing.baseQuantity = nextBase;
      if (existing.cartUnitSymbol) existing.cartQuantity = nextBase;
      existing.displayQuantity = `${existing.quantity} ${config.presentations.find((p) => p.id === selection.presentationId)?.name || config.allowedUnits?.find((unit) => unit.id === selection.inputUnitId)?.symbol || config.unit?.symbol || 'un.'}`;
      if (this.debeRecotizar()) this.aplicarDescuentosYRecotizar();
      return;
    }
    const isLength = config.unit?.dimension === 'LENGTH';
    this.products.push({
      ...producto,
      quantity: selection.quantity,
      salePrice: selection.unitPrice,
      availableStock: config.availableStock,
      variantStockManaged: config.variantStockManaged,
      variantStock: variant?.stock,
      totalStock: selection.available,
      presentationId: selection.presentationId,
      inputUnitId: selection.inputUnitId,
      variantId: selection.variantId,
      baseQuantity: selection.baseQuantity,
      conversionFactor: factor,
      cartQuantity: isLength ? selection.baseQuantity : undefined,
      cartUnitSymbol: isLength ? config.unit?.symbol : undefined,
      displayQuantity: selection.displayQuantity,
      variantLabel: variant ? formatVariantAttributes(variant.attributes) : '',
      cartKey: key,
      advancedSale: true,
    });
    if (this.debeRecotizar()) this.aplicarDescuentosYRecotizar();
  }

  // =====================================================
  // AGREGAR PRODUCTO
  // =====================================================

  private agregarProducto(data: ProductItemSale): void {
    // =============================================
    // CONTROL STOCK
    // =============================================

    if (data.variantStockManaged || !canAddBaseStock(this.products, data, 1)) {
      this.toastr.warning(
        `El producto "${data.name}" no tiene stock disponible.`,
      );

      return;
    }

    // =============================================
    // BUSCAR EXISTENTE
    // =============================================

    const existingProduct = this.products.find(
      (product) => product.id === data.id && !product.advancedSale,
    );

    // =============================================
    // PRODUCTO EXISTENTE
    // =============================================

    if (existingProduct) {
      existingProduct.availableStock = data.availableStock;
      existingProduct.quantity += 1;
      this.toastr.success(existingProduct.name + ' x' + existingProduct.quantity);
      if (this.debeRecotizar()) this.aplicarDescuentosYRecotizar();

      return;
    }

    // =============================================
    // PRODUCTO NUEVO
    // =============================================

    data.quantity = 1;

    this.products.push(data);
    if (this.debeRecotizar()) this.aplicarDescuentosYRecotizar();
  }

  // =====================================================
  // BÚSQUEDA MANUAL
  // =====================================================

  onSubmit(): void {
    const query = this.code.trim();

    if (!query) {
      return;
    }

    // =============================================
    // SI YA HAY RESULTADOS
    // =============================================

    if (this.productosEncontrados.length > 0) {
      const indice = this.indiceSeleccionado >= 0 ? this.indiceSeleccionado : 0;

      if (indice >= this.productosEncontrados.length) { const combo=this.promocionesEncontradas[indice-this.productosEncontrados.length]; if(combo){this.agregarPromocion(combo);this.code='';this.mostrarResultados=false;} return; }
      const producto = this.productosEncontrados[indice];

      if (producto) {
        this.seleccionarProducto(producto);
      }

      return;
    }
    if (this.promocionesEncontradas.length) { this.agregarPromocion(this.promocionesEncontradas[0]); this.code=''; this.mostrarResultados=false; return; }

    // =============================================
    // BÚSQUEDA MANUAL
    // =============================================

    this.buscandoProductos = true;

    this.productService

      .searchForSale(query)

      .pipe(
        catchError((error: any) => {
          console.error('Error buscando producto:', error);

          this.buscandoProductos = false;

          this.toastr.error('No se pudo realizar la búsqueda.');

          return of([]);
        }),
      )

      .subscribe((productos) => {
        if (this.code.trim() !== query) return;
        this.buscandoProductos = false;

        // =============================================
        // NO ENCONTRADO
        // =============================================

        if (!productos || productos.length === 0) {
          this.toastr.warning(
            `No se encontró ningún producto para "${query}".`,
          );

          this.productosEncontrados = [];

          this.mostrarResultados = false;

          return;
        }

        // =============================================
        // RESULTADOS
        // =============================================

        this.productosEncontrados = productos;

        this.mostrarResultados = true;

        this.indiceSeleccionado = 0;

        // =============================================
        // UN ÚNICO RESULTADO
        // =============================================

        if (productos.length === 1) {
          this.seleccionarProducto(productos[0]);
        }
      });
  }

  // =====================================================
  // ELIMINAR PRODUCTO
  // =====================================================

  deleteProduct(target: number | ProductItemSale): void {
    const selected = typeof target === 'number' ? null : target;
    const removed = this.products.filter((product) =>
      selected ? product === selected : product.id === target,
    );
    removed.forEach((product) => this.descuentosLinea.delete(this.descuentoKey(product)));
    this.products = this.products.filter((product) =>
      selected ? product !== selected : product.id !== target,
    );
    if (this.debeRecotizar()) {
      this.aplicarDescuentosYRecotizar();
      return;
    }
    this.cotizacion = undefined; this.cotizacionVersion++;
  }
  private resetBuscadorTrasSeleccion(): void {
    this.code=''; this.productosEncontrados=[]; this.promocionesEncontradas=[]; this.mostrarResultados=false; this.indiceSeleccionado=-1; this.buscandoProductos=false;
    queueMicrotask(()=>this.enfocarBuscador());
  }
  agregarPromocion(promotion: CompositePromotion): void {
    if (promotion.availability <= 0) { this.toastr.warning('La promoción no tiene stock disponible.'); return; }
    const existing = this.products.find(p => p.compositePromotionRequestId === promotion.id);
    if (existing) { if (existing.quantity >= promotion.availability) { this.toastr.warning('No hay más combos disponibles.'); return; } existing.quantity++; }
    else this.products.push({id: -promotion.id, name: promotion.name, description: promotion.description || '', barCode:'', price:0, salePrice:promotion.promotionalPrice, iva:21, availableStock:promotion.availability, minimumStock:0, quantity:1, precioTotal:promotion.promotionalPrice, totalStock:promotion.availability, marca:{id:0,marca:''}, compositePromotionRequestId:promotion.id, compositePromotionName:promotion.name, compositePromotionAvailability:promotion.availability, compositePromotionCashOnly:promotion.cashOnly, compositePromotionComponentCount:promotion.components?.length || 1});
    this.aplicarDescuentosYRecotizar();
    this.resetBuscadorTrasSeleccion();
  }
  abrirSelectorPromociones(): void {
    this.dialog.open(PromotionSelectionDialogComponent, {
      width: '680px', maxWidth: '94vw', maxHeight: '90vh', autoFocus: true,
      data: { promotions: this.compositePromotions },
    }).afterClosed().subscribe((promotion: CompositePromotion | undefined) => {
      if (promotion) this.agregarPromocion(promotion);
      else this.enfocarBuscador();
    });
  }
  abrirAccesoRapidoEnvases(): void {
    if (!this.envasesService.activo() || (!this.envasesService.permiso('VENTAS_CREAR') && !this.envasesService.permiso('VENTAS_VER'))) return;
    this.dialog.open(EnvasesQuickDialogComponent, { width: '520px', maxWidth: '95vw', maxHeight: '92vh', autoFocus: false, data: { puntoCajaId: this.puntoCajaId } }).afterClosed().subscribe((result: any) => { if (result?.garantia) { this.envasesGarantiasRapidas.push({ ...result.garantia, reference: result.reference ?? result.garantia.reference ?? null, phone: result.phone ?? result.garantia.phone ?? null }); this.aplicarDescuentosYRecotizar(); this.toastr.success('Garantía agregada a la venta. Se cobrará al confirmar.'); } });
  }

  get puedeAutorizarDescuentos(): boolean { const roles=this.tokenService.getAuthorities(); return roles.includes('ADMIN') || roles.includes('ROLE_ADMIN') || this.tokenService.hasPermission('VENTAS_DESCUENTOS_AUTORIZAR'); }
  private descuentoKey(p: ProductItemSale): string { return cartIdentity(p.id,p.presentationId,p.variantId,p.inputUnitId); }
  abrirDescuento(product?: ProductItemSale): void { if(!this.products.length){this.toastr.warning('Agregá una línea antes de aplicar un descuento.');return;} if(!this.puedeAutorizarDescuentos){this.toastr.warning('Necesitás autorización VENTAS_DESCUENTOS_AUTORIZAR.');return;} const key=product?this.descuentoKey(product):undefined; const activeScope=this.descuento?'GLOBAL':this.descuentosLinea.size?'LINE':undefined; const initialScope=product?'LINE':activeScope ?? 'GLOBAL'; const selectedProduct=product ?? this.products.find(p=>this.descuentosLinea.has(this.descuentoKey(p))) ?? this.products[0]; const selectedKey=this.descuentoKey(selectedProduct); const previous=key?this.descuentosLinea.get(key):this.descuento ?? this.descuentosLinea.get(selectedKey); this.dialog.open(DiscountSaleDialogComponent,{width:'560px',maxWidth:'94vw',maxHeight:'90vh',data:{lines:this.products.map((p,index)=>({index,key:this.descuentoKey(p),name:p.name,price:this.lineSubtotal(p)})),discount:previous?{...previous,scope:initialScope,lineKey:initialScope==='LINE'?selectedKey:undefined}:initialScope==='LINE'?{scope:'LINE',lineKey:selectedKey,type:'PORCENTAJE',value:'',reason:''}:undefined,activeScope,initialScope,appliedLineIndexes:this.products.map((p,index)=>this.descuentosLinea.has(this.descuentoKey(p))?index:-1).filter(index=>index>=0)}}).afterClosed().subscribe((d:SaleDiscount|undefined)=>{if(!d)return;const switching=!!activeScope&&activeScope!==d.scope;if(switching&&!d.replaceMode)return;if(switching){this.descuento=undefined;this.descuentosLinea.clear();}if(d.scope==='LINE'){const target=this.products.find(p=>this.descuentoKey(p)===d.lineKey);if(!target){this.toastr.error('La línea seleccionada ya no está disponible.');return;}this.descuentosLinea.set(this.descuentoKey(target),{...d,scope:'LINE'});}else this.descuento={...d,scope:'GLOBAL'};this.aplicarDescuentosYRecotizar();}); }
  quitarDescuento(product?: ProductItemSale): void { if(product)this.descuentosLinea.delete(this.descuentoKey(product));else this.descuento=undefined;this.aplicarDescuentosYRecotizar(); }
  private debeRecotizar(): boolean { return this.products.length > 0 || this.envasesGarantiasRapidas.length > 0; }
  private recotizarDescuentosSiCorresponde(): void {
    if (this.debeRecotizar()) this.aplicarDescuentosYRecotizar();
  }
  private aplicarDescuentosYRecotizar(): void { this.products.forEach(p=>{const d=p.compositePromotionRequestId?undefined:this.descuentosLinea.get(this.descuentoKey(p));p.descuentoTipo=d?.type ?? null;p.descuentoValor=d?Number(d.value.replace(',','.')):null;});this.cotizacion=undefined;const version=++this.cotizacionVersion;if(!this.selectedClient)return;this.cotizandoDescuento=true;const sale=this.buildSaleCommon('CONTADO',null,this.medioPago);this.commonSale.quote(sale).subscribe({next:q=>{if(version!==this.cotizacionVersion)return;this.cotizacion=q;this.cotizandoDescuento=false;if(!this.cotizacionDescuentosConsistente()){this.cotizacion=undefined;this.toastr.error('La cotización de descuentos no es consistente. Recotizá antes de cobrar.');}},error:()=>{if(version!==this.cotizacionVersion)return;this.cotizandoDescuento=false;this.toastr.error('No se pudo cotizar el descuento. No se aplicó una cotización válida.');}}); }
  totalCotizado(): number {
    const quote = this.cotizacion;
    const totalComercial = Number(quote?.totalComercial);
    const totalGarantias = Number(quote?.totalGarantias);
    if (Number.isFinite(totalComercial) && Number.isFinite(totalGarantias)) {
      return totalComercial + totalGarantias;
    }
    if (Number.isFinite(Number(quote?.totalACobrar))) return Number(quote!.totalACobrar);
    if (Number.isFinite(Number(quote?.total))) return Number(quote!.total);
    return this.getTotalPrice() + this.totalGarantiasEnvases();
  }
  descuentoCotizado(): number { return this.cotizacionDescuentosConsistente() ? Math.max(0, (this.cotizacion?.descuentoTotal ?? 0) - this.ahorroPromocionalCotizado()) : 0; }
  ahorroPromocionalCotizado(): number { return (this.cotizacion?.detalles ?? []).filter(detalle => detalle.descuentoOrigen === 'PROMOCION').reduce((total, detalle) => total + (detalle.descuento ?? 0), 0); }
  descuentoLineaActiva(product: ProductItemSale): SaleDiscount | undefined { return this.descuentosLinea.get(this.descuentoKey(product)); }
  cotizacionLinea(indiceCarrito: number) {
    const indiceCotizado = this.products.slice(0, indiceCarrito).reduce((indice, producto) =>
      indice + (producto.compositePromotionRequestId ? (producto.compositePromotionComponentCount || 1) : 1), 0);
    return this.cotizacion?.detalles?.find((detalle) => detalle.indice === indiceCotizado);
  }
  cotizacionLineas(product: ProductItemSale, indice: number) {
    return product.compositePromotionRequestId
      ? (this.cotizacion?.detalles ?? []).filter(detalle => detalle.compositePromotionRequestId === product.compositePromotionRequestId)
      : [this.cotizacionLinea(indice)].filter((detalle): detalle is NonNullable<typeof detalle> => !!detalle);
  }
  importeDescuentoLinea(product: ProductItemSale, indice: number): number { return this.cotizacionLineas(product, indice).reduce((total, detalle) => total + (detalle.descuento ?? 0), 0); }
  promocionCotizada(product: ProductItemSale, indice: number): boolean {
    return product.promotionActive === true && this.cotizacionDescuentosConsistente()
      && this.importeDescuentoLinea(product, indice) > 0;
  }
  importeFinalLinea(product: ProductItemSale, indice: number): number {
    const lineas = this.cotizacionLineas(product, indice);
    return lineas.length ? lineas.reduce((total, detalle) => total + (detalle.importeFinal ?? 0), 0) : this.lineSubtotal(product);
  }
  cotizacionDescuentosConsistente(quote: SaleCommon | undefined = this.cotizacion): boolean {
    if (!this.debeRecotizar()) return true;
    if (!quote || !Number.isFinite(quote.descuentoTotal) || !Array.isArray(quote.detalles)) return false;
    const descuentos = quote.detalles.reduce((total, detalle) =>
      Number.isFinite(detalle.descuento) ? total + detalle.descuento : Number.NaN, 0);
    if (!Number.isFinite(descuentos) || Math.round(descuentos * 100) !== Math.round((quote.descuentoTotal ?? 0) * 100)) return false;
    return this.products.every((product, indice) =>
      !this.descuentoLineaActiva(product) || Number.isFinite(this.cotizacionLinea(indice)?.descuento));
  }

  agregarServicio(): void {
    const descripcion = this.nuevoServicio.descripcion.trim();
    if (!descripcion) { this.toastr.error('Debe indicar la descripción del servicio.'); return; }
    const centavos = toMoneyCents(this.nuevoServicio.importe);
    if (centavos == null) { this.toastr.error('El importe del servicio debe tener hasta dos decimales.'); return; }
    if (centavos <= 0n) { this.toastr.error('El importe del servicio debe ser mayor a cero.'); return; }
    const importe = moneyCentsToApi(centavos);
    this.products.push({ id: this.siguienteServicioId--, name: descripcion, description: descripcion,
      barCode: '', price: 0, salePrice: importe, iva: this.ivaServicio(), tipoIva: this.nuevoServicio.tipoIva,
      availableStock: 0, minimumStock: 0, quantity: 1, precioTotal: importe, totalStock: 0,
      marca: { id: 0, marca: '' }, tipoLinea: 'SERVICIO' });
    this.nuevoServicio = { descripcion: '', importe: '', tipoIva: 'IVA_21' };
    if (this.debeRecotizar()) this.aplicarDescuentosYRecotizar();
  }

  abrirAgregarServicio(): void {
    this.dialog.open(ServiceSaleDialogComponent, {
      width: '560px', maxWidth: '94vw', maxHeight: '90vh', autoFocus: true,
    }).afterClosed().subscribe((result: ServiceSaleDialogResult | undefined) => {
      if (!result) return;
      this.nuevoServicio = result;
      this.agregarServicio();
      setTimeout(() => this.buscadorProducto?.nativeElement.focus());
    });
  }

  private ivaServicio(): number {
    return ({ IVA_0: 0, IVA_2_5: 2.5, IVA_5: 5, IVA_10_5: 10.5, IVA_21: 21, IVA_27: 27,
      EXENTO: 0, NO_GRAVADO: 0, NO_ALCANZADO: 0 } as Record<string, number>)[this.nuevoServicio.tipoIva] ?? 21;
  }

  etiquetaFiscal(tipoIva?: import('../../../interfaces/tipo-iva').TipoIva | null, iva?: number): string {
    const tipo = tipoIva || ({ 0: 'IVA_0', 2.5: 'IVA_2_5', 5: 'IVA_5', 10.5: 'IVA_10_5', 21: 'IVA_21', 27: 'IVA_27' } as Record<number, string>)[iva ?? 21] || 'IVA_21';
    return ({ IVA_0: 'IVA 0%', IVA_2_5: 'IVA 2,5%', IVA_5: 'IVA 5%', IVA_10_5: 'IVA 10,5%', IVA_21: 'IVA 21%', IVA_27: 'IVA 27%', EXENTO: 'Exento', NO_GRAVADO: 'No gravado', NO_ALCANZADO: 'No alcanzado' } as Record<string, string>)[tipo];
  }

  get esFacturaA(): boolean { return this.tipoDocumento === 'FACTURA_A'; }
  get esFacturaB(): boolean { return this.tipoDocumento === 'FACTURA_B'; }
  get esFacturaC(): boolean { return this.tipoDocumento === 'FACTURA_C'; }
  get mostrarTratamientoFiscalLinea(): boolean { return this.esFacturaA; }
  etiquetaTratamientoFiscalLinea(product: ProductItemSale): string {
    return this.etiquetaFiscal(product.tipoIva, product.iva);
  }

  resumenFiscalVenta(): string[] {
    return [...new Set(this.products.map(product => this.etiquetaFiscal(product.tipoIva, product.iva)))];
  }

  get desgloseFiscalCotizado() {
    return (this.cotizacion?.desgloseIva ?? []).filter(linea => linea.tipoIva !== 'IVA_0');
  }
  get mostrarDesgloseFiscal(): boolean {
    if (this.esFacturaC || !this.cotizacion) return false;
    return this.desgloseFiscalCotizado.length > 0
      || Number(this.cotizacion.importeExento ?? 0) > 0
      || Number(this.cotizacion.importeNoGravado ?? 0) > 0;
  }

  descripcionDetalleComprobante(detail: any): string {
    return detail?.tipoLinea === 'SERVICIO'
      ? (detail.description || 'Servicio')
      : (detail?.productName || 'Producto');
  }

  etiquetaTipoDetalleComprobante(detail: any): string {
    return detail?.tipoLinea === 'SERVICIO' ? 'SERVICIO' : 'PRODUCTO';
  }

  // =====================================================
  // CANTIDAD TOTAL
  // =====================================================

  getTotalQuantity(): number {
    return this.products.reduce(
      (total, product) => total + product.quantity,

      0,
    );
  }

  // =====================================================
  // PRECIO TOTAL
  // =====================================================

  getTotalPrice(): number {
    return this.products.reduce(
      (total, product) => total + this.lineSubtotal(product),

      0,
    );
  }

  billableQuantity(product: ProductItemSale): number {
    if (product.tipoLinea === 'SERVICIO') return product.quantity;
    return product.advancedSale && product.presentationId == null
      ? (product.baseQuantity ?? product.quantity)
      : product.quantity;
  }

  lineSubtotal(product: ProductItemSale): number {
    if (product.tipoLinea === 'SERVICIO') {
      const centavos = toMoneyCents(product.salePrice);
      return centavos == null ? 0 : moneyCentsToApi(centavos);
    }
    return product.salePrice * this.billableQuantity(product);
  }

  cartQuantity(product: ProductItemSale): number {
    return product.cartQuantity ?? product.quantity;
  }

  cartQuantityFormat(product: ProductItemSale): string {
    return product.cartUnitSymbol ? '1.2-2' : '1.0-6';
  }

  // =====================================================
  // BUSCAR CLIENTE
  // =====================================================

  getClient(): void {
    const dialogRef = this.dialog.open(SearchClientByDniComponent, {
      disableClose: true,

      autoFocus: true,

      hasBackdrop: true,

      closeOnNavigation: false,

      data: {
        tipo: 'createProduct',
      },
      width: '780px',
      maxWidth: '96vw',
      maxHeight: '94vh',
      panelClass: 'pixels-client-dialog',
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.selectedClient = result;
        this.actualizarTipoFactura(result);
        this.recotizarDescuentosSiCorresponde();
      }
    });
  }

  // =====================================================
  // DOCUMENTOS SIN COBRO
  // =====================================================

  private esDocumentoSinCobro(): boolean {
    return (
      this.tipoDocumento === 'PRESUPUESTO' ||
      this.tipoDocumento === 'REMITO' ||
      this.tipoDocumento === 'NOTA_CREDITO_A' ||
      this.tipoDocumento === 'NOTA_CREDITO_B' ||
      this.tipoDocumento === 'NOTA_CREDITO_C' ||
      this.tipoDocumento === 'NOTA_DEBITO_A' ||
      this.tipoDocumento === 'NOTA_DEBITO_B' ||
      this.tipoDocumento === 'NOTA_DEBITO_C'
    );
  }

  // =====================================================
  // NUEVA VENTA / NUEVO DOCUMENTO
  // =====================================================

  async newSale(): Promise<void> {
    if (
      this.modoFacturacion === 'ARCA' &&
      (!this.arcaDisponible || !this.esComprobanteFiscal)
    ) {
      this.toastr.warning(
        'ARCA no está disponible para este comprobante. Se mantiene la facturación interna.',
      );
      this.modoFacturacion = 'INTERNA';
    }
    if (
      this.modoFacturacion === 'ARCA' &&
      this.esNotaFiscal &&
      !this.originalTicketId
    ) {
      this.toastr.warning(
        'La nota fiscal debe crearse desde el comprobante original autorizado.',
      );
      return;
    }

    // =============================================
    // VALIDAR PRODUCTOS
    // =============================================

    if (this.products.length === 0 && this.envasesGarantiasRapidas.length === 0) {
      this.toastr.warning('No hay artículos seleccionados.');

      return;
    }

    // =============================================
    // VALIDAR CLIENTE
    // =============================================

    if (!this.selectedClient) {
      this.toastr.error('No se encontró el cliente Consumidor Final (CUIT 0).');

      return;
    }

    // =============================================
    // DOCUMENTOS SIN COBRO
    // =============================================
    //
    // PRESUPUESTO
    // REMITO
    // NOTA CRÉDITO
    // NOTA DÉBITO
    //
    // IMPORTANTE:
    // NO SE GUARDA TODAVÍA.
    //
    // Primero mostramos confirmación.
    // =============================================

    if (this.esDocumentoSinCobro()) {
      this.confirmarGeneracionDocumento();

      return;
    }

    // El backend exige una caja activa para registrar movimientos de cobro.
    // Se consulta nuevamente justo antes de abrir el diálogo para evitar estado viejo.
    this.consultandoCaja = true;
    try {
      await firstValueFrom(this.cajaService.getCajas(this.puntoCajaId));
      this.cajaAbierta = true;
    } catch {
      this.cajaAbierta = false;
      this.toastr.warning('La caja está cerrada. Debés abrirla para registrar una venta.');
      return;
    } finally {
      this.consultandoCaja = false;
    }

    // =============================================
    // DOCUMENTOS QUE REQUIEREN COBRO
    // =============================================

    const estadoCuentaCorriente = await this.obtenerEstadoCuentaCorriente(
      this.selectedClient.id,
    );

    const dialogRef = this.dialog.open(TotalSaleComponent, {
      width: '820px',

      maxWidth: 'calc(100vw - 32px)',

      maxHeight: 'calc(100dvh - 24px)',

      disableClose: true,

      autoFocus: true,

      hasBackdrop: true,

      closeOnNavigation: false,

      data: {
        tipoDocumento: this.tipoDocumento,

        client: this.selectedClient.id,

        clienteNombre:
          `${this.selectedClient.name} ${this.selectedClient.lastName || ''}`.trim(),

        totalPrice: this.totalCotizado(),

        cuentaCorriente: estadoCuentaCorriente,
      },
    });

    dialogRef.afterClosed().subscribe(async (result) => {
      // =============================================
      // CANCELÓ
      // =============================================

      if (!result?.pagos?.length) {
        this.toastr.warning('La venta no fue completada.');

        return;
      }

      const pagos = result.pagos as PagoTicketRequest[];
      // Para la cotización provisional, el importe nace del payload que se va
      // a enviar, no de la respuesta anterior ni del estado interno de F4.
      const totalSolicitud = this.getTotalPrice() + this.totalGarantiasEnvases();
      const pagosParaQuote = result.pagoAutomatico && pagos.length === 1
        ? [{ ...pagos[0], monto: totalSolicitud }]
        : pagos;
      const usaCuentaCorriente = pagos.some(
        (pago) => pago.medioPago === 'CUENTA_CORRIENTE',
      );
      const soloCuentaCorriente = pagos.every(
        (pago) => pago.medioPago === 'CUENTA_CORRIENTE',
      );
      const importesCuentaCorriente = pagos
        .filter((pago) => pago.medioPago === 'CUENTA_CORRIENTE')
        .map((pago) => toMoneyCents(pago.monto));
      const montoCuentaCorriente = importesCuentaCorriente.some((importe) => importe === null)
        ? null
        : sumMoneyCents(importesCuentaCorriente as bigint[]);

      try {
        const estadoActual = usaCuentaCorriente
          ? await this.obtenerEstadoCuentaCorriente(this.selectedClient.id)
          : null;
        const idCtaCte = estadoActual?.id ?? null;

        if (
          usaCuentaCorriente &&
          (!estadoActual?.habilitada ||
            montoCuentaCorriente === null ||
            compareMoneyCents(montoCuentaCorriente, toMoneyCents(estadoActual.disponible) ?? 0n) > 0)
        ) {
          this.mostrarSaldoCuentaCorriente(montoCuentaCorriente === null ? 0 : moneyCentsToApi(montoCuentaCorriente), estadoActual);
          return;
        }

        if (this.debeRecotizar() && !this.cotizacion) { this.toastr.warning('Esperá una cotización vigente antes de cobrar.'); return; }
        const sale = this.buildSaleCommon(
          soloCuentaCorriente ? 'CTA_CTE' : 'CONTADO',
          idCtaCte,
          null,
          pagosParaQuote,
        );
        const quoted = await firstValueFrom(this.commonSale.quote({
          ...sale, ticketDetails: this.products.map(saleDetailPayload),
        } as SaleCommon));
        const quotedCents = toMoneyCents(quoted.totalACobrar ?? quoted.total);
        const paidCents = sumMoneyCents(pagosParaQuote.map(pago => toMoneyCents(pago.monto) ?? 0n));
        if (quotedCents === null || compareMoneyCents(quotedCents, paidCents) !== 0) {
          this.toastr.warning('La cotización cambió. Revisá nuevamente el cobro antes de confirmar.');
          return;
        }
        sale.quoteFingerprint = quoted.quoteFingerprint;
        sale.total = quoted.totalACobrar ?? quoted.total;
        sale.subTotal = quoted.subTotal;
        this.saveCommonSale(sale);
      } catch (error) {
        console.error('Error al procesar el documento:', error);

        this.toastr.error(this.mensajeErrorDocumento(error));
      }
    });
  }

  private mensajeErrorDocumento(error: any): string {
    const message = String(error?.error?.message ?? error?.error?.error ?? error?.message ?? '').trim();
    if (/stock|disponib/i.test(message)) return message;
    if (/promoci|combo|vigencia|efectivo/i.test(message)) return message;
    if (/caja|punto de caja/i.test(message)) return message;
    return 'No se pudo procesar el documento. El carrito se conserva para reintentar.';
  }

  // =====================================================
  // CONFIRMAR DOCUMENTO
  // =====================================================

  private confirmarGeneracionDocumento(): void {
    const data: ConfirmDocumentData = {
      tipoDocumento: this.tipoDocumento,

      nombreDocumento: this.getNombreDocumento(),

      cliente: this.obtenerNombreCliente(),

      cantidadProductos: this.getTotalQuantity(),

      total: this.getTotalPrice() + this.totalGarantiasEnvases(),

      mensaje: this.obtenerMensajeConfirmacion(),

      whatsappDisponible: this.puedeEnviarPresupuestoWhatsapp,

      motivoWhatsappNoDisponible: this.motivoWhatsappNoDisponible,
    };

    const dialogRef = this.dialog.open(ConfirmDocumentComponent, {
      width: '620px',

      maxWidth: '95vw',

      disableClose: true,

      autoFocus: false,

      hasBackdrop: true,

      closeOnNavigation: false,

      data,
    });

    dialogRef
      .afterClosed()
      .subscribe((accion: ConfirmDocumentAction | null) => {
        // =========================================
        // CANCELÓ
        // =========================================

        if (!accion) {
          console.log('Generación de documento cancelada.');

          return;
        }

        // =========================================
        // CONFIRMÓ
        // =========================================
        //
        // RECIÉN ACÁ SE CONSTRUYE
        // Y SE GUARDA EL DOCUMENTO.
        // =========================================

        this.generarPdfAlGuardar = accion === 'pdf';

        if (accion === 'whatsapp') {
          this.enviarPresupuestoWhatsapp();
        }

        const sale = this.buildSaleCommon(
          'CONTADO',

          null,

          this.medioPago,
        );

        console.log('==========================================');

        console.log('CONFIRMACIÓN ACEPTADA');

        console.log('GENERANDO DOCUMENTO:', this.tipoDocumento);

        console.log('==========================================');

        this.saveCommonSale(sale);
      });
  }

  // =====================================================
  // MENSAJE DE CONFIRMACIÓN
  // =====================================================

  private obtenerMensajeConfirmacion(): string {
    switch (this.tipoDocumento) {
      case 'PRESUPUESTO':
        return 'El presupuesto no afectará la caja ni descontará stock.';

      case 'REMITO':
        return 'El remito registrará la salida de los productos y descontará el stock correspondiente.';

      case 'NOTA_CREDITO_A':
      case 'NOTA_CREDITO_B':
      case 'NOTA_CREDITO_C':
        return 'La nota de crédito será registrada y se aplicarán las operaciones correspondientes al documento.';

      case 'NOTA_DEBITO_A':
      case 'NOTA_DEBITO_B':
      case 'NOTA_DEBITO_C':
        return 'La nota de débito será registrada y se aplicarán las operaciones correspondientes al documento.';

      default:
        return 'El documento será registrado en el sistema.';
    }
  }

  // =====================================================
  // CUENTA CORRIENTE
  // =====================================================

  private async obtenerEstadoCuentaCorriente(
    id: number,
  ): Promise<{ id: number | null; habilitada: boolean; disponible: number }> {
    try {
      const cliente = await firstValueFrom(
        this.clienteService.obtenerClientePorId(id),
      );
      const cuenta = cliente.cuentaCorriente;
      if (!cuenta?.id || cuenta.estado === false)
        return { id: cuenta?.id ?? null, habilitada: false, disponible: 0 };
      try {
        const historial = await firstValueFrom(
          this.ctaCteService.obtenerHistorialCuenta(id),
        );
        return {
          id: cuenta.id,
          habilitada: true,
          disponible: Math.max(0, Number(historial.saldoDisponible) || 0),
        };
      } catch {
        return {
          id: cuenta.id,
          habilitada: true,
          disponible: Math.max(0, Number(cuenta.saldo) || 0),
        };
      }
    } catch {
      const cuenta = this.selectedClient?.cuentaCorriente;
      return {
        id: cuenta?.id ?? null,
        habilitada: Boolean(cuenta?.id && cuenta.estado !== false),
        disponible: Math.max(0, Number(cuenta?.saldo) || 0),
      };
    }
  }

  private mostrarSaldoCuentaCorriente(
    solicitado: number,
    estado: { habilitada: boolean; disponible: number } | null,
  ): void {
    this.dialog.open(SaldoInsuficienteDialogComponent, {
      width: '480px',
      maxWidth: '94vw',
      autoFocus: false,
      data: {
        cliente:
          `${this.selectedClient?.name || 'Cliente'} ${this.selectedClient?.lastName || ''}`.trim(),
        disponible: estado?.disponible ?? 0,
        solicitado,
        sinCuenta: !estado?.habilitada,
      },
    });
  }

  buscarCuentaIdCorrienteCliente(id: number): Promise<number | null> {
    return new Promise((resolve, reject) => {
      this.clienteService.obtenerClientePorId(id).subscribe({
        next: (data) => {
          const idCuenta = data.cuentaCorriente?.id ?? null;

          console.log('✅ ID cuenta corriente:', idCuenta);

          resolve(idCuenta);
        },

        error: (err: any) => {
          console.error('Error obteniendo cuenta corriente:', err);

          reject(err);
        },
      });
    });
  }

  // =====================================================
  // ACTUALIZAR CUENTA CORRIENTE
  // =====================================================

  saveCtaCteSale(idCliente: number, precioTotal: number): void {
    const payload: registrarDeudaCtaCteCliente = {
      registrarDeudaCtaCte: precioTotal,

      ticketIds: [],
    };

    this.ctaCteService.updateCtaCte(idCliente, payload).subscribe({
      next: (response) => {
        console.log('Actualización exitosa', response);
      },

      error: (error: any) => {
        console.error('Error al actualizar:', error);
      },
    });
  }

  // =====================================================
  // GENERAR PDF
  // =====================================================

  generatePDF(saleCommon: SaleCommon): void {
    void this.generarPdfProfesional(saleCommon);
    return;

    const doc = new jsPDF();

    doc.setFontSize(18);

    doc.text(this.getNombreDocumento(), 14, 20);

    doc.setFontSize(12);

    doc.text(`Cliente: ${this.selectedClient.name}`, 14, 30);

    doc.text(`Dirección: ${this.selectedClient.address}`, 14, 40);

    doc.text(`Número de comprobante: ${saleCommon.numero}`, 14, 50);

    doc.text(`Fecha: ${new Date().toLocaleDateString()}`, 14, 60);

    let yPosition = 70;

    doc.setFontSize(10);

    doc.text('Descripción', 14, yPosition);

    doc.text('Cantidad', 100, yPosition);

    doc.text('Precio', 140, yPosition);

    doc.text('Total', 180, yPosition);

    yPosition += 10;

    saleCommon.ticketDetails.forEach((item) => {
      doc.text(item.productName, 14, yPosition);

      doc.text(item.amount.toString(), 100, yPosition);

      doc.text(item.salePrice.toFixed(2), 140, yPosition);

      doc.text((item.salePrice * item.amount).toFixed(2), 180, yPosition);

      yPosition += 10;
    });

    yPosition += 10;

    doc.text(`Subtotal: $${saleCommon.subTotal.toFixed(2)}`, 14, yPosition);

    yPosition += 10;

    doc.text(`Total: $${saleCommon.total.toFixed(2)}`, 14, yPosition);

    doc.save(`${this.getNombreDocumento()}_${saleCommon.numero}.pdf`);
  }

  private abrirPdfBackend(ticketId: number): void {
    this.dialog.open(ImptimirTicketComponent, {
      width: '560px', maxWidth: '96vw', disableClose: true,
      data: { tipo: 'VENTA', id: ticketId },
    });
  }

  get puedeEnviarPresupuestoWhatsapp(): boolean {
    const cuit = String(this.selectedClient?.cuit ?? '').trim();
    const telefono = this.telefonoCliente.replace(/\D/g, '');
    return (
      cuit !== '' &&
      cuit !== '0' &&
      telefono.length >= 8 &&
      this.products.length > 0
    );
  }

  get telefonoCliente(): string {
    return String(
      this.selectedClient?.tel ??
        this.selectedClient?.telefono ??
        this.selectedClient?.phone ??
        '',
    ).trim();
  }

  get motivoWhatsappNoDisponible(): string {
    if (String(this.selectedClient?.cuit ?? '').trim() === '0')
      return 'Seleccioná un cliente registrado.';
    if (this.telefonoCliente.replace(/\D/g, '').length < 8)
      return 'El cliente no tiene un celular válido.';
    return '';
  }

  enviarPresupuestoWhatsapp(): void {
    if (!this.puedeEnviarPresupuestoWhatsapp) {
      this.toastr.warning(
        'El cliente debe estar registrado y tener un celular válido.',
      );
      return;
    }

    const telefono = this.normalizarTelefonoWhatsapp(this.telefonoCliente);
    const detalle = this.products
      .map(
        (producto) =>
          `• ${producto.name} x${producto.quantity}: $${this.lineSubtotal(producto).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
      )
      .join('\n');
    const mensaje = [
      `Hola ${this.obtenerNombreCliente()}, te enviamos el presupuesto de ${this.nombreEmpresaDocumento}:`,
      '',
      detalle,
      '',
      `Total: $${this.getTotalPrice().toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
      `Presupuesto generado el ${new Date().toLocaleDateString('es-AR')}.`,
    ].join('\n');

    window.open(
      `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`,
      '_blank',
      'noopener,noreferrer',
    );
  }

  private normalizarTelefonoWhatsapp(valor: string): string {
    let telefono = String(valor ?? '').replace(/\D/g, '');
    if (telefono.startsWith('00')) telefono = telefono.slice(2);
    if (telefono.startsWith('0')) telefono = telefono.slice(1);
    if (!telefono.startsWith('54')) telefono = `549${telefono}`;
    else if (!telefono.startsWith('549')) telefono = `549${telefono.slice(2)}`;
    return telefono;
  }

  private async generarPdfProfesional(saleCommon: SaleCommon): Promise<void> {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const ancho = doc.internal.pageSize.getWidth();
    const alto = doc.internal.pageSize.getHeight();
    const nombreDocumento = this.getNombreDocumento();
    const fecha = new Date(saleCommon.fechaEmision || new Date());
    const moneda = (valor: number) =>
      `$ ${Number(valor || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    doc.setFillColor(64, 46, 114);
    doc.rect(0, 0, ancho, 42, 'F');

    const logo = await this.obtenerLogoPdf();
    if (logo) doc.addImage(logo, 'PNG', 14, 9, 25, 25);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(this.nombreEmpresaDocumento, logo ? 43 : 14, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `CUIT ${this.empresaDocumento.cuit || '-'} · Comprobante interno`,
      logo ? 43 : 14,
      25,
    );
    doc.text(
      this.contactoEmpresaDocumento || 'Sistema de gestión comercial',
      logo ? 43 : 14,
      30,
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(nombreDocumento.toUpperCase(), ancho - 14, 17, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Nº ${saleCommon.numero || 'S/N'}`, ancho - 14, 24, {
      align: 'right',
    });
    doc.text(fecha.toLocaleDateString('es-AR'), ancho - 14, 30, {
      align: 'right',
    });

    doc.setTextColor(39, 45, 58);
    doc.setDrawColor(225, 228, 235);
    doc.roundedRect(14, 50, ancho - 28, 27, 2, 2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(112, 120, 135);
    doc.text('CLIENTE', 18, 57);
    doc.text('CONDICIÓN DE VENTA', 118, 57);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(39, 45, 58);
    doc.setFontSize(10);
    doc.text(this.obtenerNombreCliente(), 18, 64);
    doc.setFontSize(8.5);
    doc.text(
      `CUIT/DNI: ${this.selectedClient?.cuit || '0'} · ${this.selectedClient?.address || 'Consumidor Final'}`,
      18,
      70,
    );
    doc.setFontSize(10);
    doc.text(
      saleCommon.condicionVenta === 'CTA_CTE' ? 'CUENTA CORRIENTE' : 'CONTADO',
      118,
      64,
    );
    doc.setFontSize(8.5);
    doc.text(`Emisión: ${fecha.toLocaleString('es-AR')}`, 118, 70);

    autoTable(doc, {
      startY: 85,
      head: [['DESCRIPCIÓN', 'CÓDIGO', 'CANT.', 'PRECIO UNIT.', 'IMPORTE']],
      body: saleCommon.ticketDetails.map((item) => [
        `${this.etiquetaTipoDetalleComprobante(item)} · ${this.descripcionDetalleComprobante(item)}`,
        item.tipoLinea === 'SERVICIO' ? '-' : (item.barCode || '-'),
        item.tipoLinea === 'SERVICIO' ? '1' : String(item.amount),
        moneda(item.salePrice),
        moneda(item.salePrice * item.amount),
      ]),
      theme: 'plain',
      margin: { left: 14, right: 14 },
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 3,
        textColor: [49, 56, 70],
      },
      headStyles: {
        fillColor: [64, 46, 114],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'left',
      },
      columnStyles: {
        2: { halign: 'center' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
      alternateRowStyles: { fillColor: [248, 247, 251] },
    });

    const finTabla = (doc as any).lastAutoTable.finalY + 8;
    const yTotal = Math.min(finTabla, alto - 52);
    doc.setFillColor(246, 244, 251);
    doc.roundedRect(112, yTotal, 84, 30, 2, 2, 'F');
    doc.setTextColor(94, 85, 111);
    doc.setFontSize(9);
    doc.text('SUBTOTAL', 118, yTotal + 9);
    doc.text(moneda(saleCommon.subTotal), 190, yTotal + 9, { align: 'right' });
    doc.setDrawColor(215, 210, 225);
    doc.line(118, yTotal + 13, 190, yTotal + 13);
    doc.setTextColor(64, 46, 114);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('TOTAL', 118, yTotal + 23);
    doc.text(moneda(saleCommon.total), 190, yTotal + 23, { align: 'right' });

    const paginas = doc.getNumberOfPages();
    for (let pagina = 1; pagina <= paginas; pagina++) {
      doc.setPage(pagina);
      doc.setDrawColor(225, 228, 235);
      doc.line(14, alto - 17, ancho - 14, alto - 17);
      doc.setTextColor(120, 125, 135);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(
        `${this.nombreEmpresaDocumento} · Documento generado por el sistema`,
        14,
        alto - 11,
      );
      doc.text(`Página ${pagina} de ${paginas}`, ancho - 14, alto - 11, {
        align: 'right',
      });
    }

    doc.save(
      `${nombreDocumento.replace(/\s+/g, '-').toLowerCase()}-${saleCommon.numero || 'sin-numero'}.pdf`,
    );
  }

  private obtenerLogoPdf(): Promise<string | null> {
    return firstValueFrom(this.administracionService.obtenerLogo())
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const lector = new FileReader();
            lector.onloadend = () => resolve(String(lector.result));
            lector.onerror = () => reject();
            lector.readAsDataURL(blob);
          }),
      )
      .catch(() =>
        fetch(CompanyDocumentConfig.logoUrl)
          .then((respuesta) => respuesta.blob())
          .then(
            (blob) =>
              new Promise<string>((resolve, reject) => {
                const lector = new FileReader();
                lector.onloadend = () => resolve(String(lector.result));
                lector.onerror = () => reject();
                lector.readAsDataURL(blob);
              }),
          )
          .catch(() => null),
      );
  }

  private get nombreEmpresaDocumento(): string {
    return (
      this.empresaDocumento.nombreFantasia ||
      this.empresaDocumento.name ||
      CompanyDocumentConfig.tradeName
    );
  }

  private get contactoEmpresaDocumento(): string {
    return [
      this.empresaDocumento.address,
      this.empresaDocumento.phone,
      this.empresaDocumento.email,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  // =====================================================
  // NOMBRE DOCUMENTO
  // =====================================================

  private getNombreDocumento(): string {
    switch (this.tipoDocumento) {
      case 'FACTURA_A':
        return 'Factura A';

      case 'FACTURA_B':
        return 'Factura B';

      case 'FACTURA_C':
        return 'Factura C';

      case 'PRESUPUESTO':
        return 'Presupuesto';

      case 'REMITO':
        return 'Remito';

      case 'NOTA_CREDITO_A':
        return 'Nota de Crédito A';

      case 'NOTA_CREDITO_B':
        return 'Nota de Crédito B';

      case 'NOTA_CREDITO_C':
        return 'Nota de Crédito C';

      case 'NOTA_DEBITO_A':
        return 'Nota de Débito A';

      case 'NOTA_DEBITO_B':
        return 'Nota de Débito B';

      case 'NOTA_DEBITO_C':
        return 'Nota de Débito C';

      default:
        return 'Comprobante';
    }
  }

  // =====================================================
  // NORMALIZAR MEDIO DE PAGO
  // =====================================================

  private normalizarMedioPago(
    medioPago: string | null | undefined,
  ): NonNullable<SaleCommon['medioPago']> {
    switch (medioPago) {
      case 'EFECTIVO':
      case 'TRANSFERENCIA':
      case 'MERCADO_PAGO':
      case 'DEBITO':
      case 'CREDITO':
      case 'TARJETA':
      case 'TARJETA_CREDITO':
      case 'TARJETA_DEBITO':
      case 'CHEQUE':
      case 'OTRO':
        return medioPago;
      default:
        return 'EFECTIVO';
    }
  }

  // =====================================================
  // CONSTRUIR VENTA
  // =====================================================

  buildSaleCommon(
    tipoCuenta: string,

    ctaCte: number | null,

    paymentMethod?: string | null,

    pagos?: PagoTicketRequest[],
  ): SaleCommon {
    // =============================================
    // CONDICIÓN DE VENTA
    // =============================================

    const condicionVenta = tipoCuenta === 'CTA_CTE' ? 'CTA_CTE' : 'CONTADO';

    // =============================================
    // MEDIO DE PAGO
    // =============================================

    const medioPago: SaleCommon['medioPago'] =
      pagos && pagos.length !== 1
        ? null
        : condicionVenta === 'CONTADO'
          ? this.normalizarMedioPago(
              pagos?.[0]?.medioPago ?? paymentMethod ?? this.medioPago,
            )
          : null;

    const totalACobrar = this.getTotalPrice() + this.totalGarantiasEnvases();
    // En cotizaciones sin pagos ingresados por el cajero, enviar un único pago
    // provisional sincronizado con el total vigente. Los pagos manuales se
    // conservan sin alteraciones para que el diálogo pueda exigir su actualización.
    const pagosPayload = pagos ?? (condicionVenta === 'CONTADO'
      ? [{ medioPago: (medioPago ?? 'EFECTIVO') as PagoTicketRequest['medioPago'], monto: totalACobrar, referencia: null }]
      : undefined);

    // =============================================
    // CONSTRUIR DOCUMENTO
    // =============================================

    const sale: SaleCommon = {
      modoFacturacion: this.modoFacturacion,
      ...(this.modoFacturacion === 'ARCA' && this.originalTicketId
        ? { originalTicketId: this.originalTicketId }
        : {}),

      // ===========================================
      // TIPO DOCUMENTO
      // ===========================================

      tipoDocumento: this.tipoDocumento,

      // ===========================================
      // CLIENTE
      // ===========================================

      client: this.selectedClient.id,

      // ===========================================
      // CUENTA CORRIENTE
      // ===========================================

      ctaCte: ctaCte,

      // ===========================================
      // CONDICIÓN
      // ===========================================

      condicionVenta: condicionVenta,

      // ===========================================
      // MEDIO DE PAGO
      // ===========================================

      ...(pagos && pagos.length > 1 ? {} : { medioPago }),

      pagos: pagosPayload,
      descuentoGlobalTipo: this.descuento?.scope === 'GLOBAL' ? this.descuento.type : null,
      descuentoGlobalValor: this.descuento?.scope === 'GLOBAL' ? Number(this.descuento.value.replace(',','.')) : null,

      // ===========================================
      // NÚMERO
      // ===========================================
      //
      // La numeración consecutiva la asigna el backend.
      // ===========================================

      numero: '',

      // ===========================================
      // OBSERVACIÓN
      // ===========================================

      observation: 'Observación de la venta',

      // ===========================================
      // IMPORTES
      // ===========================================

      subTotal: this.getTotalPrice(),

      total: totalACobrar,

      // ===========================================
      // DETALLES
      // ===========================================

      // Cotización y emisión comparten estrictamente la misma serialización.
      // En especial, un servicio no debe transportar el id sintético del carrito.
      ticketDetails: this.products.map(saleDetailPayload) as SaleCommon['ticketDetails'],
      envases: this.envasesGarantiasPayload(),
    };

    console.log('==========================================');

    console.log('DOCUMENTO A ENVIAR');

    console.log(sale);

    console.log('==========================================');

    return sale;
  }

  // =====================================================
  // GUARDAR DOCUMENTO
  // =====================================================

  private esConsumidorFinal(): boolean {
    const c = this.selectedClient;
    const cuit = String(c?.cuit ?? c?.cuitCuil ?? '').replace(/\D/g, '');
    return !!c && ((cuit.length > 0 && /^0+$/.test(cuit)) || c.condicionIva === 'CONSUMIDOR_FINAL' || /consumidor\s*final/i.test(String(c.name ?? '')));
  }

  get envasesFilas(): { type: Tipo; required: number }[] {
    if (!this.envasesService.activo()) return [];
    const totals = new Map<number, number>();
    this.products.forEach(product => {
      if (product.tipoLinea === 'SERVICIO') return;
      const link = this.envasesAsociaciones.find(a => a.product_id === product.id && (a.presentation_id == null || a.presentation_id === (product.presentationId ?? null)));
      if (link) totals.set(link.type_id, (totals.get(link.type_id) ?? 0) + Math.ceil(Number(product.quantity || 0) * Number(link.quantity || 0)));
    });
    return [...totals.entries()].map(([typeId, required]) => { const type = this.envasesTipos.find(t => t.id === typeId); return type ? { type, required } : null; }).filter((x): x is { type: Tipo; required: number } => !!x && x.required > 0);
  }

  private get envasesFilasPendientes(): { type: Tipo; required: number }[] {
    const cubiertas = new Map<number, number>();
    this.envasesGarantiasRapidas.forEach(garantia => {
      const typeId = Number(garantia.typeId);
      cubiertas.set(typeId, (cubiertas.get(typeId) ?? 0) + Number(garantia.quantity || 0));
    });
    return this.envasesFilas
      .map(fila => ({ ...fila, required: Math.max(0, fila.required - (cubiertas.get(fila.type.id) ?? 0)) }))
      .filter(fila => fila.required > 0);
  }

  async saveCommonSale(saleCommon: SaleCommon): Promise<void> {
    if (this.guardandoVenta) return;
    if (!this.selectedClient) {
      this.toastr.error('Debe seleccionar un cliente.');

      return;
    }

    this.guardandoVenta = true;
    this.ventaRequestId ??= crypto.randomUUID();

    console.log('==========================================');

    console.log('GUARDANDO DOCUMENTO');

    console.log('==========================================');

    console.log('Tipo documento:', this.tipoDocumento);

    console.log('Número:', saleCommon.numero);

    console.log('Cliente:', saleCommon.client);

    console.log('Condición:', saleCommon.condicionVenta);

    console.log('Medio pago:', saleCommon.medioPago);

    console.log('Total:', saleCommon.total);

    console.log('==========================================');

    const { numero: _numeroLocal, ...ventaSinNumero } = saleCommon;
    const requestVenta: any = {
      ...ventaSinNumero,
      requestId: this.ventaRequestId,
      puntoCajaId: this.puntoCajaId,
      ticketDetails: this.products.map(saleDetailPayload) as SaleCommon['ticketDetails'],
    };

    this.commonSale.saveCommon(requestVenta as SaleCommon).subscribe({
      // =============================================
      // ÉXITO
      // =============================================

      next: (response: SaleCommon) => {
        this.guardandoVenta = false;
        this.ventaRequestId = null;
        this.envasesGarantiasRapidas = [];
        console.log('==========================================');

        console.log('DOCUMENTO GENERADO CORRECTAMENTE');

        console.log('==========================================');

        console.log('Respuesta backend:', response);

        // =============================================
        // NÚMERO BACKEND
        // =============================================

        const numeroGenerado =
          response?.numero ??
          response?.number ??
          response?.numeroComprobante ??
          'Sin número asignado';

        // =============================================
        // ESTADO
        // =============================================

        const estadoGenerado =
          response?.estado ?? response?.state ?? this.obtenerEstadoDocumento();

        const numeroFinal =
          response?.numero ??
          response?.number ??
          response?.numeroComprobante ??
          numeroGenerado;

        const estadoFinal =
          response?.estado ?? response?.state ?? this.obtenerEstadoDocumento();

        console.log('==========================================');
        console.log('DOCUMENTO GENERADO CORRECTAMENTE');
        console.log('Tipo:', this.getNombreDocumento());
        console.log('Número:', numeroFinal);
        console.log('Estado:', estadoFinal);
        console.log('==========================================');

        this.toastr.success(
          this.modoFacturacion === 'ARCA'
            ? `Venta N° ${numeroFinal} registrada. Completá ahora la autorización fiscal.`
            : `${this.getNombreDocumento()} N° ${numeroFinal} generado correctamente.`,
        );

        // =============================================
        // GENERAR PDF
        // =============================================
        // El documento ya fue guardado correctamente
        // en el backend. Recién ahora generamos el PDF.
        // Usamos saleCommon porque contiene exactamente
        // los productos y totales que fueron enviados.
        // =============================================

        try {
          if (
            this.modoFacturacion === 'INTERNA' &&
            this.generarPdfAlGuardar &&
            response.id
          ) {
            this.dialog.open(ImptimirTicketComponent, {
              width: '560px', maxWidth: '96vw', disableClose: true,
              data: { tipo: 'VENTA', id: response.id, numero: String(numeroFinal) },
            });
          }
        } catch (pdfError: any) {
          console.error('Error generando PDF:', pdfError);

          this.toastr.warning(
            'El documento fue guardado, pero no se pudo generar el PDF.',
          );
        }

        // =============================================
        // LIMPIAR FORMULARIO
        // =============================================

        if (this.modoFacturacion === 'ARCA' && response.id) {
          const initialFiscal =
            response.fiscalDocument ||
            (response.fiscalStatus
              ? {
                  ticketId: response.id,
                  fiscalStatus: response.fiscalStatus,
                  modoFacturacion: 'ARCA' as const,
                }
              : undefined);
          this.dialog.open(FiscalStatusComponent, {
            width: '700px',
            maxWidth: '96vw',
            disableClose: true,
            data: { ticketId: response.id, document: initialFiscal },
          });
        }
        this.saleDraftSuppressed = true;
        clearTimeout(this.saleDraftTimer);
        try { if (this.saleDraftKey) localStorage.removeItem(this.saleDraftKey); } catch { /* la venta ya fue confirmada */ }
        this.limpiarVenta();
        this.saleDraftSuppressed = false;
        this.generarPdfAlGuardar = true;
      },
      error: (error: any) => {
        this.guardandoVenta = false;
        this.generarPdfAlGuardar = true;
        const mensaje =
          error?.error?.message ??
          error?.error?.error ??
          'No se pudo registrar la venta. Revisá los datos e intentá nuevamente.';
        this.toastr.error(mensaje);
      },
    });
  }

  // =====================================================
  // NOMBRE CLIENTE
  // =====================================================

  private obtenerNombreCliente(): string {
    if (!this.selectedClient) {
      return 'Consumidor Final';
    }

    const nombre = this.selectedClient.name ?? '';

    const apellido = this.selectedClient.lastName ?? '';

    const nombreCompleto = `${nombre} ${apellido}`.trim();

    return nombreCompleto || 'Consumidor Final';
  }

  // =====================================================
  // ESTADO DOCUMENTO
  // =====================================================

  private obtenerEstadoDocumento(): string {
    switch (this.tipoDocumento) {
      case 'PRESUPUESTO':
        return 'BORRADOR';

      case 'REMITO':
        return 'EMITIDO';

      case 'NOTA_CREDITO_A':
      case 'NOTA_CREDITO_B':
      case 'NOTA_CREDITO_C':
        return 'EMITIDO';

      case 'NOTA_DEBITO_A':
      case 'NOTA_DEBITO_B':
      case 'NOTA_DEBITO_C':
        return 'EMITIDO';

      case 'FACTURA_A':
      case 'FACTURA_B':
      case 'FACTURA_C':
        return 'PAGADO';

      default:
        return 'EMITIDO';
    }
  }

  // =====================================================
  // MENSAJE DOCUMENTO
  // =====================================================

  private obtenerMensajeDocumento(): string {
    switch (this.tipoDocumento) {
      case 'PRESUPUESTO':
        return 'El presupuesto fue generado. No afecta caja ni stock.';

      case 'REMITO':
        return 'El remito fue generado correctamente.';

      case 'NOTA_CREDITO_A':
      case 'NOTA_CREDITO_B':
      case 'NOTA_CREDITO_C':
        return 'La nota de crédito fue generada correctamente.';

      case 'NOTA_DEBITO_A':
      case 'NOTA_DEBITO_B':
      case 'NOTA_DEBITO_C':
        return 'La nota de débito fue generada correctamente.';

      case 'FACTURA_A':
      case 'FACTURA_B':
      case 'FACTURA_C':
        return 'La factura fue generada y procesada correctamente.';

      default:
        return 'El documento fue generado correctamente.';
    }
  }

  // =====================================================
  // ¿ACTUALIZA CAJA?
  // =====================================================

  private documentoActualizaCaja(): boolean | undefined {
    switch (this.tipoDocumento) {
      case 'FACTURA_A':
      case 'FACTURA_B':
      case 'FACTURA_C':
        return true;

      case 'PRESUPUESTO':
      case 'REMITO':
      case 'NOTA_CREDITO_A':
      case 'NOTA_CREDITO_B':
      case 'NOTA_CREDITO_C':
      case 'NOTA_DEBITO_A':
      case 'NOTA_DEBITO_B':
      case 'NOTA_DEBITO_C':
        return undefined;

      default:
        return undefined;
    }
  }

  // =====================================================
  // ¿ACTUALIZA STOCK?
  // =====================================================

  private documentoActualizaStock(): boolean | undefined {
    switch (this.tipoDocumento) {
      // =============================================
      // PRESUPUESTO
      // =============================================

      case 'PRESUPUESTO':
        return false;

      // =============================================
      // REMITO
      // =============================================

      case 'REMITO':
        return true;

      // =============================================
      // NOTA CRÉDITO
      // =============================================

      case 'NOTA_CREDITO_A':
      case 'NOTA_CREDITO_B':
      case 'NOTA_CREDITO_C':
        return true;

      // =============================================
      // NOTA DÉBITO
      // =============================================

      case 'NOTA_DEBITO_A':
      case 'NOTA_DEBITO_B':
      case 'NOTA_DEBITO_C':
        return true;

      // =============================================
      // FACTURAS
      // =============================================

      case 'FACTURA_A':
      case 'FACTURA_B':
      case 'FACTURA_C':
        return true;

      default:
        return undefined;
    }
  }

  // =====================================================
  // LIMPIAR VENTA
  // =====================================================

  private limpiarVenta(): void {
    this.products = [];

    // Estado efímero de la operación: nunca se hereda al próximo carrito.
    this.descuento = undefined;
    this.descuentosLinea.clear();
    this.cotizacion = undefined;
    this.cotizandoDescuento = false;
    this.cotizacionVersion++;

    this.code = '';

    this.productosEncontrados = [];

    this.mostrarResultados = false;

    this.indiceSeleccionado = -1;

    this.saleCommon = undefined;

    this.selectedClient = undefined;
    this.seleccionarConsumidorFinal();

    this.buscandoProductos = false;
  }

  // =====================================================
  // IMPRIMIR TICKET
  // =====================================================

  printTicket(saleCommon: SaleCommon, formato: 'A4' | 'TERMICA' = 'A4'): void {
    const styles = `

      <style>

        @page {
          margin: 0;
        }

        body {

          font-family: Arial, sans-serif;

          margin: 0;

          padding: 10px;

          ${formato === 'TERMICA' ? 'width: 58mm;' : 'width: auto;'}

          font-size:
            ${formato === 'TERMICA' ? '12px' : '14px'};

        }

        hr {

          border: none;

          border-top:
            1px dashed #000;

          margin: 5px 0;

        }

        .row {

          display: flex;

          justify-content:
            space-between;

        }

        .ticket-pagina {

          page-break-after:
            always;

        }

        table {

          width: 100%;

          border-collapse:
            collapse;

          font-size:
            ${formato === 'TERMICA' ? '11px' : '14px'};

        }

        th,
        td {

          padding:
            2px 4px;

        }

        th {

          text-align: left;

        }

      </style>

    `;

    const itemsHTML = `

      <table>

        <thead>

          <tr>

            <th>
              Producto
            </th>

            <th>
              Cant
            </th>

            <th>
              Precio
            </th>

            <th>
              SubTotal
            </th>

          </tr>

        </thead>

        <tbody>

          ${saleCommon.ticketDetails

            .map(
              (d) => `

                <tr>

                  <td>
                    ${this.etiquetaTipoDetalleComprobante(d)} · ${this.descripcionDetalleComprobante(d)}
                  </td>

                  <td>
                    ${d.tipoLinea === 'SERVICIO' ? '1' : d.amount}
                  </td>

                  <td>
                    $${d.price.toFixed(2)}
                  </td>

                  <td>
                    $${d.subTotal.toFixed(2)}
                  </td>

                </tr>

              `,
            )

            .join('')}

        </tbody>

      </table>

    `;

    const content = `

      <html>

        <head>

          ${styles}

        </head>

        <body

          onload="

            window.print();

            window.onafterprint =
              () => window.close();

          "

        >

          <div class="ticket-pagina">

            <h2
              style="
                text-align: center;
              "
            >
              ${this.nombreEmpresaDocumento}
            </h2>


            <p
              style="
                text-align: center;
              "
            >
              CUIT ${this.empresaDocumento.cuit || '-'}
            </p>


            <p
              style="
                text-align: center;
              "
            >
              COMPROBANTE NO VALIDO COMO FACTURA X
            </p>


            <hr>


            <p>

              Documento:
              ${this.getNombreDocumento()}

            </p>


            <p>

              Ticket N°:
              ${saleCommon.numero}

            </p>


            <p>

              Cliente:
              ${this.selectedClient?.name}

            </p>


            <p>

              Fecha:
              ${new Date().toLocaleString()}

            </p>


            <hr>


            ${itemsHTML}


            <hr>


            <div class="row">

              <strong>
                Total:
              </strong>

              <strong>
                $${saleCommon.total.toFixed(2)}
              </strong>

            </div>


            <hr>


            <p
              style="
                text-align: center;
              "
            >
              ¡Gracias por su compra!
            </p>


          </div>

        </body>

      </html>

    `;

    const popupWin = window.open('', '_blank', 'width=250,height=600');

    if (popupWin) {
      popupWin.document.open();

      popupWin.document.write(content);

      popupWin.document.close();
    }
  }

  // =====================================================
  // AUMENTAR CANTIDAD
  // =====================================================

  remainingStock(product: ProductItemSale): number {
    return effectiveCartStock(product) - reservedBaseStock(this.products, product);
  }

  increaseQuantity(product: ProductItemSale): void {
    const factor = product.conversionFactor || 1;
    if (canAddBaseStock(this.products, product, factor)) {
      product.quantity++;
      if (product.advancedSale) {
        product.baseQuantity = (product.baseQuantity || 0) + factor;
        if (product.cartUnitSymbol) product.cartQuantity = product.baseQuantity;
        product.displayQuantity =
          `${product.quantity} ${product.displayQuantity?.replace(/^\S+\s*/, '') || ''}`.trim();
      }
      if (this.debeRecotizar()) this.aplicarDescuentosYRecotizar();
    } else {
      this.toastr.warning('No hay más stock disponible.');
    }
  }

  // =====================================================
  // DISMINUIR CANTIDAD
  // =====================================================

  decreaseQuantity(product: ProductItemSale): void {
    if (product.quantity > 1) {
      product.quantity--;
      if (product.advancedSale)
        product.baseQuantity = Math.max(
          0,
          (product.baseQuantity || 0) - (product.conversionFactor || 1),
        );
      if (product.cartUnitSymbol) product.cartQuantity = product.baseQuantity;
      if (this.debeRecotizar()) this.aplicarDescuentosYRecotizar();

      return;
    }

    this.deleteProduct(product);
  }

  // =====================================================
  // TEXTO BOTÓN
  // =====================================================

  get textoAccionDocumento(): string {
    switch (this.tipoDocumento) {
      case 'FACTURA_A':
      case 'FACTURA_B':
      case 'FACTURA_C':
        return 'Cobrar venta';

      case 'PRESUPUESTO':
        return 'Generar presupuesto';

      case 'REMITO':
        return 'Generar remito';

      case 'NOTA_CREDITO_A':
      case 'NOTA_CREDITO_B':
      case 'NOTA_CREDITO_C':
        return 'Generar nota de crédito';

      case 'NOTA_DEBITO_A':
      case 'NOTA_DEBITO_B':
      case 'NOTA_DEBITO_C':
        return 'Generar nota de débito';

      default:
        return 'Generar documento';
    }
  }

  // =====================================================
  // ICONO BOTÓN
  // =====================================================

  get iconoAccionDocumento(): string {
    switch (this.tipoDocumento) {
      case 'FACTURA_A':
      case 'FACTURA_B':
      case 'FACTURA_C':
        return 'payments';

      case 'PRESUPUESTO':
        return 'request_quote';

      case 'REMITO':
        return 'local_shipping';

      case 'NOTA_CREDITO_A':
      case 'NOTA_CREDITO_B':
      case 'NOTA_CREDITO_C':
        return 'assignment_return';

      case 'NOTA_DEBITO_A':
      case 'NOTA_DEBITO_B':
      case 'NOTA_DEBITO_C':
        return 'request_quote';

      default:
        return 'description';
    }
  }
}
