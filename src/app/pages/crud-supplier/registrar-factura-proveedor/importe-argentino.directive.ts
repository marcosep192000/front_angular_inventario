import { Directive, ElementRef, forwardRef, HostListener, Input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Solo presentación. El formulario sigue recibiendo números sin redondear. */
@Directive({
  standalone: true,
  selector: 'input[importeArgentino]',
  exportAs: 'importeArgentino',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ImporteArgentinoDirective), multi: true }]
})
export class ImporteArgentinoDirective implements ControlValueAccessor {
  @Input() importeArgentino = 2;
  private valor: number | null = null;
  private editando = false;
  invalido = false;
  private cambiar: (v: number | null) => void = () => {};
  private tocar: () => void = () => {};

  constructor(private el: ElementRef<HTMLInputElement>) {}

  registerOnChange(fn: (v: number | null) => void) { this.cambiar = fn; }
  registerOnTouched(fn: () => void) { this.tocar = fn; }
  setDisabledState(disabled: boolean) { this.el.nativeElement.disabled = disabled; }

  writeValue(value: number | null) {
    this.invalido = false;
    this.valor = value == null ? null : Number(value);
    this.el.nativeElement.value = this.valor == null ? '' : this.formato(this.valor);
  }

  private formato(valor: number) {
    if (this.editando || !this.precisionValida(valor)) return String(valor).replace('.', ',');
    return valor.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: this.importeArgentino });
  }

  private precisionValida(valor: number) {
    return Number.isFinite(valor) && Number(valor.toFixed(this.importeArgentino)) === valor;
  }

  @HostListener('focus')
  enfocar() {
    this.editando = true;
    if (this.valor != null) this.el.nativeElement.value = this.formato(this.valor);
    this.el.nativeElement.select();
  }

  @HostListener('input')
  ingresar() {
    const texto = this.el.nativeElement.value.trim();
    // Al escribir se admite punto decimal del teclado numérico y al pegar, miles argentinos.
    const normalizado = /^-?\d{1,3}(\.\d{3})+,\d+$/.test(texto) ? texto.replace(/\./g, '') : texto;
    const numero = /^-?(?:\d+[.,]?\d*|[.,]\d+)$/.test(normalizado) ? Number(normalizado.replace(',', '.')) : NaN;
    this.valor = this.precisionValida(numero) ? numero : null;
    this.invalido = !!texto && this.valor == null;
    this.cambiar(this.valor);
  }

  @HostListener('blur')
  perderFoco() {
    this.editando = false;
    if (this.valor != null) this.el.nativeElement.value = this.formato(this.valor);
    this.tocar();
  }
}
