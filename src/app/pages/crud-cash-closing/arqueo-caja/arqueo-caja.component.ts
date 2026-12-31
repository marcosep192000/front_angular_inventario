import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';

import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';

import { CajaService } from '../../../services/caja.service';
import { CajaArqueo } from '../../../interfaces/caja-arqueo';
import { BancoService, CuentaBancaria } from '../../../services/banco.service';
import { compareMoneyCents, moneyCentsToApi, subtractMoneyCents, sumMoneyCents, toMoneyCents } from '../../../shared/utils/money';

import { ConfirmarCierreCajaComponent } from '../dialogs/confirmar-cierre-caja/confirmar-cierre-caja.component';
import { ImptimirTicketComponent } from '../../crud-sale/imprimir-ticket/imptimir-ticket/imptimir-ticket.component';

@Component({
  selector: 'app-arqueo-caja',
  standalone: true,

  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatTableModule,
    MatInputModule,
    MatFormFieldModule,
    MatIconModule,
    MatCardModule,
    MatProgressSpinnerModule,
  ],

  templateUrl: './arqueo-caja.component.html',
  styleUrls: ['./arqueo-caja.component.css'],
})
export class ArqueoCajaComponent implements OnInit {

  cuentasBancarias: CuentaBancaria[] = [];
  bancosCargando = false;
  bancosError = false;

  // =====================================================
  // ARQUEO
  // =====================================================

  arqueo?: CajaArqueo;


  // =====================================================
  // ARQUEO FÍSICO
  // =====================================================

  efectivoContado = 0;
  efectivoContadoIngresado = false;

  diferencia = 0;
  cerrando = false;
  confirmandoCierre = false;


  // =====================================================
  // RETIRO DE EFECTIVO
  // =====================================================

  deseaRetirarEfectivo = false;

  montoRetiro = 0;


  // =====================================================
  // COLUMNAS LIBRO DIARIO
  // =====================================================

  displayedColumns = [
    'fecha',
    'tipo',
    'categoria',
    'comprobante',
    'ingreso',
    'egreso',
    'saldo',
  ];


  // =====================================================
  // CONSTRUCTOR
  // =====================================================

  constructor(

    @Inject(MAT_DIALOG_DATA)
    public data: any,

    private cajaService: CajaService,

    private dialogRef: MatDialogRef<ArqueoCajaComponent>,

    private dialog: MatDialog,

    private bancoService: BancoService,

    private router: Router,

    private toastr: ToastrService,

  ) {}


  // =====================================================
  // INICIALIZACIÓN
  // =====================================================

  ngOnInit(): void {

    this.cargarArqueo();

  }


  // =====================================================
  // CARGAR ARQUEO
  // =====================================================

  private cargarArqueo(): void {

    this.cajaService
      .getArqueo(this.data.id)

      .subscribe({

        next: (resp) => {

          console.log(
            '========== ARQUEO DE CAJA =========='
          );

          console.log(resp);

          console.log(
            'Efectivo esperado:',
            resp.efectivoEsperado
          );

          console.log(
            'Saldo total:',
            resp.saldoEsperado
          );

          console.log(
            'Transferencias:',
            resp.transferencias
          );

          console.log(
            'Mercado Pago:',
            resp.mercadoPago
          );

          console.log(
            '===================================='
          );


          this.arqueo = resp;

          this.cargarBancos();


          // -------------------------------------------------
          // Inicializamos el conteo en cero.
          // -------------------------------------------------

          this.efectivoContado = 0;
          this.efectivoContadoIngresado = false;

          this.diferencia = 0;


          // -------------------------------------------------
          // Inicializamos el retiro.
          // -------------------------------------------------

          this.deseaRetirarEfectivo = false;

          this.montoRetiro = 0;

        },

        error: (err) => {

          console.error(
            'Error obteniendo arqueo:',
            err
          );

        },

      });

  }

  cargarBancos(): void {
    this.bancosCargando = true;
    this.bancosError = false;
    this.cuentasBancarias = [];
    this.bancoService.cuentas().subscribe({
      next: cuentas => {
        this.bancosCargando = false;
        this.cuentasBancarias = cuentas;
      },
      error: () => {
        this.bancosCargando = false;
        this.bancosError = true;
      },
    });
  }

  get saldoBancarioTotal(): number {
    const saldos = this.cuentasBancarias.map(cuenta => toMoneyCents(cuenta.saldoActual ?? 0));
    return saldos.some(saldo => saldo === null) ? 0 : moneyCentsToApi(sumMoneyCents(saldos as bigint[]));
  }

  irADetalleBancario(): void {
    this.dialogRef.close();
    this.router.navigate(['/dashboard/bancos']);
  }


  // =====================================================
  // CALCULAR DIFERENCIA DE EFECTIVO
  // =====================================================

  calcularDiferencia(): void {

    if (!this.arqueo) {

      return;

    }


    /*
     * La diferencia se calcula ÚNICAMENTE
     * sobre el efectivo físico.
     *
     * NO usamos saldoEsperado.
     */

    const contado = this.efectivoContadoCentavos;
    const esperado = toMoneyCents(this.arqueo.efectivoEsperado);

    if (!this.efectivoContadoIngresado || contado === null || esperado === null) {
      this.diferencia = 0;
      return;
    }
    this.diferencia = moneyCentsToApi(subtractMoneyCents(contado, esperado));


    console.log(
      '========== ARQUEO =========='
    );

    console.log(
      'Efectivo esperado:',
      this.arqueo.efectivoEsperado
    );

    console.log(
      'Efectivo contado:',
      this.efectivoContado
    );

    console.log(
      'Diferencia:',
      this.diferencia
    );

    console.log(
      '============================'
    );


    /*
     * Si disminuimos el efectivo contado,
     * también debemos verificar que el
     * retiro siga siendo válido.
     */

    this.validarMontoRetiro();

  }

  registrarConteo(valor: number | string | null): void {
    if (valor === null || valor === '') {
      this.efectivoContadoIngresado = false;
      this.diferencia = 0;
      return;
    }
    const contado = toMoneyCents(valor);
    this.efectivoContadoIngresado = contado !== null && contado >= 0n;
    if (!this.efectivoContadoIngresado) {
      this.diferencia = 0;
      return;
    }
    this.efectivoContado = moneyCentsToApi(contado!);
    this.calcularDiferencia();
  }


  // =====================================================
  // VALIDAR MONTO RETIRO
  // =====================================================

  private normalizarMontoRetiro(): void {

    /*
     * Si el usuario eligió NO retirar,
     * siempre debe quedar retiro = 0.
     */

    if (!this.deseaRetirarEfectivo) {

      this.montoRetiro = 0;

      return;

    }


    /*
     * Evitar null / undefined.
     */

    if (
      this.montoRetiro === null ||
      this.montoRetiro === undefined ||
      toMoneyCents(this.montoRetiro) === null
    ) {

      this.montoRetiro = 0;

    }


    /*
     * Nunca permitimos números negativos.
     */

    if ((toMoneyCents(this.montoRetiro) ?? 0n) < 0n) {

      this.montoRetiro = 0;

    }


    /*
     * Nunca se puede retirar más
     * efectivo del que realmente
     * se contó.
     */

    if (
      compareMoneyCents(toMoneyCents(this.montoRetiro) ?? 0n, this.efectivoContadoCentavos ?? 0n) > 0
    ) {

      this.montoRetiro = moneyCentsToApi(this.efectivoContadoCentavos ?? 0n);

    }

  }

  validarMontoRetiro(): void {
    this.normalizarMontoRetiro();
  }


  // =====================================================
  // RETIRO REAL
  // =====================================================

  get retiroCaja(): number {

    if (!this.deseaRetirarEfectivo) {

      return 0;

    }


    const retiro = toMoneyCents(this.montoRetiro);
    return retiro === null || retiro < 0n ? 0 : moneyCentsToApi(retiro);

  }


  // =====================================================
  // EFECTIVO PARA PRÓXIMA CAJA
  // =====================================================

  get efectivoParaProximaCaja(): number {

    /*
     * Lo que queda físicamente después
     * del retiro.
     */

    const contado = this.efectivoContadoCentavos;
    const retiro = toMoneyCents(this.retiroCaja);
    if (contado === null || retiro === null) return 0;

    const disponible = subtractMoneyCents(contado, retiro);
    return moneyCentsToApi(disponible < 0n ? 0n : disponible);

  }


  // =====================================================
  // CERRAR DIALOG
  // =====================================================

  cerrar(): void {

    if (this.cerrando) return;

    this.dialogRef.close();

  }


  // =====================================================
  // CONFIRMAR CIERRE
  // =====================================================

  confirmarCierre(): void {

    if (!this.arqueo || this.cerrando || this.confirmandoCierre) {

      return;

    }


    // -------------------------------------------------
    // Validar primero el conteo
    // -------------------------------------------------

    if (!this.efectivoContadoIngresado || this.efectivoContadoCentavos === null || this.efectivoContadoCentavos < 0n) {
      this.toastr.warning('Ingresá un conteo válido de efectivo antes de confirmar el cierre.');
      return;
    }


    // -------------------------------------------------
    // Validar retiro
    // -------------------------------------------------

    this.validarMontoRetiro();

    this.calcularDiferencia();


    if (compareMoneyCents(toMoneyCents(this.retiroCaja)!, this.efectivoContadoCentavos!) > 0) {

      console.error(
        'No se puede retirar más efectivo del contado'
      );

      return;

    }


    /*
     * Antes de cerrar mostramos
     * el diálogo de confirmación.
     */

    this.confirmandoCierre = true;

    const dialogRef = this.dialog.open(
      ConfirmarCierreCajaComponent,
      {
        width: '450px',
        maxWidth: '95vw',
        disableClose: true,
        data: toMoneyCents(this.diferencia) === 0n ? null : {
          efectivoEsperado: this.arqueo.efectivoEsperado,
          efectivoContado: this.efectivoContado,
          diferencia: this.diferencia,
        },
      },
    );


    dialogRef
      .afterClosed()

      .subscribe((confirmado: boolean) => {

        this.confirmandoCierre = false;

        if (!confirmado) {

          return;

        }


        this.ejecutarCierre();

      });

  }


  // =====================================================
  // EJECUTAR CIERRE
  // =====================================================

  private ejecutarCierre(): void {

    if (!this.arqueo || this.cerrando) {

      return;

    }


    // =================================================
    // VALIDACIONES
    // =================================================

    if (this.efectivoContadoCentavos === null || this.efectivoContadoCentavos < 0n) {

      console.error(
        'El efectivo contado no puede ser negativo'
      );

      return;

    }


    this.validarMontoRetiro();


    const retiroCentavos = toMoneyCents(this.retiroCaja);
    const contadoCentavos = this.efectivoContadoCentavos;

    if (retiroCentavos === null || retiroCentavos < 0n) {

      console.error(
        'El retiro no puede ser negativo'
      );

      return;

    }


    if (contadoCentavos === null || compareMoneyCents(retiroCentavos, contadoCentavos) > 0) {

      console.error(
        'No se puede retirar más efectivo del contado'
      );

      return;

    }


    // =================================================
    // DATOS FINALES
    // =================================================

    const retiro =
      this.retiroCaja;


    const efectivoProximaCaja =
      this.efectivoParaProximaCaja;

    this.cerrando = true;

    // El cierre de un turno individual reutiliza este arqueo, pero la transacción
    // se ejecuta exclusivamente desde Caja del Día contra /turnos/{id}/cierre.
    if (this.data?.turnoId) {
      this.cerrando = false;
      this.dialogRef.close({
        efectivoContado: moneyCentsToApi(contadoCentavos),
        efectivoParaProximaCaja: efectivoProximaCaja,
      });
      return;
    }


    console.log(
      '========== DATOS CIERRE =========='
    );

    console.log(
      'Caja:',
      this.arqueo.cajaId
    );

    console.log(
      'Efectivo esperado:',
      this.arqueo.efectivoEsperado
    );

    console.log(
      'Efectivo contado:',
      this.efectivoContado
    );

    console.log(
      'Diferencia:',
      this.diferencia
    );

    console.log(
      'Desea retirar:',
      this.deseaRetirarEfectivo
    );

    console.log(
      'Retiro:',
      retiro
    );

    console.log(
      'Efectivo próxima caja:',
      efectivoProximaCaja
    );

    console.log(
      '=================================='
    );


    // =================================================
    // ENVIAR AL BACKEND
    // =================================================

    this.cajaService

      .cerrarPunto(
        this.data.puntoCajaId,
        moneyCentsToApi(contadoCentavos),
        efectivoProximaCaja
      )

      .subscribe({

        next: () => {

          this.cerrando = false;

          console.log(
            'Caja cerrada correctamente'
          );

          this.toastr.success('Caja cerrada correctamente.');
          this.exportarPdf();


          /*
           * Generamos el PDF utilizando
           * la caja que acabamos de cerrar.
           */

          this.dialog.open(ImptimirTicketComponent, { width: '560px', maxWidth: '96vw', disableClose: true,
            data: { tipo: 'CAJA', id: this.arqueo!.cajaId } });


          /*
           * Avisamos al componente padre.
           */

          this.dialogRef.close(true);

        },


        error: (err) => {

          this.cerrando = false;

          console.error(
            'Error al cerrar caja:',
            err
          );

          this.toastr.error(this.mensajeErrorCierre(err));

        },

      });

  }

  private mensajeErrorCierre(error: any): string {
    const respuesta = error?.error;
    if (typeof respuesta === 'string' && respuesta.trim()) return respuesta;
    return respuesta?.message || respuesta?.error || error?.message || 'No se pudo cerrar la caja. Verifique la conexión e intente nuevamente.';
  }

  private get efectivoContadoCentavos(): bigint | null {
    return toMoneyCents(this.efectivoContado);
  }

  get diferenciaEsCero(): boolean {
    return toMoneyCents(this.diferencia) === 0n;
  }

  get diferenciaEsPositiva(): boolean {
    const diferencia = toMoneyCents(this.diferencia);
    return diferencia !== null && compareMoneyCents(diferencia, 0n) > 0;
  }

  get diferenciaEsNegativa(): boolean {
    const diferencia = toMoneyCents(this.diferencia);
    return diferencia !== null && compareMoneyCents(diferencia, 0n) < 0;
  }


  // =====================================================
  // EXPORTAR PDF
  // =====================================================

  exportarPdf(): void {

    if (!this.arqueo) {

      return;

    }


    this.cajaService

      .descargarPdf(this.arqueo.cajaId)

      .subscribe({

        next: (blob) => {

          const archivo =
            new Blob(
              [blob],
              {
                type: 'application/pdf',
              }
            );


          const url =
            window.URL.createObjectURL(
              archivo
            );


          const a =
            document.createElement('a');


          a.href = url;


          a.download =
            `ArqueoCaja_${this.arqueo?.cajaId}.pdf`;


          a.click();


          window.URL.revokeObjectURL(url);

        },


        error: (err) => {

          console.error(
            'Error descargando PDF:',
            err
          );

        },

      });

  }

}
