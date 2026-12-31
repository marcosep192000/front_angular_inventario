import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from "@angular/material/dialog";
import { MatButtonModule } from '@angular/material/button';
import { compareMoneyCents, toMoneyCents } from '../../../../shared/utils/money';

export interface ConfirmarCierreCajaData {
  efectivoEsperado?: number;
  efectivoContado?: number;
  diferencia?: number;
}

@Component({
  selector: 'app-confirmar-cierre-caja',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatDialogModule],
  templateUrl: './confirmar-cierre-caja.component.html',
  styleUrl: './confirmar-cierre-caja.component.css'
})
export class ConfirmarCierreCajaComponent {
  constructor(@Inject(MAT_DIALOG_DATA) public data: ConfirmarCierreCajaData | null) {}

  get hayDiferencia(): boolean {
    const diferencia = toMoneyCents(this.data?.diferencia ?? 0);
    return diferencia !== null && diferencia !== 0n;
  }

  get esFaltante(): boolean {
    const diferencia = toMoneyCents(this.data?.diferencia ?? 0);
    return diferencia !== null && compareMoneyCents(diferencia, 0n) < 0;
  }

}
