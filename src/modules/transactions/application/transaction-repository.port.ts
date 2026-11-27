import type { Currency } from '../domain/currency-conversion';

export interface NewTransactionRecord {
  userId: string;
  exchangeRateId: string;
  monedaOrigen: Currency;
  monedaDestino: Currency;
  monto: string;
  montoCambiado: string;
  tipoCambio: string;
  compra: string;
  venta: string;
  origenTipoCambio: string;
  fechaTipoCambio: string;
  fecha: Date;
}

export interface TransactionRecord extends NewTransactionRecord {
  id: string;
}

export const TRANSACTION_REPOSITORY = Symbol('TRANSACTION_REPOSITORY');

export interface AdminTransactionRecord extends TransactionRecord {
  usuario: { id: string; nombre: string; email: string } | null;
}

export interface TransactionRepositoryPort {
  findHistoryPage(
    userId: string,
    start: Date,
    endExclusive: Date,
    page: number,
    limit: number,
  ): Promise<{ items: TransactionRecord[]; total: number }>;
  create(input: NewTransactionRecord): Promise<TransactionRecord>;
  findById(id: string, userId?: string): Promise<TransactionRecord | null>;
  findActivity(userId?: string): Promise<AdminTransactionRecord[]>;
  findHistory(
    userId: string,
    start: Date,
    endExclusive: Date,
  ): Promise<TransactionRecord[]>;
}
