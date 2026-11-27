import { Test } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import request from 'supertest';
import { JwtAuthGuard } from '../src/modules/auth/jwt-auth.guard';
import { UserRole } from '../src/shared/user-role';
import { RegisterDto } from '../src/modules/auth/dto/register.dto';
import { LoginDto } from '../src/modules/auth/dto/login.dto';
import { LoginResponseDto } from '../src/modules/auth/dto/auth-response.dto';
import { TransactionsController } from '../src/modules/transactions/transactions.controller';
import { TransactionsService } from '../src/modules/transactions/transactions.service';
import { TransactionEvents } from '../src/modules/transactions/transaction-events.service';
import { TRANSACTION_REPOSITORY } from '../src/modules/transactions/application/transaction-repository.port';
import { ExchangeRatesService } from '../src/modules/exchange-rates/exchange-rates.service';

describe('transaction HTTP contract', () => {
  let app: INestApplication;
  const ownId = '65a000000000000000000001';
  const otherId = '65a000000000000000000002';
  const repository = {
    create: jest.fn(),
    findHistory: jest.fn(),
    findById: jest.fn(),
    findActivity: jest.fn(),
  };
  const rates = { getLatestUsable: jest.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TransactionsController],
      providers: [
        TransactionsService,
        TransactionEvents,
        { provide: TRANSACTION_REPOSITORY, useValue: repository },
        { provide: ExchangeRatesService, useValue: rates },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: {
          switchToHttp: () => {
            getRequest: () => {
              user: unknown;
              headers: Record<string, string>;
            };
          };
        }) => {
          const req = context.switchToHttp().getRequest();
          req.user = {
            userId: ownId,
            role:
              req.headers['x-test-role'] === 'admin'
                ? UserRole.Admin
                : UserRole.User,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    repository.findHistory.mockResolvedValue([]);
    rates.getLatestUsable.mockResolvedValue({
      id: '65a000000000000000000003',
      compra: '3.733',
      venta: '3.739',
      origen: 'SUNAT',
      fecha: '2026-11-27',
      fetchedAt: new Date(),
    });
    repository.create.mockImplementation(async (record) => ({
      ...record,
      id: otherId,
    }));
  });

  afterAll(async () => {
    await app.close();
  });

  it('ignores a non-Mongo userId for an ordinary user before accessing storage', async () => {
    await request(app.getHttpServer())
      .get('/v1/transactions/history')
      .query({
        startDate: '2026-11-01',
        endDate: '2026-11-27',
        userId: 'another-user',
      })
      .expect(200, []);
    expect(repository.findHistory.mock.calls[0][0]).toBe(ownId);
  });

  it('validates an admin filter and defaults to their own history when omitted', async () => {
    await request(app.getHttpServer())
      .get('/v1/transactions/history')
      .set('x-test-role', 'admin')
      .query({
        startDate: '2026-11-01',
        endDate: '2026-11-27',
        userId: 'invalid',
      })
      .expect(400);
    expect(repository.findHistory).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .get('/v1/transactions/history')
      .set('x-test-role', 'admin')
      .query({ startDate: '2026-11-01', endDate: '2026-11-27' })
      .expect(200, []);
    expect(repository.findHistory.mock.calls[0][0]).toBe(ownId);
  });

  it('returns the exact transaction fields required by the exercise', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/transactions')
      .send({ monedaOrigen: 'USD', monedaDestino: 'PEN', monto: 100 })
      .expect(201);
    expect(Object.keys(response.body).sort()).toEqual(
      [
        'id',
        'monedaOrigen',
        'monedaDestino',
        'monto',
        'montoCambiado',
        'tipoCambio',
        'fecha',
      ].sort(),
    );
    expect(response.body.montoCambiado).toBe(373.9);
    expect(response.body.tipoCambio).toBe(3.739);
  });

  it('rejects a conversion if no usable rate is available', async () => {
    rates.getLatestUsable.mockRejectedValueOnce(
      new ServiceUnavailableException('Sin cotización'),
    );
    await request(app.getHttpServer())
      .post('/v1/transactions')
      .send({ monedaOrigen: 'USD', monedaDestino: 'PEN', monto: 100 })
      .expect(503);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('documents the required inputs and response shapes in OpenAPI', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth().build(),
      {
        extraModels: [RegisterDto, LoginDto, LoginResponseDto],
      },
    );
    const schemas = document.components!.schemas!;
    expect(schemas.RegisterDto).toEqual(
      expect.objectContaining({
        required: expect.arrayContaining(['nombre', 'email', 'password']),
      }),
    );
    expect(schemas.CreateTransactionDto).toEqual(
      expect.objectContaining({
        required: expect.arrayContaining([
          'monedaOrigen',
          'monedaDestino',
          'monto',
        ]),
      }),
    );
    expect(schemas.TransactionResponseDto).toEqual(
      expect.objectContaining({
        required: expect.arrayContaining([
          'id',
          'montoCambiado',
          'tipoCambio',
          'fecha',
        ]),
      }),
    );
    expect(
      document.paths['/v1/transactions/history'].get!.responses['200'],
    ).toEqual(
      expect.objectContaining({
        content: {
          'application/json': {
            schema: {
              oneOf: [
                {
                  type: 'array',
                  items: {
                    $ref: '#/components/schemas/TransactionResponseDto',
                  },
                },
                { $ref: '#/components/schemas/HistoryPageDto' },
              ],
            },
          },
        },
      }),
    );
  });
});
