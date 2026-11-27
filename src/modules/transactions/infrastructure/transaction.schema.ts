import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

@Schema({ timestamps: false, versionKey: false })
export class Transaction {
  @Prop({ required: true, type: MongooseSchema.Types.ObjectId })
  userId!: Types.ObjectId;

  @Prop({ required: true, type: MongooseSchema.Types.ObjectId })
  exchangeRateId!: Types.ObjectId;

  @Prop({ required: true, enum: ['USD', 'PEN'] })
  monedaOrigen!: 'USD' | 'PEN';

  @Prop({ required: true, enum: ['USD', 'PEN'] })
  monedaDestino!: 'USD' | 'PEN';

  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  monto!: Types.Decimal128;

  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  montoCambiado!: Types.Decimal128;

  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  tipoCambio!: Types.Decimal128;

  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  compra!: Types.Decimal128;

  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  venta!: Types.Decimal128;

  @Prop({ required: true, default: 'SUNAT' })
  origenTipoCambio!: string;

  @Prop({ required: true })
  fechaTipoCambio!: string;

  @Prop({ required: true, default: Date.now })
  fecha!: Date;
}

export type TransactionDocument = HydratedDocument<Transaction>;
export const TransactionSchema = SchemaFactory.createForClass(Transaction);
TransactionSchema.index({ userId: 1, fecha: -1, _id: -1 });
TransactionSchema.index({ fecha: -1, _id: -1 });
