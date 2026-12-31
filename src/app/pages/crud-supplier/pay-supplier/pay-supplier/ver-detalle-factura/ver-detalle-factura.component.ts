import { CommonModule } from '@angular/common';
import {
  Component,
  Inject,
  OnInit,
  Optional
} from '@angular/core';

import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TokenService } from '../../../../../services/token.service';
import { SupplierReturnDialogComponent } from '../supplier-return-dialog.component';
import { SupplierCreditBalance, SupplierReturn } from '../../../../../interfaces/supplier-return';

import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { SupplierPaymentService } from '../../../../../services/supplier-payment.service';
import { forkJoin } from 'rxjs';

import { ProductItemBuy } from '../../../../../interfaces/ProductItemBuy';


@Component({
  selector: 'app-ver-detalle-factura',

  standalone: true,

  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
    ,MatIconModule
  ],

  templateUrl:
    './ver-detalle-factura.component.html',

  styleUrl:
    './ver-detalle-factura.component.css'
})
export class VerDetalleFacturaComponent
  implements OnInit {


  // =========================================================
  // ESTADO
  // =========================================================

  cargando = true;

  error = false;


  // =========================================================
  // PRODUCTOS
  // =========================================================

  productos: ProductItemBuy[] = [];
  devoluciones: SupplierReturn[] = [];
  creditos: SupplierCreditBalance[] = [];

  creditosPorDevolucion(returnId: number): Partial<SupplierCreditBalance> {
    return this.creditos.find(credito => credito.supplierReturnId === returnId) ?? {};
  }


  // =========================================================
  // DATOS RECIBIDOS
  // =========================================================

  factura: any = null;


  // =========================================================
  // CONSTRUCTOR
  // =========================================================

  constructor(

    private supplierPaymentService:
      SupplierPaymentService,
    private dialog: MatDialog,
    private token: TokenService,
    private snackBar: MatSnackBar,

    @Optional()
    @Inject(MAT_DIALOG_DATA)
    public data: any,

    @Optional()
    private dialogRef:
      MatDialogRef<VerDetalleFacturaComponent> | null

  ) {}
  get puedeDevolver(): boolean { const roles=this.token.getAuthorities(); return roles.includes('ADMIN')||roles.includes('ROLE_ADMIN')||this.token.hasPermission('PROVEEDORES_DEVOLUCIONES_REGISTRAR'); }
  registrarDevolucion():void { const id=Number(this.data?.updateSupplier??this.data?.id??this.data?.factura?.id??this.data?.factura?.facturaId); const providerId=Number(this.data?.providerId); if(!id||!providerId)return; forkJoin({lines:this.supplierPaymentService.getReturnableDetails(id),facturas:this.supplierPaymentService.getAllFacturasProveedor(providerId)}).subscribe({next:({lines,facturas})=>{if(!(lines||[]).some(line=>Number(line.availableQuantity)>0)){this.snackBar.open('No hay productos disponibles para devolver. Toda la mercadería de esta factura ya fue devuelta.','Cerrar',{duration:6000});return;}const facturaActual=(facturas||[]).find(item=>item.id===id);if(!facturaActual||facturaActual.deudaNetaPendiente==null){this.snackBar.open('No se pudo determinar la deuda neta actual de la factura.','Cerrar',{duration:5000});return;}this.dialog.open(SupplierReturnDialogComponent,{width:'760px',maxWidth:'95vw',maxHeight:'92vh',disableClose:true,data:{invoiceId:id,returnableDetails:lines,deudaNetaPendiente:Number(facturaActual.deudaNetaPendiente)}}).afterClosed().subscribe(r=>{if(r?.saved)this.ngOnInit();});},error:()=>this.snackBar.open('No se pudieron consultar las líneas devolvibles o la deuda neta actual.','Cerrar',{duration:5000})}); }


  // =========================================================
  // INIT
  // =========================================================

  ngOnInit(): void {

    console.log(
      '===================================='
    );

    console.log(
      'DETALLE FACTURA'
    );

    console.log(
      'Datos recibidos:',
      this.data
    );

    console.log(
      '===================================='
    );


    /*
     * Puede venir:
     *
     * data.updateSupplier
     *
     * o
     *
     * data.id
     *
     * o
     *
     * data.factura.id
     */

    const facturaId =
      this.data?.updateSupplier ??
      this.data?.id ??
      this.data?.factura?.id ??
      this.data?.factura?.facturaId;


    if (!facturaId) {

      console.error(
        '❌ No se recibió ID de factura.'
      );

      this.cargando = false;

      this.error = true;

      return;
    }


    /*
     * Guardamos la factura si fue enviada
     * desde PaySupplier.
     */

    this.factura =
      this.data?.factura ?? null;


    console.log(
      'ID FACTURA:',
      facturaId
    );


    this.getFacturaDetalle(
      Number(facturaId)
    );
    const providerId=Number(this.data?.providerId); if(providerId){this.supplierPaymentService.getSupplierReturns(providerId).subscribe({next:x=>this.devoluciones=(x||[]).filter(r=>r.invoiceProviderId===Number(facturaId))});this.supplierPaymentService.getSupplierCredits(providerId).subscribe({next:x=>this.creditos=(x||[]).filter(c=>c.invoiceProviderId===Number(facturaId))});}

  }


  // =========================================================
  // OBTENER DETALLE
  // =========================================================

  getFacturaDetalle(
    id: number
  ): void {

    this.cargando = true;

    this.error = false;


    this.supplierPaymentService
      .getFacturaDetalle(id)
      .subscribe({

        next: (
          detalle: ProductItemBuy[]
        ) => {

          console.log(
            '===================================='
          );

          console.log(
            'PRODUCTOS FACTURA'
          );

          console.log(
            detalle
          );

          console.log(
            '===================================='
          );


          if (
            Array.isArray(detalle)
          ) {

            this.productos =
              detalle;

          } else {

            this.productos = [];

          }


          this.cargando = false;

        },


        error: (
          err
        ) => {

          console.error(
            '❌ Error obteniendo detalle:',
            err
          );


          this.productos = [];

          this.error = true;

          this.cargando = false;

        }

      });

  }


  // =========================================================
  // TOTAL
  // =========================================================

  get totalProductos(): number {

    const totalPersistido =
      this.factura?.montoTotalDecimal ??
      this.factura?.montoTotal ??
      this.factura?.total;

    if (totalPersistido != null && Number.isFinite(Number(totalPersistido))) {
      return Number(totalPersistido);
    }

    return this.productos.reduce(

      (
        total,
        producto
      ) => {

        return total +
          Number(
            producto.precioTotal || 0
          );

      },

      0
    );

  }


  // =========================================================
  // CANTIDAD
  // =========================================================

  get cantidadProductos(): number {

    return this.productos.reduce(

      (
        total,
        producto
      ) => {

        return total +
          Number(
            producto.quantity || 0
          );

      },

      0
    );

  }


  // =========================================================
  // CERRAR
  // =========================================================

  cerrar(): void {

    this.dialogRef?.close();

  }

}
