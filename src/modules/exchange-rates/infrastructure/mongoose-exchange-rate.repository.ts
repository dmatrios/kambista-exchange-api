import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ExchangeRateRecord,
  NewExchangeRateRecord,
  ExchangeRateRepositoryPort,
} from '../application/exchange-rate-repository.port';
import { ExchangeRate } from './exchange-rate.schema';

@Injectable()
export class MongooseExchangeRateRepository implements ExchangeRateRepositoryPort {
  constructor(
    @InjectModel(ExchangeRate.name)
    private readonly rates: Model<ExchangeRate>,
  ) {}

  async findLatest(): Promise<ExchangeRateRecord | null> {
    const rate = await this.rates.findOne().sort({ fetchedAt: -1 }).exec();
    return rate ? this.toRecord(rate) : null;
  }

  async create(input: NewExchangeRateRecord): Promise<ExchangeRateRecord> {
    const rate = await this.rates.create({
      compra: Types.Decimal128.fromString(input.compra),
      venta: Types.Decimal128.fromString(input.venta),
      origen: input.origen,
      moneda: input.moneda,
      fecha: input.fecha,
      fetchedAt: input.fetchedAt,
    });
    return this.toRecord(rate);
  }

  private toRecord(rate: {
    id: string;
    compra: Types.Decimal128;
    venta: Types.Decimal128;
    origen: string;
    moneda: string;
    fecha: string;
    fetchedAt: Date;
  }): ExchangeRateRecord {
    return {
      id: rate.id,
      compra: rate.compra.toString(),
      venta: rate.venta.toString(),
      origen: rate.origen,
      moneda: rate.moneda,
      fecha: rate.fecha,
      fetchedAt: rate.fetchedAt,
    };
  }
}
