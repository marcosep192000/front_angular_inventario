import { compareMoneyCents, moneyCentsToApi, moneyCentsToFormValue, subtractMoneyCents, sumMoneyCents, toMoneyCents } from './money';

describe('money', () => {
  it('opera importes finales exactamente en centavos', () => {
    const saldo = subtractMoneyCents(toMoneyCents('4000.00')!, toMoneyCents('2999.51')!);
    expect(moneyCentsToFormValue(saldo)).toBe('1000.49');
    expect(moneyCentsToApi(sumMoneyCents([toMoneyCents('0.10')!, toMoneyCents('0.20')!]))).toBe(0.3);
    expect(moneyCentsToFormValue(subtractMoneyCents(saldo, toMoneyCents('500.00')!))).toBe('500.49');
  });

  it('acepta negativos cuando el circuito lo requiere y compara sin tolerancias', () => {
    expect(moneyCentsToFormValue(toMoneyCents('-12.50')!)).toBe('-12.50');
    expect(compareMoneyCents(toMoneyCents('1000.49')!, toMoneyCents('1000.50')!)).toBe(-1);
  });

  it('rechaza entradas inválidas y precisión ajena a importes finales', () => {
    expect(toMoneyCents('1.001')).toBeNull();
    expect(toMoneyCents('0.125')).toBeNull();
    expect(toMoneyCents('12.3456')).toBeNull();
    expect(toMoneyCents(Number.NaN)).toBeNull();
    expect(toMoneyCents(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('corrige sólo artefactos binarios cercanos a un centavo exacto', () => {
    expect(moneyCentsToFormValue(toMoneyCents(1000.4899999999998)!)).toBe('1000.49');
    expect(toMoneyCents(1000.491)).toBeNull();
  });
});
