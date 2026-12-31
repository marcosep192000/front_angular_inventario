export type MoneyCents = bigint;

const CENTS = 100n;
const BINARY_ARTIFACT_EPSILON = 0.000000001;

/** Parses final monetary amounts only; quantities and unit prices must keep their own precision. */
export function toMoneyCents(value: unknown): MoneyCents | null {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return centsFromNumber(value);
  if (typeof value !== 'string') return null;

  const match = /^(-?)(\d+)(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = BigInt(match[2]) * CENTS + BigInt((match[3] ?? '').padEnd(2, '0'));
  return match[1] === '-' ? -cents : cents;
}

export function sumMoneyCents(values: readonly MoneyCents[]): MoneyCents {
  return values.reduce((total, value) => total + value, 0n);
}

export function subtractMoneyCents(left: MoneyCents, right: MoneyCents): MoneyCents {
  return left - right;
}

export function compareMoneyCents(left: MoneyCents, right: MoneyCents): number {
  return left === right ? 0 : left > right ? 1 : -1;
}

export function moneyCentsToFormValue(value: MoneyCents): string {
  const sign = value < 0n ? '-' : '';
  const absolute = value < 0n ? -value : value;
  return `${sign}${absolute / CENTS}.${(absolute % CENTS).toString().padStart(2, '0')}`;
}

/** Converts an exact cent amount to the existing numeric JSON contract. */
export function moneyCentsToApi(value: MoneyCents): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < -BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('El importe excede el rango numérico seguro.');
  }
  return Number(value) / Number(CENTS);
}

function centsFromNumber(value: number): MoneyCents | null {
  if (!Number.isFinite(value)) return null;
  const nearestCents = Math.round(value * Number(CENTS));
  if (!Number.isSafeInteger(nearestCents) || Math.abs(value - nearestCents / Number(CENTS)) > BINARY_ARTIFACT_EPSILON) {
    return null;
  }
  return BigInt(nearestCents);
}
