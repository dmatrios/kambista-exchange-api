import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

@Schema({ timestamps: true, versionKey: false })
export class ExchangeRate {
  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  compra!: Types.Decimal128;

  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  venta!: Types.Decimal128;

  @Prop({ required: true, default: 'SUNAT' })
  origen!: string;

  @Prop({ required: true, default: 'USD' })
  moneda!: string;

  @Prop({ required: true })
  fecha!: string;

  @Prop({ required: true })
  fetchedAt!: Date;
}

export type ExchangeRateDocument = HydratedDocument<ExchangeRate>;
export const ExchangeRateSchema = SchemaFactory.createForClass(ExchangeRate);
ExchangeRateSchema.index({ fetchedAt: -1 });
