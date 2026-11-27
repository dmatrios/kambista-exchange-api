import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import { isMongoId } from 'class-validator';
import type { AuthenticatedUser } from '../../shared/authenticated-user';
import { UserRole } from '../../shared/user-role';
import { ExchangeRatesService } from '../exchange-rates/exchange-rates.service';
import {
  calculateConversion,
  InvalidExchangeRateError,
} from './domain/currency-conversion';
import { TRANSACTION_REPOSITORY } from './application/transaction-repository.port';
import type {
  NewTransactionRecord,
  TransactionRecord,
  TransactionRepositoryPort,
} from './application/transaction-repository.port';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { HistoryQueryDto } from './dto/history-query.dto';
import { TransactionEvents } from './transaction-events.service';

export interface TransactionResponse {
  id: string;
  monedaOrigen: 'USD' | 'PEN';
  monedaDestino: 'USD' | 'PEN';
  monto: number;
  montoCambiado: number;
  tipoCambio: number;
  fecha: string;
}

@Injectable()
export class TransactionsService {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepositoryPort,
    private readonly rates: ExchangeRatesService,
    private readonly events: TransactionEvents,
  ) {}

  async create(
    user: AuthenticatedUser,
    input: CreateTransactionDto,
  ): Promise<TransactionResponse> {
    if (input.monedaOrigen === input.monedaDestino) {
      throw new BadRequestException(
        'Las monedas de origen y destino deben ser distintas.',
      );
    }
    const amount = new Decimal(input.monto.toString());
    if (
      !amount.isFinite() ||
      !amount.gt(0) ||
      amount.decimalPlaces() > 2 ||
      amount.gt('9999999.99')
    ) {
      throw new BadRequestException(
        'El monto debe ser positivo y respetar el máximo de 9,999,999.99.',
      );
    }

    const rate = await this.rates.getLatestUsable();
    let conversion: ReturnType<typeof calculateConversion>;
    try {
      conversion = calculateConversion(amount, input.monedaOrigen, rate);
    } catch (error) {
      if (error instanceof InvalidExchangeRateError) {
        throw new ServiceUnavailableException(
          'El tipo de cambio no es válido.',
        );
      }
      throw error;
    }

    const record: NewTransactionRecord = {
      userId: user.userId,
      exchangeRateId: rate.id,
      monedaOrigen: input.monedaOrigen,
      monedaDestino: input.monedaDestino,
      monto: amount.toString(),
      montoCambiado: conversion.converted.toString(),
      tipoCambio: conversion.appliedRate.toString(),
      compra: new Decimal(rate.compra).toString(),
      venta: new Decimal(rate.venta).toString(),
      origenTipoCambio: rate.origen,
      fechaTipoCambio: rate.fecha,
      fecha: new Date(),
    };
    const transaction = await this.transactions.create(record);
    this.events.publish(transaction.id);
    return this.toResponse(transaction);
  }

  async history(
    user: AuthenticatedUser,
    query: HistoryQueryDto,
  ): Promise<
    | TransactionResponse[]
    | {
        items: TransactionResponse[];
        total: number;
        page: number;
        limit: number;
        pages: number;
      }
  > {
    if (
      user.role === UserRole.Admin &&
      query.userId &&
      !isMongoId(query.userId)
    ) {
      throw new BadRequestException('El ID de usuario no es válido.');
    }
    const start = limaDayStartUtc(query.startDate);
    const endStart = limaDayStartUtc(query.endDate);
    if (endStart < start) {
      throw new BadRequestException('El rango de fechas no es válido.');
    }
    const endExclusive = new Date(endStart.getTime() + 24 * 60 * 60 * 1000);
    const userId =
      user.role === UserRole.Admin && query.userId ? query.userId : user.userId;

    if (query.page !== undefined || query.limit !== undefined) {
      const page = query.page ?? 1;
      const limit = query.limit ?? 20;
      const result = await this.transactions.findHistoryPage(
        userId,
        start,
        endExclusive,
        page,
        limit,
      );
      return {
        items: result.items.map((item) => this.toResponse(item)),
        total: result.total,
        page,
        limit,
        pages: Math.ceil(result.total / limit),
      };
    }

    const transactions = await this.transactions.findHistory(
      userId,
      start,
      endExclusive,
    );
    return transactions.map((transaction) => this.toResponse(transaction));
  }

  private toResponse(transaction: TransactionRecord): TransactionResponse {
    return {
      id: transaction.id,
      monedaOrigen: transaction.monedaOrigen,
      monedaDestino: transaction.monedaDestino,
      monto: Number(transaction.monto),
      montoCambiado: Number(transaction.montoCambiado),
      tipoCambio: Number(transaction.tipoCambio),
      fecha: transaction.fecha.toISOString(),
    };
  }

  async detail(user: AuthenticatedUser, id: string) {
    const transaction = await this.transactions.findById(
      id,
      user.role === UserRole.Admin ? undefined : user.userId,
    );
    if (!transaction) throw new NotFoundException('Operación no encontrada.');
    return {
      ...this.toResponse(transaction),
      compra: Number(transaction.compra),
      venta: Number(transaction.venta),
      origenTipoCambio: transaction.origenTipoCambio,
      fechaTipoCambio: transaction.fechaTipoCambio,
    };
  }

  async activity(userId?: string) {
    const records = await this.transactions.findActivity(userId);
    return records.map((record) => ({
      ...this.toResponse(record),
      usuario: record.usuario,
    }));
  }
}

function limaDayStartUtc(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day
  ) {
    throw new BadRequestException(
      'La fecha debe ser un día calendario válido.',
    );
  }
  // America/Lima is UTC-05:00; using 05:00Z represents the local start of day.
  return new Date(Date.UTC(year, month - 1, day, 5));
}
