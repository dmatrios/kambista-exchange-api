import Decimal from 'decimal.js';

export type Currency = 'USD' | 'PEN';

export interface ConversionRates {
  compra: string;
  venta: string;
}

export interface ConversionResult {
  appliedRate: Decimal;
  converted: Decimal;
}

export class InvalidExchangeRateError extends Error {
  constructor() {
    super('The exchange rate must be a positive decimal.');
    this.name = 'InvalidExchangeRateError';
  }
}

export function calculateConversion(
  amount: Decimal,
  from: Currency,
  rates: ConversionRates,
): ConversionResult {
  const appliedRate = new Decimal(from === 'USD' ? rates.venta : rates.compra);
  if (!appliedRate.isFinite() || !appliedRate.gt(0)) {
    throw new InvalidExchangeRateError();
  }

  const converted =
    from === 'USD' ? amount.mul(appliedRate) : amount.div(appliedRate);
  return {
    appliedRate,
    converted: converted.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
  };
}
