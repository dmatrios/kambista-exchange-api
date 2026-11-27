import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { EXCHANGE_RATE_REPOSITORY } from './application/exchange-rate-repository.port';
import {
  ExchangeRate,
  ExchangeRateSchema,
} from './infrastructure/exchange-rate.schema';
import { MongooseExchangeRateRepository } from './infrastructure/mongoose-exchange-rate.repository';
import { ExchangeRatesController } from './exchange-rates.controller';
import { ExchangeRatesService } from './exchange-rates.service';
import { SunatProvider } from './sunat.provider';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: ExchangeRate.name, schema: ExchangeRateSchema },
    ]),
  ],
  controllers: [ExchangeRatesController],
  providers: [
    ExchangeRatesService,
    SunatProvider,
    {
      provide: EXCHANGE_RATE_REPOSITORY,
      useClass: MongooseExchangeRateRepository,
    },
  ],
  exports: [ExchangeRatesService],
})
export class ExchangeRatesModule {}
