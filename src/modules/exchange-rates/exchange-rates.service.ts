import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import Decimal from 'decimal.js';
import {
  EXCHANGE_RATE_REPOSITORY,
  ExchangeRateRecord,
} from './application/exchange-rate-repository.port';
import type { ExchangeRateRepositoryPort } from './application/exchange-rate-repository.port';
import { SunatProvider } from './sunat.provider';

export type CurrentExchangeRate = ExchangeRateRecord;

@Injectable()
export class ExchangeRatesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ExchangeRatesService.name);
  private inFlight?: Promise<void>;
  private latest?: CurrentExchangeRate;

  constructor(
    @Inject(EXCHANGE_RATE_REPOSITORY)
    private readonly rates: ExchangeRateRepositoryPort,
    private readonly provider: SunatProvider,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.synchronize();
    } catch (error) {
      this.logger.warn(`Initial SUNAT sync failed: ${errorMessage(error)}`);
    }
  }

  @Cron('*/30 * * * * *')
  async synchronizeOnSchedule(): Promise<void> {
    try {
      await this.synchronize();
    } catch (error) {
      this.logger.warn(`SUNAT sync failed: ${errorMessage(error)}`);
    }
  }

  synchronize(): Promise<void> {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.fetchAndStore().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  async getLatestUsable(): Promise<CurrentExchangeRate> {
    const maxAge = positiveInteger(
      this.config.get('EXCHANGE_RATE_MAX_AGE_MS'),
      90_000,
    );
    if (this.latest && Date.now() - this.latest.fetchedAt.getTime() <= maxAge) {
      return this.latest;
    }

    const rate = await this.rates.findLatest();
    if (!rate) {
      throw new ServiceUnavailableException(
        'Aún no hay un tipo de cambio válido disponible.',
      );
    }
    if (Date.now() - rate.fetchedAt.getTime() > maxAge) {
      throw new ServiceUnavailableException(
        'El tipo de cambio disponible está desactualizado.',
      );
    }
    this.latest = rate;
    return rate;
  }

  private async fetchAndStore(): Promise<void> {
    const quote = await this.provider.fetchQuote();
    const saved = await this.rates.create({
      compra: new Decimal(quote.compra).toString(),
      venta: new Decimal(quote.venta).toString(),
      origen: quote.origen,
      moneda: quote.moneda,
      fecha: quote.fecha,
      fetchedAt: new Date(),
    });
    this.latest = saved;
    this.logger.log(`Stored SUNAT rate dated ${quote.fecha}`);
  }
}

function positiveInteger(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}
