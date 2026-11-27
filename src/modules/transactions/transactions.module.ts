import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { ExchangeRatesModule } from '../exchange-rates/exchange-rates.module';
import { TRANSACTION_REPOSITORY } from './application/transaction-repository.port';
import {
  Transaction,
  TransactionSchema,
} from './infrastructure/transaction.schema';
import { MongooseTransactionRepository } from './infrastructure/mongoose-transaction.repository';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { UsersModule } from '../users/users.module';
import { AdminGuard } from '../auth/admin.guard';
import { TransactionEvents } from './transaction-events.service';
import { AdminActivityController } from './admin-activity.controller';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    ExchangeRatesModule,
    MongooseModule.forFeature([
      { name: Transaction.name, schema: TransactionSchema },
    ]),
  ],
  controllers: [TransactionsController, AdminActivityController],
  providers: [
    TransactionsService,
    TransactionEvents,
    AdminGuard,
    {
      provide: TRANSACTION_REPOSITORY,
      useClass: MongooseTransactionRepository,
    },
  ],
})
export class TransactionsModule {}
