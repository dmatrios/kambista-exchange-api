import Decimal from 'decimal.js';
import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../shared/authenticated-user';
import { UserRole } from '../../shared/user-role';
import type { CurrentExchangeRate } from '../exchange-rates/exchange-rates.service';
import { calculateConversion } from './domain/currency-conversion';
import type { TransactionRepositoryPort } from './application/transaction-repository.port';
import { TransactionsService } from './transactions.service';
import type { CreateTransactionDto } from './dto/create-transaction.dto';
import { TransactionEvents } from './transaction-events.service';

const rate: CurrentExchangeRate = {
  id: '65a000000000000000000001',
  compra: '3.733',
  venta: '3.739',
  origen: 'SUNAT',
  moneda: 'USD',
  fecha: '2026-11-25',
  fetchedAt: new Date('2026-11-25T12:00:00.000Z'),
};

describe('currency conversion', () => {
  it('uses the sell rate for USD to PEN and rounds to two decimals', () => {
    const result = calculateConversion(new Decimal('100'), 'USD', rate);
    expect(result.appliedRate.toString()).toBe('3.739');
    expect(result.converted.toString()).toBe('373.9');
  });

  it('uses the buy rate for PEN to USD and rounds to two decimals', () => {
    const result = calculateConversion(new Decimal('100'), 'PEN', rate);
    expect(result.appliedRate.toString()).toBe('3.733');
    expect(result.converted.toString()).toBe('26.79');
  });

  it('rejects a non-positive exchange rate', () => {
    expect(() =>
      calculateConversion(new Decimal('100'), 'USD', { ...rate, venta: '0' }),
    ).toThrow();
  });
});

describe('TransactionsService', () => {
  const ownId = '65a000000000000000000001';
  const otherId = '65a000000000000000000002';
  const repository = {
    create: jest.fn(),
    findHistory: jest.fn(),
    findById: jest.fn(),
  };
  const rates = { getLatestUsable: jest.fn() };
  const events = new TransactionEvents();
  const publish = jest.spyOn(events, 'publish');
  let service: TransactionsService;

  beforeEach(() => {
    jest.clearAllMocks();
    rates.getLatestUsable.mockResolvedValue(rate);
    repository.create.mockImplementation(async (record) => ({
      ...record,
      id: '65a000000000000000000099',
    }));
    repository.findHistory.mockResolvedValue([]);
    repository.findById.mockResolvedValue(null);
    service = new TransactionsService(
      repository as unknown as TransactionRepositoryPort,
      rates as unknown as {
        getLatestUsable: () => Promise<CurrentExchangeRate>;
      },
      events,
    );
  });

  it('stores the server-calculated amount and rate snapshot', async () => {
    const user: AuthenticatedUser = { userId: ownId, role: UserRole.User };
    const result = await service.create(user, {
      monedaOrigen: 'USD',
      monedaDestino: 'PEN',
      monto: 100,
    } satisfies CreateTransactionDto);

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: ownId,
        exchangeRateId: rate.id,
        monto: '100',
        montoCambiado: '373.9',
        tipoCambio: '3.739',
        compra: '3.733',
        venta: '3.739',
      }),
    );
    expect(result.montoCambiado).toBe(373.9);
    expect(publish).toHaveBeenCalledWith('65a000000000000000000099');
  });

  it('does not announce an operation when persistence fails', async () => {
    repository.create.mockRejectedValueOnce(new Error('Database unavailable'));
    await expect(
      service.create(
        { userId: ownId, role: UserRole.User },
        {
          monedaOrigen: 'USD',
          monedaDestino: 'PEN',
          monto: 100,
        },
      ),
    ).rejects.toThrow('Database unavailable');
    expect(publish).not.toHaveBeenCalled();
  });

  it('ignores another userId for a normal user and uses inclusive Lima date filters', async () => {
    const user: AuthenticatedUser = { userId: ownId, role: UserRole.User };
    await service.history(user, {
      startDate: '2026-11-26',
      endDate: '2026-11-27',
      userId: otherId,
    });

    const [userId, start, endExclusive] = repository.findHistory.mock.calls[0];
    expect(userId).toBe(ownId);
    expect(start.toISOString()).toBe('2026-11-26T05:00:00.000Z');
    expect(endExclusive.toISOString()).toBe('2026-11-28T05:00:00.000Z');
  });

  it('allows an admin to select another user', async () => {
    const admin: AuthenticatedUser = { userId: ownId, role: UserRole.Admin };
    await service.history(admin, {
      startDate: '2026-11-26',
      endDate: '2026-11-26',
      userId: otherId,
    });
    expect(repository.findHistory.mock.calls[0][0]).toBe(otherId);
  });

  it('limits operation details to the authenticated user', async () => {
    await expect(
      service.detail({ userId: ownId, role: UserRole.User }, otherId),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.findById).toHaveBeenCalledWith(otherId, ownId);
  });

  it('returns the saved quote with the detail and allows admin access', async () => {
    repository.findById.mockResolvedValue({
      id: otherId,
      userId: otherId,
      monedaOrigen: 'USD',
      monedaDestino: 'PEN',
      monto: '100',
      montoCambiado: '373.9',
      tipoCambio: '3.739',
      compra: '3.733',
      venta: '3.739',
      origenTipoCambio: 'SUNAT',
      fechaTipoCambio: '2026-11-25',
      fecha: new Date('2026-11-25T12:00:00Z'),
    });
    const detail = await service.detail(
      { userId: ownId, role: UserRole.Admin },
      otherId,
    );
    expect(repository.findById).toHaveBeenCalledWith(otherId, undefined);
    expect(detail).toEqual(
      expect.objectContaining({
        compra: 3.733,
        venta: 3.739,
        montoCambiado: 373.9,
      }),
    );
  });

  it('rejects invalid calendar dates and inverted ranges', async () => {
    const user: AuthenticatedUser = { userId: ownId, role: UserRole.User };
    await expect(
      service.history(user, { startDate: '2026-02-30', endDate: '2026-03-01' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.history(user, { startDate: '2026-11-27', endDate: '2026-11-26' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not permit a same-currency conversion', async () => {
    const user: AuthenticatedUser = { userId: ownId, role: UserRole.User };
    await expect(
      service.create(user, {
        monedaOrigen: 'USD',
        monedaDestino: 'USD',
        monto: 100,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(rates.getLatestUsable).not.toHaveBeenCalled();
  });

  it('maps an invalid stored rate to service unavailable', async () => {
    const user: AuthenticatedUser = { userId: ownId, role: UserRole.User };
    rates.getLatestUsable.mockResolvedValue({ ...rate, venta: '0' });
    await expect(
      service.create(user, {
        monedaOrigen: 'USD',
        monedaDestino: 'PEN',
        monto: 100,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
