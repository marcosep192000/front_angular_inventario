import { Component, OnInit, ViewChild } from '@angular/core';

import { CommonModule } from '@angular/common';

import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { MatButtonModule } from '@angular/material/button';

import { MatTableDataSource, MatTableModule } from '@angular/material/table';

import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';

import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';
import { PuntoCaja } from '../../../interfaces/punto-caja';

import { CajaService } from '../../../services/caja.service';
import { TurnoCajaService } from '../../../services/turno-caja.service';
import { TokenService } from '../../../services/token.service';
import { TurnoVentasDialogComponent } from '../turno-ventas-dialog.component';
import { TurnoCierreExitosoDialogComponent } from '../turno-cierre-exitoso-dialog.component';
import { TurnoCierreConfirmacionDialogComponent } from '../turno-cierre-confirmacion-dialog.component';
import { TurnosHistorialDialogComponent } from '../turnos-historial-dialog.component';
import { finalize } from 'rxjs';

import { Caja } from '../../../interfaces/Caja';

import { DetallesIngresosCajaComponent } from '../detalles-ingresos-caja/detalles-ingresos-caja.component';
import { DetallesVentasCajaComponent } from '../detalles-ventas-caja/detalles-ventas-caja.component';

import { MovimientoFormComponent } from '../../movimiento-caja/movimiento-form/movimiento-form.component';

import { ArqueoCajaComponent } from '../arqueo-caja/arqueo-caja.component';
import { moneyCentsToApi, toMoneyCents } from '../../../shared/utils/money';

@Component({
  selector: 'app-cash-closing',

  standalone: true,

  imports: [
    CommonModule,

    MatTableModule,

    MatButtonModule,

    MatPaginatorModule,

    MatDialogModule,

    MatIconModule,
    MatTooltipModule,
    MatSnackBarModule,
    FormsModule,
  ],

  templateUrl: './cash-closing.component.html',

  styleUrl: './cash-closing.component.css',
})
export class CashClosingComponent implements OnInit {
  // =====================================================
  // CAJA ABIERTA ACTUAL
  // =====================================================

  caja?: Caja;
  turno: any;
  turnosActivos: any[] = [];
  turnosHabilitados = false;
  turnosHistoricos: any[] = [];
  turnosPorCaja = new Map<number, any[]>();
  descargaTurno: string | null = null;
  cerrandoTurno = false;

  // =====================================================
  // TODAS LAS CAJAS
  // =====================================================

  cajas: Caja[] = [];

  // =====================================================
  // CAJA PENDIENTE DE APERTURA
  // =====================================================

  cajaPendiente?: Caja;
  puntosCaja: PuntoCaja[] = [];
  puntoCajaId: number | null = null;

  // =====================================================
  // CONTROL DE APERTURA
  // =====================================================

  abriendoCaja = false;

  // =====================================================
  // BÚSQUEDA
  // =====================================================

  serch = '';

  // =====================================================
  // COLUMNAS
  // =====================================================

  displayedColumns: string[] = [
    'id',

    'fecha',

    'apertura',

    'ingresos',

    'egresos',

    'cierre',

    'estado',

    'turnos',

    'comprobantes',
  ];

  // =====================================================
  // TABLA
  // =====================================================

  dataSource = new MatTableDataSource<Caja>([]);

  @ViewChild(MatPaginator)
  paginator!: MatPaginator;

  // =====================================================
  // CONSTRUCTOR
  // =====================================================

  constructor(
    private cajaService: CajaService,
    private turnoService: TurnoCajaService,
    private tokenService: TokenService,
    private snackBar: MatSnackBar,

    public dialog: MatDialog,
  ) {}

  // =====================================================
  // INIT
  // =====================================================

  ngOnInit(): void {
    console.log('========== CASH CLOSING ==========');

    console.log('Inicializando módulo de caja...');

    this.getAllCash();

    this.cargarPuntosCaja();
    this.cajaService.refresh$.subscribe(() => { this.getAllCash(); this.getCashOpen(); this.getCashPending(); });
  }

  abrirTurno(): void { if(this.puntoCajaId) this.turnoService.abrir(this.puntoCajaId).subscribe({next:t=>{this.turno=t;this.cargarTurnosHistoricos();this.cargarTurnoActual();},error:e=>this.mensaje(e.error?.error||e.error?.message||'No se pudo abrir el turno')}); }
  cerrarTurno(): void { if(!this.turno || this.cerrandoTurno) return; if(this.modalidadTurno==='INDIVIDUAL'){this.abrirArqueoTurno();return;} this.confirmarCierreCompartido(); }
  get modalidadTurno():string{return this.turno?.puntoCaja?.modalidad||this.puntosCaja.find(p=>p.id===this.puntoCajaId)?.modalidad||'INDIVIDUAL';}
  get responsableTurno():string{const u=this.turno?.usuarioResponsable;return u?(u.nombre||u.email||'Usuario responsable'):(this.tokenService.getUserName()||'Usuario responsable');}
  get esAdministrador(): boolean { return this.tokenService.getAuthorities().some(rol => rol === 'ADMIN' || rol === 'ROLE_ADMIN'); }
  private abrirArqueoTurno():void{if(!this.caja||!this.turno)return;const ref=this.dialog.open(ArqueoCajaComponent,{disableClose:true,autoFocus:true,width:'94vw',maxWidth:'1300px',maxHeight:'92dvh',data:{id:this.caja.id,turnoId:this.turno.id,puntoCajaId:this.puntoCajaId}});ref.afterClosed().subscribe(resultado=>{if(!resultado)return;this.turnoService.cerrar(this.turno.id,resultado).subscribe({next:()=>this.actualizarDespuesCierreTurno(),error:e=>this.mensaje(e.error?.error||e.error?.message||'No se pudo cerrar la caja y el turno')});});}
  private confirmarCierreCompartido(): void { const turno = this.turno; if (!turno) return; this.turnoService.ventas(turno.id).subscribe({next: reporte => this.abrirConfirmacionCierre(turno, reporte?.totalNeto ?? reporte?.totalBruto), error: () => this.abrirConfirmacionCierre(turno)}); }
  private abrirConfirmacionCierre(turno: any, totalVendido?: number): void { this.dialog.open(TurnoCierreConfirmacionDialogComponent, {width: '480px', maxWidth: '94vw', disableClose: true, data: {vendedor: this.responsableTurno, fechaApertura: turno.fechaApertura, totalVendido}}).afterClosed().subscribe(confirmado => { if (confirmado) this.ejecutarCierreCompartido(turno.id); }); }
  private ejecutarCierreCompartido(turnoId: number): void { if (this.cerrandoTurno) return; this.cerrandoTurno = true; this.turnoService.cerrar(turnoId).pipe(finalize(() => this.cerrandoTurno = false)).subscribe({next: () => this.actualizarDespuesCierreTurno(), error: e => this.mensaje(e.error?.error || e.error?.message || 'No se pudo cerrar el turno')}); }
  private actualizarDespuesCierreTurno():void{const cerrado=this.turno;if(!cerrado)return;this.turnoService.ventas(cerrado.id).subscribe({next:reporte=>{this.descargarDocumento(cerrado.id,'pdf');this.dialog.open(TurnoCierreExitosoDialogComponent,{width:'420px',maxWidth:'94vw',data:{vendedor:this.responsableTurno,total:reporte.totalNeto,diferencia:this.modalidadTurno==='INDIVIDUAL'?this.caja?.diferenciaArqueo:undefined,pdf:()=>this.descargarDocumento(cerrado.id,'pdf'),excel:()=>this.descargarDocumento(cerrado.id,'excel')}});},error:()=>this.descargarDocumento(cerrado.id,'pdf')});this.turno=null;if(this.modalidadTurno==='INDIVIDUAL')this.caja=undefined;this.cargarTurnosHistoricos();this.cargarTurnoActual();this.getAllCash();this.getCashOpen();this.getCashPending();}
  private descargarDocumento(id:number,formato:'pdf'|'excel'):void{(formato==='pdf'?this.turnoService.pdf(id):this.turnoService.excel(id)).subscribe({next:archivo=>{const url=URL.createObjectURL(archivo),a=document.createElement('a');a.href=url;a.download=`turno-${id}.${formato==='pdf'?'pdf':'xlsx'}`;a.click();URL.revokeObjectURL(url);},error:()=>this.mensaje(`No se pudo generar el ${formato.toUpperCase()}. Podés reintentarlo desde el historial.`)});}
  descargarPdfCaja(id:number):void{this.cajaService.descargarPdf(id).subscribe({next:archivo=>{const url=URL.createObjectURL(archivo),a=document.createElement('a');a.href=url;a.download=`ArqueoCaja_${id}.pdf`;a.click();URL.revokeObjectURL(url);},error:()=>this.mensaje('No se pudo descargar el PDF de caja.')});}
  verVentasTurno(): void { if(!this.turno)return;this.turnoService.ventas(this.turno.id).subscribe({next:r=>this.dialog.open(TurnoVentasDialogComponent,{data:r,maxWidth:'96vw'}),error:e=>this.mensaje(e.error?.message||'No se pudo consultar las ventas')}); }
  cargarTurnosHistoricos(): void { const usuarioId=this.tokenService.getUserId(); if(!usuarioId)return; this.turnoService.listar(this.esAdministrador ? undefined : usuarioId,this.puntoCajaId||undefined).subscribe({next:turnos=>this.turnosHistoricos=turnos,error:()=>this.turnosHistoricos=[]}); }
  abrirHistorialTurnos(): void { this.dialog.open(TurnosHistorialDialogComponent,{width:'1120px',maxWidth:'96vw',maxHeight:'90vh',data:{turnos:this.turnosHistoricos}}); }
  private cargarTurnosPorCaja(): void { const usuarioId = this.tokenService.getUserId(); if (!usuarioId) return; this.turnoService.listar(this.esAdministrador ? undefined : usuarioId).subscribe({next: turnos => { this.turnosPorCaja = new Map<number, any[]>(); for (const turno of turnos) { if (!turno.cajaId) continue; const existentes = this.turnosPorCaja.get(turno.cajaId) || []; existentes.push(turno); this.turnosPorCaja.set(turno.cajaId, existentes); } }, error: () => this.turnosPorCaja = new Map<number, any[]>()}); }
  turnosDeCaja(cajaId: number): any[] { return this.turnosPorCaja.get(cajaId) || []; }
  abrirTurnosCaja(caja: Caja): void { const turnos = this.turnosDeCaja(caja.id); if (!turnos.length) return; this.dialog.open(TurnosHistorialDialogComponent, {width: '1120px', maxWidth: '96vw', maxHeight: '90vh', data: {turnos, cajaId: caja.id}}); }
  descargarTurno(id:number,formato:'pdf'|'excel'): void { this.descargaTurno=`${id}-${formato}`; (formato==='pdf'?this.turnoService.pdf(id):this.turnoService.excel(id)).subscribe({next:archivo=>{const url=URL.createObjectURL(archivo),enlace=document.createElement('a');enlace.href=url;enlace.download=`turno-${id}.${formato==='pdf'?'pdf':'xlsx'}`;enlace.click();URL.revokeObjectURL(url);this.descargaTurno=null;},error:e=>{this.descargaTurno=null;this.mensaje(e?.error?.message||`No se pudo descargar el ${formato.toUpperCase()} del turno.`);}}); }
  private mensaje(texto:string):void { this.snackBar.open(texto,'Cerrar',{duration:5000}); }

  cargarPuntosCaja(): void {
    this.cajaService.getPuntosActivos().subscribe({ next: puntos => {
      this.puntosCaja = puntos;
      const guardado = Number(localStorage.getItem('inventario-punto-caja'));
      this.puntoCajaId = puntos.find(p => p.id === guardado)?.id ?? (puntos.length === 1 ? puntos[0].id : null);
      this.turnosHabilitados=!!puntos.find(p=>p.id===this.puntoCajaId)?.turnosHabilitados;
      this.refrescarPunto();
      this.cargarTurnosHistoricos();
    }});
  }

  refrescarPunto(): void {
    if (this.puntoCajaId) localStorage.setItem('inventario-punto-caja', String(this.puntoCajaId));
    this.caja = undefined; this.cajaPendiente = undefined;
    this.turno = undefined; this.turnosActivos=[]; this.turnosHabilitados=!!this.puntosCaja.find(p=>p.id===this.puntoCajaId)?.turnosHabilitados;
    if (this.turnosHabilitados && this.puntoCajaId) this.cargarTurnoActual();
    if (this.puntoCajaId || this.puntosCaja.length === 1) { this.getCashOpen(); this.getCashPending(); }
    this.cargarTurnosHistoricos();
  }

  private cargarTurnoActual(): void {
    if (!this.puntoCajaId || !this.turnosHabilitados) return;
    this.turnoService.actual(this.puntoCajaId).subscribe({next:turno=>this.turno=turno,error:()=>this.turno=undefined});
    this.turnoService.activos(this.puntoCajaId).subscribe({next:turnos=>this.turnosActivos=turnos,error:()=>this.turnosActivos=[]});
  }

  // =====================================================
  // PAGINADOR
  // =====================================================

 ngAfterViewInit(): void {

  this.dataSource.paginator = this.paginator;

}

  // =====================================================
  // OBTENER TODAS LAS CAJAS
  // =====================================================

  // =====================================================
  // OBTENER TODAS LAS CAJAS
  // =====================================================

  getAllCash(): void {
    this.cajaService.getAllCajas().subscribe({
      next: (data: Caja[]) => {
        console.log('========== TODAS LAS CAJAS ==========');

        console.log('Cantidad recibida:', data.length);

        console.log(data);

        // =================================================
        // ACTUALIZAR ARRAY
        // =================================================

        this.cajas = data;
        this.cargarTurnosPorCaja();

        // =================================================
        // ACTUALIZAR DATASOURCE
        // NO CREAR UNO NUEVO
        // =================================================

        this.dataSource.data = this.cajas;

        // =================================================
        // ASEGURAR PAGINADOR
        // =================================================

        if (this.paginator) {
          this.dataSource.paginator = this.paginator;
        }

        console.log('Cantidad en DataSource:', this.dataSource.data.length);

        console.log('Cantidad de filas por página:', this.paginator?.pageSize);

        console.log('====================================');
      },

      error: (err) => {
        console.error('Error obteniendo todas las cajas:', err);

        this.cajas = [];

        this.dataSource.data = [];
      },
    });
  }

  // =====================================================
  // OBTENER CAJA ABIERTA
  // =====================================================

  getCashOpen(): void {
    this.cajaService.getCajas(this.puntoCajaId).subscribe({
      next: (data: Caja) => {
        console.log('========== RESPUESTA CAJA ==========');

        console.log(data);

        console.log('ID:', data.id);

        console.log('Estado:', data.estado);

        console.log('=====================================');

        // =================================================
        // SOLO CONSIDERAMOS ABIERTA UNA CAJA CON FALSE
        // =================================================

        if (data && data.estado === false) {
          this.caja = data;

          return;
        }

        // =================================================
        // SI NO ES FALSE, NO HAY CAJA ABIERTA
        // =================================================

        this.caja = undefined;
      },

      error: (err) => {
        console.log('No hay caja abierta actualmente.');

        this.caja = undefined;
      },
    });
  }

  // =====================================================
  // OBTENER CAJA PENDIENTE
  // =====================================================

  getCashPending(): void {
    this.cajaService.getCajaPendiente(this.puntoCajaId).subscribe({
      next: (data: Caja | null) => {
        console.log('========== CAJA PENDIENTE ==========');

        console.log(data);

        // =================================================
        // SOLO NULL SIGNIFICA PENDIENTE
        // =================================================

        if (data && data.estado === null) {
          this.cajaPendiente = data;

          console.log('Caja pendiente:', data.id);

          console.log('Saldo apertura:', data.saldoApertura);

          console.log('Efectivo próxima caja:', data.efectivoProximaCaja);
        } else {
          console.log('La respuesta NO es una caja pendiente.');

          this.cajaPendiente = undefined;
        }

        console.log('====================================');
      },

      error: (err) => {
        console.log('No existe una caja pendiente de apertura.');

        this.cajaPendiente = undefined;
      },
    });
  }

  // =====================================================
  // CERRAR CAJA
  // =====================================================

  cashClose(): void {
    if (this.turnosHabilitados && this.turno) { this.cerrarTurno(); return; }
    console.log('========== CLICK CERRAR CAJA ==========');

    // ===================================================
    // VALIDAR CAJA
    // ===================================================

    if (!this.caja) {
      console.error('No existe una caja abierta para cerrar.');

      return;
    }

    // ===================================================
    // ABRIR ARQUEO
    // ===================================================

    const dialogRef = this.dialog.open(ArqueoCajaComponent, {
      disableClose: true,
      autoFocus: true,
      width: '94vw',
      maxWidth: '1300px',
      maxHeight: '92dvh',

      data: {
        id: this.caja.id,
        puntoCajaId: this.caja.puntoCaja?.id ?? this.puntoCajaId,
        fechaApertura: this.caja.fechaApertura ?? this.caja.fecha,
      },
    });

    // ===================================================
    // RESULTADO DEL ARQUEO
    // ===================================================

    dialogRef.afterClosed().subscribe((resultado) => {
      if (!resultado) {
        return;
      }

      console.log('========== CAJA CERRADA ==========');

      // =============================================
      // YA NO TENEMOS CAJA ABIERTA
      // =============================================

      this.caja = undefined;

      // =============================================
      // ACTUALIZAR INFORMACIÓN
      // =============================================

      this.getAllCash();

      this.getCashOpen();

      this.getCashPending();
    });
  }

  // =====================================================
  // DETALLE DE INGRESOS
  // =====================================================

  mostrarDetalleCajaIngresos(): void {
    this.dialog.open(DetallesIngresosCajaComponent, {
      disableClose: true,

      autoFocus: true,

      width: '94vw',

      maxWidth: '1400px',

      maxHeight: 'none',

      data: { tipo: 'INGRESO', puntoCajaId: this.puntoCajaId },
    });
  }

  mostrarVentasFacturadas(): void {
    this.dialog.open(DetallesVentasCajaComponent, {
      disableClose: true,
      autoFocus: true,
      width: '1100px',
      maxWidth: '95vw',
      maxHeight: '90dvh',
      // La sesión visible puede pertenecer a uno de varios puntos activos.
      // Pasarla evita que el backend deba resolver un Punto de Caja ambiguo.
      data: { cajaId: this.caja?.id, puntoCajaId: this.puntoCajaId ?? undefined }
    });
  }

  mostrarVentasFacturadasSesion(cajaId: number): void {
    this.dialog.open(DetallesVentasCajaComponent, {
      disableClose: true,
      autoFocus: true,
      width: '1100px',
      maxWidth: '95vw',
      maxHeight: '90dvh',
      data: { cajaId }
    });
  }

  // =====================================================
  // DETALLE DE EGRESOS
  // =====================================================

  mostrarDetalleCaja(): void {
    this.dialog.open(DetallesIngresosCajaComponent, {
      disableClose: true,

      autoFocus: true,

      width: '94vw',

      maxWidth: '1400px',

      maxHeight: 'none',

      data: { tipo: 'EGRESO', puntoCajaId: this.puntoCajaId, fechaApertura: this.caja?.fechaApertura ?? this.caja?.fecha },
    });
  }

  // =====================================================
  // NUEVO MOVIMIENTO
  // =====================================================

  nuevoMovimientoDeCaja(id: number): void {
    const dialogRef = this.dialog.open(MovimientoFormComponent, {
      autoFocus: true,

      width: 'auto',

      data: {
        id: id,
        puntoCajaId: this.puntoCajaId,
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (!result) {
        return;
      }

      console.log('Movimiento registrado.');

      this.getCashOpen();

      this.getAllCash();
    });
  }

  // =====================================================
  // ABRIR CAJA PENDIENTE
  // =====================================================

  abrirCaja(): void {
    // ===================================================
    // VALIDAR CAJA PENDIENTE
    // ===================================================

    if (!this.cajaPendiente) {
      console.error('No existe una caja pendiente de apertura.');

      return;
    }

    // ===================================================
    // EVITAR DOBLE CLICK
    // ===================================================

    if (this.abriendoCaja) {
      return;
    }

    // ===================================================
    // ACTIVAR ESTADO
    // ===================================================

    this.abriendoCaja = true;

    console.log('========== ABRIENDO CAJA ==========');

    console.log('Caja:', this.cajaPendiente.id);

    console.log('Saldo apertura:', this.cajaPendiente.saldoApertura);

    console.log(
      'Efectivo próxima caja:',
      this.cajaPendiente.efectivoProximaCaja,
    );

    console.log('===================================');

    // ===================================================
    // LLAMAR BACKEND
    // ===================================================

    if (!this.puntoCajaId) { this.abriendoCaja = false; return; }
    const saldoApertura = toMoneyCents(this.cajaPendiente.saldoApertura ?? 0);
    this.cajaService.abrirPunto(this.puntoCajaId, moneyCentsToApi(saldoApertura ?? 0n)).subscribe({
      // ===============================================
      // ÉXITO
      // ===============================================

      next: (cajaAbierta: Caja) => {
        console.log('========== CAJA ABIERTA ==========');

        console.log(cajaAbierta);

        console.log('===================================');

        // =============================================
        // GUARDAR CAJA ABIERTA
        // =============================================

        this.caja = cajaAbierta;

        // =============================================
        // YA NO ESTÁ PENDIENTE
        // =============================================

        this.cajaPendiente = undefined;

        // =============================================
        // FINALIZAR PROCESO
        // =============================================

        this.abriendoCaja = false;

        // =============================================
        // ACTUALIZAR INFORMACIÓN
        // =============================================

        this.getAllCash();

        this.getCashOpen(); this.cargarTurnoActual();
      },

      // ===============================================
      // ERROR
      // ===============================================

      error: (err) => {
        console.error('Error abriendo caja:', err);

        this.abriendoCaja = false;
      },
    });
  }

  abrirPrimeraSesion(): void {
    if (!this.puntoCajaId || this.abriendoCaja) return;
    this.abriendoCaja = true;
    this.cajaService.abrirPunto(this.puntoCajaId, 0).subscribe({
      next: caja => { this.caja = caja; this.abriendoCaja = false; this.getAllCash(); this.cargarTurnoActual(); },
      error: () => { this.abriendoCaja = false; },
    });
  }
}
