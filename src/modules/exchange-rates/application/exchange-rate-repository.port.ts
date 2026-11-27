export interface ExchangeRateRecord {
  id: string;
  compra: string;
  venta: string;
  origen: string;
  moneda: string;
  fecha: string;
  fetchedAt: Date;
}

export type NewExchangeRateRecord = Omit<ExchangeRateRecord, 'id'>;

export const EXCHANGE_RATE_REPOSITORY = Symbol('EXCHANGE_RATE_REPOSITORY');

export interface ExchangeRateRepositoryPort {
  findLatest(): Promise<ExchangeRateRecord | null>;
  create(input: NewExchangeRateRecord): Promise<ExchangeRateRecord>;
}
