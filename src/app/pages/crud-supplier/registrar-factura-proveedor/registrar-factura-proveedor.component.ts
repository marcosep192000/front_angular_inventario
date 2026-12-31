import {
  ChangeDetectorRef,
  HostListener,
  OnDestroy,
  Component,
  OnInit,
  ViewChild
} from '@angular/core';

import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';

import {
  MatDialog,
  MatDialogModule
} from '@angular/material/dialog';

import {
  ToastrModule,
  ToastrService
} from 'ngx-toastr';

import {
  FormFacturaDatosProveedorComponent
} from './form-factura-datos-proveedor/form-factura-datos-proveedor.component';

import {
  RegistrarDetalleFacturaProveedorComponent
} from './registrar-detalle-factura-proveedor/registrar-detalle-factura-proveedor.component';

import {
  SupplierPaymentService
} from '../../../services/supplier-payment.service';

import {
  SpinnerComponent
} from '../../../shared/spinner/spinner.component';

import {
  DialogGenericComponent
} from '../../../shared/genericsComponents/dialog-generic/dialog-generic.component';

import {
  ProductItemBuy
} from '../../../interfaces/ProductItemBuy';

import {
  ImpuestosFacturaComponent,
  ImpuestoFacturaProveedor
} from './impuestos-factura/impuestos-factura.component';
import { supplierInvoiceErrorMessage } from './supplier-invoice-loading.utils';
import { moneyCentsToApi, subtractMoneyCents, sumMoneyCents, toMoneyCents } from '../../../shared/utils/money';
import { AdministracionService } from '../../../services/administracion.service';
import { TokenService } from '../../../services/token.service';


@Component({
  selector: 'app-registrar-factura-proveedor',

  standalone: true,

  imports: [

    CommonModule, MatButtonModule,

    FormFacturaDatosProveedorComponent,

    RegistrarDetalleFacturaProveedorComponent,

    ImpuestosFacturaComponent,

    ToastrModule,

    SpinnerComponent,

    MatDialogModule

  ],

  templateUrl:
    './registrar-factura-proveedor.component.html',

  styleUrl:
    './registrar-factura-proveedor.component.css'
})
export class RegistrarFacturaProveedorComponent
  implements OnInit, OnDestroy {

  draftLoading = true;
  draftPending = false;
  private draftKey = '';
  private draftTimer?: ReturnType<typeof setTimeout>;
  private draftRestoring = false;
  private draftSuppressed = false;
  private draftDiscarded = false;
  private userEditedDraft = false;
  get mostrarBorradorProveedor(): boolean { return this.draftPending && !!this.draftKey; }

  @HostListener('input') @HostListener('change') onDraftInput(): void { if (this.draftSuppressed || this.draftRestoring) return; this.userEditedDraft = true; this.draftDiscarded = false; this.scheduleDraft(); }
  private get pendiente(): boolean {
    if (this.draftPending || this.draftSuppressed || this.draftRestoring || this.draftDiscarded) return false;
    const cabecera = this.datosProveedorComponent?.formInvoice;
    return !!(this.guardando || this.productos.length || this.impuestos.length || cabecera?.dirty ||
      this.userEditedDraft && this.esBorradorSignificativo({
        header: cabecera?.getRawValue(), code: this.datosDetallesProveedorComponent?.code,
        nuevoTipo: this.impuestosComponent?.nuevoTipo, nuevoImporte: this.impuestosComponent?.nuevoImporte
      }));
  }

  confirmarSalida(): boolean {
    if (!this.pendiente) return true;
    this.saveDraft();
    return window.confirm('La factura de proveedor todavía no está registrada. ¿Querés salir de la carga?');
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent): void {
    this.saveDraft();
    if (this.pendiente) { event.preventDefault(); event.returnValue = true; }
  }
  ngOnDestroy(): void { this.saveDraft(); }
  private scheduleDraft(): void {
    if (this.draftPending || this.draftLoading || this.draftRestoring || this.draftSuppressed) return;
    clearTimeout(this.draftTimer); this.draftTimer = setTimeout(() => this.saveDraft(), 500);
  }
  private saveDraft(): void {
    clearTimeout(this.draftTimer);
    const header = this.datosProveedorComponent?.formInvoice;
    const detail = this.datosDetallesProveedorComponent; const taxes = this.impuestosComponent;
    if (!this.userEditedDraft || this.draftDiscarded || !this.draftKey || this.draftPending || this.draftLoading || this.draftRestoring || this.draftSuppressed || !header || !detail || !taxes) return;
    const data = {
      header: header.getRawValue(), products: detail.products, code: detail.code, ajusteManualActivo: this.ajusteManualActivo,
      taxes: taxes.impuestos, nuevoTipo: taxes.nuevoTipo, nuevoDescripcion: taxes.nuevoDescripcion,
      nuevoPorcentaje: taxes.nuevoPorcentaje, nuevoImporte: taxes.nuevoImporte
    };
    if (!this.esBorradorSignificativo(data)) { try { localStorage.removeItem(this.draftKey); } catch {} return; }
    try { localStorage.setItem(this.draftKey, JSON.stringify(data)); } catch { this.toast.warning('No se pudo guardar el borrador.'); }
  }
  private esBorradorSignificativo(data: any): boolean { const h = data?.header || {}; const pf = data?.productForm || {}; const today = new Date().toISOString().slice(0, 10); const dateOnly = (v: any) => v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').split('T')[0]; const fechaAutomatica = !h.dateOfEntry || dateOnly(h.dateOfEntry) === today; const vencimientoAutomatico = h.tipoDeCuentaEnum === 'CONTADO' && (!h.dueDate || dateOnly(h.dueDate) === today); const formaPagoEditada = !!h.tipoDeCuentaEnum && h.tipoDeCuentaEnum !== 'CONTADO'; return !!String(h.idInvoice || '').trim() || !!h.provider || !!h.montoTotal || formaPagoEditada || (!fechaAutomatica && !!h.dateOfEntry) || (!vencimientoAutomatico && !!h.dueDate) || (Array.isArray(data?.products) && data.products.length > 0) || (Array.isArray(data?.taxes) && data.taxes.length > 0) || !!String(data?.code || '').trim() || !!data?.nuevoTipo || data?.nuevoImporte != null || !!data?.nuevoDescripcion ||
      data?.nuevoPorcentaje != null || !!h.observacionRedondeo || (!!data?.showForm && Number(pf.quantity) > 0); }
  continuarBorrador(): void {
    if (!this.draftKey || !this.datosProveedorComponent?.formInvoice || !this.datosDetallesProveedorComponent || !this.impuestosComponent) return;
    try { const d = JSON.parse(localStorage.getItem(this.draftKey) || 'null'); if (!d) return; this.draftRestoring = true;
      this.datosProveedorComponent.formInvoice.patchValue(d.header, { emitEvent: false }); this.datosProveedor = { ...d.header }; this.previousProviderId = d.header.provider ? Number(d.header.provider) : null;
      this.datosProveedorComponent.selectedPaymentTerm = d.header.tipoDeCuentaEnum || '';
      const detail = this.datosDetallesProveedorComponent;
      detail.products = d.products || [];
      setTimeout(() => { if (!detail.code) detail.code = d.code || ''; });
      const taxes = this.impuestosComponent;
      taxes.impuestos = d.taxes || [];
      taxes.nuevoTipo = d.nuevoTipo || '';
      taxes.nuevoDescripcion = d.nuevoDescripcion || '';
      taxes.nuevoPorcentaje = d.nuevoPorcentaje ?? null;
      taxes.nuevoImporte = d.nuevoImporte ?? null;
      this.productos = [...detail.products];
      this.impuestos = [...taxes.impuestos];
      this.showFormSubtotal = this.productos.length > 0;
      this.ajusteManualActivo = !!d.ajusteManualActivo;
      this.calcularTotales();
      this.draftPending = false;
      this.userEditedDraft = true;
      // Compatibilidad con borradores del formulario anterior.
      if (d.showForm && d.product && d.productForm) {
        const pf = d.productForm;
        detail.recuperarLinea({ ...d.product, tipoLinea: 'PRODUCTO', quantity: pf.quantity,
          precioLista: pf.price, precioIncluyeIva: pf.precioIncluyeIva, iva: pf.iva,
          description: pf.description, presentationId: pf.presentationId, descuentos: d.descuentos || [],
          productSupplierId: d.selectedProductSupplier?.id, supplierBarcode: d.selectedProductSupplier?.supplierBarcode,
          supplierProductCode: d.searchMode === 'supplier' ? d.code : null,
          supplierLinked: !!d.selectedProductSupplier, linkExistingProduct: d.searchMode === 'supplier' && !d.selectedProductSupplier });
      } else setTimeout(() => detail.enfocar());
    } catch { this.toast.error('No se pudo recuperar el borrador.'); } finally { this.draftRestoring = false; }
  }
  descartarBorrador(): void {
    this.draftSuppressed = true;
    this.draftDiscarded = true;
    clearTimeout(this.draftTimer);
    try {
      if (this.draftKey) localStorage.removeItem(this.draftKey);
      this.draftPending = false;
      this.userEditedDraft = false;
      this.resetFormulario();
    } catch { this.toast.error('No se pudo descartar el borrador.'); }
    finally { this.userEditedDraft = false; this.draftSuppressed = false; }
  }


  // =========================================================
  // REFERENCIAS
  // =========================================================

  @ViewChild('childRef')
  datosProveedorComponent!:
    FormFacturaDatosProveedorComponent;


  @ViewChild('childRefDetalle')
  datosDetallesProveedorComponent!:
    RegistrarDetalleFacturaProveedorComponent;


  @ViewChild(ImpuestosFacturaComponent)
  impuestosComponent?:
    ImpuestosFacturaComponent;


  // =========================================================
  // DATOS PROVEEDOR
  // =========================================================

  datosProveedor: any = null;

  private previousProviderId: number | null = null;

  private confirmingProviderChange = false;


  // =========================================================
  // PRODUCTOS
  // =========================================================

  productos:
    ProductItemBuy[] = [];


  // =========================================================
  // IMPUESTOS
  // =========================================================

  impuestos:
    ImpuestoFacturaProveedor[] = [];


  impuestosTotal = 0;


  // =========================================================
  // TOTALES
  // =========================================================

  subtotalFactura = 0;

  totalIva = 0;

  totalFactura = 0;

  ajusteManualActivo = false;
  ajusteManualConfirmado = false;
  private totalCalculadoAlConfirmar: number | null = null;


  get totalCalculado(): number {
    return this.sumarImportesFinales([this.subtotalFactura, this.totalIva, this.impuestosTotal]);

  }


  get totalFacturaFisica(): number | null {

    const monto = toMoneyCents(this.datosProveedor?.montoTotal);
    return monto !== null && monto >= 0n ? moneyCentsToApi(monto) : null;

  }


  get ajusteRedondeo(): number {

    if (this.totalFacturaFisica === null) {
      return 0;
    }

    const totalFisico = toMoneyCents(this.totalFacturaFisica);
    const totalCalculado = toMoneyCents(this.totalCalculado);
    return totalFisico === null || totalCalculado === null
      ? 0
      : moneyCentsToApi(subtractMoneyCents(totalFisico, totalCalculado));

  }

  get descuentoFacturaDetectado(): number {
    return this.ajusteRedondeo < -0.01 ? Math.abs(this.ajusteRedondeo) : 0;
  }

  get diferenciaFacturaPositiva(): number {
    return this.ajusteRedondeo > 0.01 ? this.ajusteRedondeo : 0;
  }

  get requiereMotivo(): boolean {
    return this.showFormSubtotal && this.ajusteRedondeo !== 0;
  }

  get clasificacionAjusteManual(): 'REDONDEO_MENOR' | 'MODERADA' | 'IMPORTANTE' | null {
    const diferencia = Math.abs(this.ajusteRedondeo);
    if (diferencia <= 1) return 'REDONDEO_MENOR';
    return diferencia <= Math.abs(this.totalCalculado) * 0.01 ? 'MODERADA' : 'IMPORTANTE';
  }

  get etiquetaClasificacionAjusteManual(): string {
    return ({
      REDONDEO_MENOR: 'Redondeo menor',
      MODERADA: 'Diferencia moderada',
      IMPORTANTE: 'Diferencia importante',
    } as const)[this.clasificacionAjusteManual ?? 'REDONDEO_MENOR'];
  }

  get esAdministrador(): boolean {
    return this.tokenService.getAuthorities().some(rol => rol === 'ADMIN' || rol === 'ROLE_ADMIN');
  }


  // =========================================================
  // ESTADO
  // =========================================================

  showFormSubtotal = false;

  guardando = false;


  // =========================================================
  // CONSTRUCTOR
  // =========================================================

  constructor(

    private invoiceService:
      SupplierPaymentService,

    private toast:
      ToastrService,

    private dialog:
      MatDialog,

    private administracion: AdministracionService,
    private tokenService: TokenService,

    private cdRef:
      ChangeDetectorRef

  ) {}


  // =========================================================
  // INIT
  // =========================================================

  ngOnInit(): void {
    const usuario = this.tokenService.getUserId() || this.tokenService.getUserName();
    if (!usuario) { this.draftLoading = false; return; }
    this.administracion.obtenerEmpresa().subscribe({
      next: empresa => { this.draftLoading = false; if (!empresa?.id) return; this.draftKey = `pixels:factura-proveedor:${empresa.id}:${encodeURIComponent(String(usuario))}:factura`; try { const raw = localStorage.getItem(this.draftKey); if (raw) { const draft = JSON.parse(raw); this.draftPending = this.esBorradorSignificativo(draft); if (!this.draftPending) localStorage.removeItem(this.draftKey); } } catch { this.toast.warning('No se puede acceder a los borradores.'); } },
      error: () => { this.draftLoading = false; }
    });

  }


  // =========================================================
  // DATOS CABECERA
  // =========================================================

  datosHijo1Change(
    datos: any
  ): void {

    this.scheduleDraft();

    if (this.datosProveedorComponent?.formInvoice?.dirty) this.onDraftInput();
    const nextProviderId = datos?.provider ? Number(datos.provider) : null;

    if (
      !this.confirmingProviderChange &&
      this.previousProviderId &&
      nextProviderId &&
      nextProviderId !== this.previousProviderId &&
      this.productos.length > 0
    ) {
      const previousProviderId = this.previousProviderId;
      this.confirmingProviderChange = true;
      this.dialog.open(DialogGenericComponent, {
        disableClose: true,
        width: '460px',
        data: {
          component: '', data: 'Cambiar proveedor', state: 'Cambiar proveedor', icon: '',
          message: 'Al cambiar el proveedor se eliminarán los artículos cargados de esta factura. ¿Deseás continuar?',
        },
      }).afterClosed().subscribe(confirmed => {
        this.confirmingProviderChange = false;
        if (confirmed === true) {
          this.previousProviderId = nextProviderId;
          this.datosProveedor = datos;
          this.datosDetallesProveedorComponent?.resetListaProductos();
        } else {
          this.datosProveedorComponent?.formInvoice.patchValue({ provider: previousProviderId });
        }
      });
      return;
    }

    const montoAnterior = Number(this.datosProveedor?.montoTotal);
    const montoIngresado = Number(datos?.montoTotal);
    const cambioMonto = Number.isFinite(montoIngresado) && montoIngresado !== montoAnterior;
    const hayDiferencia = Number.isFinite(montoIngresado)
      && Math.abs(montoIngresado - this.totalCalculado) > 0.001;

    if (cambioMonto && (this.productos.length > 0 || this.datosProveedorComponent?.formInvoice?.get('montoTotal')?.dirty)) {
      this.ajusteManualActivo = hayDiferencia;
      this.ajusteManualConfirmado = false;
      this.totalCalculadoAlConfirmar = null;
    }

    this.datosProveedor = datos;

    this.previousProviderId = nextProviderId;

    console.log(
      'Datos proveedor:',
      this.datosProveedor
    );

  }


  // =========================================================
  // PRODUCTOS
  // =========================================================

  datosHijo2Change(
    productos: ProductItemBuy[]
  ): void {
    this.onDraftInput();

    this.productos =
      productos ?? [];


    this.showFormSubtotal =
      this.productos.length > 0;


    this.calcularTotales();


    console.log(
      'Productos:',
      this.productos
    );


    this.cdRef.detectChanges();

  }


  // =========================================================
  // IMPUESTOS
  // =========================================================

  datosImpuestosChange(
    impuestos: ImpuestoFacturaProveedor[]
  ): void {
    if (impuestos.length || this.impuestos.length) this.onDraftInput();

    this.impuestos =
      impuestos ?? [];


    this.impuestosTotal =
      this.impuestos.reduce(

        (
          total,
          impuesto
        ) =>

          total +
          (
            Number(
              impuesto.importe
            ) || 0
          ),

        0

      );


    this.calcularTotales();


    this.cdRef.detectChanges();

  }


  // =========================================================
  // CALCULAR TOTALES
  // =========================================================

  private calcularTotales(): void {

    this.subtotalFactura = 0;

    this.totalIva = 0;


    // =======================================================
    // IMPUESTOS
    // =======================================================

    this.impuestosTotal =
      this.impuestos.reduce(

        (
          total,
          impuesto
        ) =>

          total +
          (
            Number(
              impuesto.importe
            ) || 0
          ),

        0

      );


    // =======================================================
    // PRODUCTOS
    // =======================================================

    for (
      const producto
      of this.productos
    ) {

      const cantidad =
        Number(
          producto.quantity
        ) || 0;


      /*
       * -----------------------------------------------------
       * PRECIO
       * -----------------------------------------------------
       *
       * Actualmente ProductItemBuy utiliza price.
       *
       * Si el hijo ya entrega el precio final después
       * de descuentos, usamos ese valor.
       *
       * Si además entrega descuentos, intentamos
       * calcularlos para evitar doble aplicación.
       */

      const precio =
        this.obtenerPrecioBase(
          producto
        );


      const subtotalLinea =
        precio *
        cantidad;


      // =====================================================
      // IVA
      // =====================================================

      const iva =
        Number(
          producto.iva
        ) || 0;


      const importeIva =
        (
          subtotalLinea *
          iva
        ) / 100;


      // =====================================================
      // ACUMULAR
      // =====================================================

      this.subtotalFactura +=
        subtotalLinea;


      this.totalIva +=
        importeIva;

    }


    // =======================================================
    // REDONDEAR
    // =======================================================

    this.subtotalFactura =
      this.redondear(
        this.subtotalFactura
      );


    this.totalIva =
      this.redondear(
        this.totalIva
      );

    this.subtotalFactura = this.sumarImportesFinales(this.productos.map(producto => producto.subtotalNeto));
    this.totalIva = this.sumarImportesFinales(this.productos.map(producto => producto.importeIva));
    this.impuestosTotal = this.sumarImportesFinales(this.impuestos.map(impuesto => impuesto.importe));


    this.impuestosTotal =
      this.redondear(
        this.impuestosTotal
      );


    // =======================================================
    // TOTAL FINAL
    // =======================================================

    this.totalFactura =
      this.totalCalculado;

    this.sincronizarMontoTotalAutomatico();

  }

  private sincronizarMontoTotalAutomatico(): void {
    if (this.ajusteManualActivo) {
      if (this.ajusteManualConfirmado && this.totalCalculadoAlConfirmar !== this.totalCalculado) {
        this.ajusteManualConfirmado = false;
        this.totalCalculadoAlConfirmar = null;
      }
      return;
    }

    const montoTotal = this.totalCalculado;
    this.datosProveedor = { ...(this.datosProveedor || {}), montoTotal };
    this.datosProveedorComponent?.formInvoice.get('montoTotal')?.setValue(montoTotal, { emitEvent: false });
  }

  confirmarAjusteManual(confirmado: boolean): void {
    this.ajusteManualConfirmado = confirmado;
    this.totalCalculadoAlConfirmar = confirmado ? this.totalCalculado : null;
  }

  private validarAjusteManual(): boolean {
    if (this.ajusteRedondeo === 0) {
      return true;
    }

    if (!this.ajusteManualActivo || !this.ajusteManualConfirmado) {
      this.toast.error('Confirmá explícitamente el ajuste manual del total.');
      return false;
    }

    if (!this.datosProveedor?.observacionRedondeo?.trim()) {
      this.toast.error('Indicá el motivo del ajuste manual.');
      return false;
    }

    if (this.clasificacionAjusteManual === 'IMPORTANTE' && !this.esAdministrador) {
      this.toast.error('Un ajuste manual importante requiere autorización ADMIN.');
      return false;
    }

    return true;
  }


  // =========================================================
  // OBTENER PRECIO
  // =========================================================

  private obtenerPrecioBase(
    producto: ProductItemBuy
  ): number {

    const productoAny =
      producto as any;


    const precio =
      Number(
        productoAny.price
      ) || 0;


    /*
     * -------------------------------------------------------
     * DESCUENTOS
     * -------------------------------------------------------
     *
     * Si el componente de detalle ya entrega price
     * con descuentos aplicados, no volvemos a descontar.
     *
     * Por eso price sigue siendo la fuente principal.
     *
     * Los descuentos se conservan dentro del detalle
     * que se envía al backend.
     */

    return precio;

  }


  // =========================================================
  // REDONDEAR
  // =========================================================

  private sumarImportesFinales(importes: unknown[]): number {
    const centavos = importes
      .map(importe => toMoneyCents(importe))
      .filter((importe): importe is bigint => importe !== null);
    return moneyCentsToApi(sumMoneyCents(centavos));
  }

  private redondear(
    valor: number
  ): number {

    return Math.round(

      (
        Number(valor) +
        Number.EPSILON
      ) * 100

    ) / 100;

  }


  // =========================================================
  // VALIDAR PROVEEDOR
  // =========================================================

  private validarDatosProveedor(): boolean {

    if (
      !this.datosProveedor
    ) {

      this.toast.error(
        'Debes completar los datos de la factura.'
      );

      return false;

    }


    if (

      !this.datosProveedor.idInvoice ||

      !this.datosProveedor.provider ||

      !this.datosProveedor.tipoDeCuentaEnum

    ) {

      this.toast.error(
        'Completa proveedor, comprobante y forma de pago.'
      );

      return false;

    }


    return true;

  }


  // =========================================================
  // VALIDAR PRODUCTOS
  // =========================================================

  private validarProductos(): boolean {

    if (
      !this.productos ||
      this.productos.length === 0
    ) {

      this.toast.error('Debes agregar al menos un producto, gasto o servicio a la factura.');

      return false;

    }


    return true;

  }


  // =========================================================
  // CREAR FACTURA - DIALOG
  // =========================================================

  crearFacturaDialog(): void {

    if (
      !this.validarDatosProveedor()
    ) {

      return;

    }


    if (
      !this.validarProductos()
    ) {

      return;

    }


    this.calcularTotales();


    const totalFacturaFisica =
      this.totalFacturaFisica;


    if (
      totalFacturaFisica === null ||
      totalFacturaFisica <= 0
    ) {

      this.toast.error(
        'Indicá el total impreso en la factura física.'
      );

      return;

    }

    if (!this.validarAjusteManual()) {
      return;
    }


    this.dialog

      .open(
        DialogGenericComponent,
        {

          disableClose:
            true,

          autoFocus:
            true,

          hasBackdrop:
            true,

          closeOnNavigation:
            false,

          data: {

            component:
              '',

            data:
              'Crear Factura',

            state:
              'crear',

            icon:
              '',

            message:

              `Vas a registrar la factura por un total de ` +

              `${totalFacturaFisica.toLocaleString(
                'es-AR',
                {
                  style:
                    'currency',

                  currency:
                    'ARS'
                }
              )}. ¿Continuar?`

          }

        }

      )

      .afterClosed()

      .subscribe(
        resultado => {

          if (
            resultado === true
          ) {

            this.crearFactura();

          }

        }
      );

  }


  // =========================================================
  // CREAR FACTURA
  // =========================================================

  private crearFactura(): void {

    if (
      this.guardando
    ) {

      return;

    }


    if (
      !this.validarDatosProveedor()
    ) {

      return;

    }


    if (
      !this.validarProductos()
    ) {

      return;

    }


    // =======================================================
    // RECALCULAR
    // =======================================================

    this.calcularTotales();


    if (
      this.totalFacturaFisica === null ||
      this.totalFacturaFisica <= 0
    ) {

      this.toast.error(
        'El total de la factura debe ser mayor a cero.'
      );

      return;

    }

    if (!this.validarAjusteManual()) {
      return;
    }


    // =======================================================
    // CONSTRUIR DETALLES
    // =======================================================

    const detalles =
      this.productos.map(
        producto => {

          const precio =
            Number(
              producto.price
            ) || 0;


          const cantidad =
            Number(
              producto.quantity
            ) || 0;


          const iva =
            Number(
              producto.iva
            ) || 0;


          return {

            /*
             * Conservamos todos los datos
             * que ya entrega el componente hijo.
             */

            ...producto,


            price:
              precio,


            quantity:
              cantidad,


            iva:
              iva,

            precioIncluyeIva:
              Boolean((producto as any).precioIncluyeIva),


            // La alícuota de la línea es la fuente de verdad; el catálogo
            // puede conservar otra alícuota histórica del producto.
            tipoIva:
              this.obtenerTipoIva(
                iva
              ),


            totalStock: producto.tipoLinea === 'GASTO_SERVICIO' ? 0 : producto.totalStock
          };

        }
      );


    // =======================================================
    // IMPUESTOS
    // =======================================================

    const impuestosRequest =
      this.impuestos.map(
        impuesto => ({

          tipo:
            impuesto.tipo,

          descripcion:
            impuesto.descripcion,

          porcentaje:
            impuesto.porcentaje == null ? null : Number(impuesto.porcentaje),

          baseImponible:
            impuesto.baseImponible == null ? null : Number(impuesto.baseImponible),

          importe:
            impuesto.importe == null ? null : Number(impuesto.importe)

        })
      );


    // =======================================================
    // FACTURA
    // =======================================================

    const factura = {

      // -----------------------------------------------------
      // CABECERA
      // -----------------------------------------------------

      idInvoice:
        this.datosProveedor.idInvoice,


      dateOfEntry:
        this.formatearFecha(
          this.datosProveedor.dateOfEntry
        ),


      dueDate:

        this.datosProveedor.dueDate

          ? this.formatearFecha(
              this.datosProveedor.dueDate
            )

          : null,


      payDay:
        null,


      provider:
        Number(
          this.datosProveedor.provider
        ),


      tipoDeCuentaEnum:
        this.datosProveedor.tipoDeCuentaEnum,


      payamentStatus:
        false,


      // -----------------------------------------------------
      // TOTALES
      // -----------------------------------------------------

      subtotalNeto:
        this.subtotalFactura,


      ivaTotal:
        this.totalIva,


      totalCalculado:
        this.totalCalculado,


      montoTotal:
        this.totalFacturaFisica,

      redondeo:
        this.ajusteRedondeo,

      ajusteManualConfirmado:
        this.ajusteRedondeo !== 0
          ? this.ajusteManualConfirmado
          : null,


      observacionRedondeo:
        this.ajusteRedondeo !== 0
          ? this.datosProveedor.observacionRedondeo?.trim() || null
          : null,


      /*
       * Compatibilidad con código anterior
       */

      amount:
        this.subtotalFactura,


      // -----------------------------------------------------
      // IMPUESTOS
      // -----------------------------------------------------

      impuestos:
        impuestosRequest,


      // -----------------------------------------------------
      // PRODUCTOS
      // -----------------------------------------------------

      invoiceDetailsProviders:
        detalles

    };


    // =======================================================
    // DEBUG
    // =======================================================

    console.log(
      '======================================'
    );


    console.log(
      'FACTURA A ENVIAR'
    );


    console.log(
      JSON.stringify(
        factura,
        null,
        2
      )
    );


    console.log(
      '======================================'
    );


    // =======================================================
    // GUARDAR
    // =======================================================

    this.guardando =
      true;


    this.invoiceService

      .createPaymentSupplier(
        factura as any
      )

      .subscribe({

        next:
          respuesta => {

            console.log(
              'Factura creada:',
              respuesta
            );


            this.toast.success(
              'Factura registrada correctamente.'
            );


            this.draftSuppressed = true;
            clearTimeout(this.draftTimer);
            try { if (this.draftKey) localStorage.removeItem(this.draftKey); } catch { /* conservar flujo confirmado */ }
            this.resetFormulario();
            this.userEditedDraft = false;
            this.draftSuppressed = false;


            this.guardando =
              false;

          },


        error:
          error => {

            console.error(
              'Error al registrar factura:',
              error
            );


            this.guardando =
              false;


            const mensaje =
              this.mensajeErrorFactura(error);


            this.toast.error(
              mensaje
            );

          }

      });

  }


  // =========================================================
  // FORMATEAR FECHA
  // =========================================================

  private formatearFecha(
    fecha: any
  ): string | null {

    if (
      !fecha
    ) {

      return null;

    }


    if (
      typeof fecha === 'string'
    ) {

      return fecha.includes('T')

        ? fecha.split('T')[0]

        : fecha;

    }


    if (
      fecha instanceof Date
    ) {

      const year =
        fecha.getFullYear();


      const month =
        String(
          fecha.getMonth() + 1
        ).padStart(
          2,
          '0'
        );


      const day =
        String(
          fecha.getDate()
        ).padStart(
          2,
          '0'
        );


      return `${year}-${month}-${day}`;

    }


    return null;

  }

  private mensajeErrorFactura(error: any): string {
    return supplierInvoiceErrorMessage(error, 'No se pudo registrar la factura.');
  }


  // =========================================================
  // RESET COMPLETO
  // =========================================================

  private resetFormulario(): void {

    this.datosProveedor =
      null;

    this.previousProviderId = null;


    this.productos =
      [];


    this.impuestos =
      [];


    this.subtotalFactura =
      0;


    this.totalIva =
      0;


    this.impuestosTotal =
      0;


    this.totalFactura =
      0;

    this.ajusteManualActivo = false;
    this.ajusteManualConfirmado = false;
    this.totalCalculadoAlConfirmar = null;


    this.showFormSubtotal =
      false;


    // =======================================================
    // RESET IMPUESTOS
    // =======================================================

    if (
      this.impuestosComponent
    ) {

      this.impuestosComponent.reset();

    }


    // =======================================================
    // RESET CABECERA
    // =======================================================

    if (
      this.datosProveedorComponent
    ) {

      this.datosProveedorComponent
        .resetDatosProveedor();

    }


    // =======================================================
    // RESET PRODUCTOS
    // =======================================================

    if (
      this.datosDetallesProveedorComponent
    ) {

      this.datosDetallesProveedorComponent
        .resetListaProductos();

    }


    this.cdRef.detectChanges();

  }


  // =========================================================
  // LIMPIAR TOTAL
  // =========================================================

  limpiarTotal(
    mostrar: boolean
  ): void {

    this.showFormSubtotal =
      mostrar;


    if (
      !mostrar
    ) {

      this.subtotalFactura =
        0;


      this.totalIva =
        0;


      this.impuestosTotal =
        0;


      this.totalFactura =
        0;


      this.impuestos =
        [];


      if (
        this.impuestosComponent
      ) {

        this.impuestosComponent.reset();

      }

    }

  }


  // =========================================================
  // OBTENER TIPO IVA
  // =========================================================

  private obtenerTipoIva(
    porcentaje: number
  ): string {

    switch (
      Number(porcentaje)
    ) {

      case 0:
        return 'IVA_0';


      case 2.5:
        return 'IVA_2_5';


      case 5:
        return 'IVA_5';


      case 10.5:
        return 'IVA_10_5';


      case 21:
        return 'IVA_21';


      case 27:
        return 'IVA_27';


      default:

        throw new Error(
          `Alícuota de IVA no válida: ${porcentaje}%`
        );

    }

  }

}
