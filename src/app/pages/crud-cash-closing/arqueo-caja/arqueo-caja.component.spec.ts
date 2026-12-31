import { ArqueoCajaComponent } from './arqueo-caja.component';
import { CajaArqueo } from '../../../interfaces/caja-arqueo';

describe('ArqueoCajaComponent monetary calculations', () => {
  function createComponent(): ArqueoCajaComponent {
    const component = new ArqueoCajaComponent(
      { puntoCajaId: 1 },
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
    component.arqueo = { efectivoEsperado: 2999.51 } as CajaArqueo;
    return component;
  }

  it('calculates $4,000.00 - $2,999.51 exactly', () => {
    const component = createComponent();

    component.registrarConteo(4000);

    expect(component.diferencia).toBe(1000.49);
  });

  it('keeps an empty count distinct from an explicit zero', () => {
    const component = createComponent();

    component.registrarConteo('');
    expect(component.efectivoContadoIngresado).toBeFalse();

    component.registrarConteo(0);
    expect(component.efectivoContadoIngresado).toBeTrue();
    expect(component.diferencia).toBe(-2999.51);
  });

  it('calculates exact cash remaining after a withdrawal', () => {
    const component = createComponent();
    component.registrarConteo(0.1 + 0.2);
    component.deseaRetirarEfectivo = true;
    component.montoRetiro = 0.1;
    component.validarMontoRetiro();

    expect(component.retiroCaja).toBe(0.1);
    expect(component.efectivoParaProximaCaja).toBe(0.2);
  });

  it('limits a withdrawal to the counted cash without cent residues', () => {
    const component = createComponent();
    component.registrarConteo(1000.49);
    component.deseaRetirarEfectivo = true;
    component.montoRetiro = 1000.5;

    component.validarMontoRetiro();

    expect(component.retiroCaja).toBe(1000.49);
    expect(component.efectivoParaProximaCaja).toBe(0);
  });
});
