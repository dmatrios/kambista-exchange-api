import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  NewTransactionRecord,
  TransactionRecord,
  TransactionRepositoryPort,
  AdminTransactionRecord,
} from '../application/transaction-repository.port';
import { Transaction } from './transaction.schema';

@Injectable()
export class MongooseTransactionRepository implements TransactionRepositoryPort {
  constructor(
    @InjectModel(Transaction.name)
    private readonly transactions: Model<Transaction>,
  ) {}

  async create(input: NewTransactionRecord): Promise<TransactionRecord> {
    const transaction = await this.transactions.create({
      userId: new Types.ObjectId(input.userId),
      exchangeRateId: new Types.ObjectId(input.exchangeRateId),
      monedaOrigen: input.monedaOrigen,
      monedaDestino: input.monedaDestino,
      monto: Types.Decimal128.fromString(input.monto),
      montoCambiado: Types.Decimal128.fromString(input.montoCambiado),
      tipoCambio: Types.Decimal128.fromString(input.tipoCambio),
      compra: Types.Decimal128.fromString(input.compra),
      venta: Types.Decimal128.fromString(input.venta),
      origenTipoCambio: input.origenTipoCambio,
      fechaTipoCambio: input.fechaTipoCambio,
      fecha: input.fecha,
    });
    return this.toRecord(transaction);
  }

  async findHistory(
    userId: string,
    start: Date,
    endExclusive: Date,
  ): Promise<TransactionRecord[]> {
    const transactions = await this.transactions
      .find({
        userId: new Types.ObjectId(userId),
        fecha: { $gte: start, $lt: endExclusive },
      })
      .sort({ fecha: -1, _id: -1 })
      .exec();
    return transactions.map((transaction) => this.toRecord(transaction));
  }

  async findHistoryPage(
    userId: string,
    start: Date,
    endExclusive: Date,
    page: number,
    limit: number,
  ) {
    const filter = {
      userId: new Types.ObjectId(userId),
      fecha: { $gte: start, $lt: endExclusive },
    };
    // A single aggregation keeps the count and page on the same read.
    const [result] = await this.transactions
      .aggregate<{
        items: (Transaction & { _id: Types.ObjectId })[];
        count: { value: number }[];
      }>([
        { $match: filter },
        { $sort: { fecha: -1, _id: -1 } },
        {
          $facet: {
            items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
            count: [{ $count: 'value' }],
          },
        },
      ])
      .exec();
    return {
      items: (result?.items ?? []).map((record) =>
        this.toRecord({ ...record, id: record._id.toString() }),
      ),
      total: result?.count[0]?.value ?? 0,
    };
  }

  async findById(
    id: string,
    userId?: string,
  ): Promise<TransactionRecord | null> {
    const filter: { _id: Types.ObjectId; userId?: Types.ObjectId } = {
      _id: new Types.ObjectId(id),
    };
    if (userId) filter.userId = new Types.ObjectId(userId);
    const transaction = await this.transactions.findOne(filter).exec();
    return transaction ? this.toRecord(transaction) : null;
  }

  async findActivity(userId?: string): Promise<AdminTransactionRecord[]> {
    const records = await this.transactions
      .aggregate<
        Transaction & {
          _id: Types.ObjectId;
          owner: { _id: Types.ObjectId; nombre: string; email: string }[];
        }
      >([
        { $match: userId ? { userId: new Types.ObjectId(userId) } : {} },
        { $sort: { fecha: -1, _id: -1 } },
        { $limit: 50 },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            pipeline: [{ $project: { nombre: 1, email: 1 } }],
            as: 'owner',
          },
        },
      ])
      .exec();
    return records.map((record) => ({
      ...this.toRecord({ ...record, id: record._id.toString() }),
      usuario: record.owner[0]
        ? {
            id: record.owner[0]._id.toString(),
            nombre: record.owner[0].nombre,
            email: record.owner[0].email,
          }
        : null,
    }));
  }

  private toRecord(transaction: {
    id: string;
    userId: Types.ObjectId;
    exchangeRateId: Types.ObjectId;
    monedaOrigen: 'USD' | 'PEN';
    monedaDestino: 'USD' | 'PEN';
    monto: Types.Decimal128;
    montoCambiado: Types.Decimal128;
    tipoCambio: Types.Decimal128;
    compra: Types.Decimal128;
    venta: Types.Decimal128;
    origenTipoCambio: string;
    fechaTipoCambio: string;
    fecha: Date;
  }): TransactionRecord {
    return {
      id: transaction.id,
      userId: transaction.userId.toString(),
      exchangeRateId: transaction.exchangeRateId.toString(),
      monedaOrigen: transaction.monedaOrigen,
      monedaDestino: transaction.monedaDestino,
      monto: transaction.monto.toString(),
      montoCambiado: transaction.montoCambiado.toString(),
      tipoCambio: transaction.tipoCambio.toString(),
      compra: transaction.compra.toString(),
      venta: transaction.venta.toString(),
      origenTipoCambio: transaction.origenTipoCambio,
      fechaTipoCambio: transaction.fechaTipoCambio,
      fecha: transaction.fecha,
    };
  }
}
