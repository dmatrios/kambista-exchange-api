import { INestApplication, ValidationPipe, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getConnectionToken } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import Decimal from 'decimal.js';
import request from 'supertest';
import { SunatProvider } from '../src/modules/exchange-rates/sunat.provider';
import { logHttpRequest } from '../src/shared/http-logging';

interface Login {
  access_token: string;
  refresh_token: string;
  usuario: { id: string; rol: string };
}

describe('exchange flow with MongoDB', () => {
  let app: INestApplication;
  let db: Connection;
  let owner: Login;
  let other: Login;
  let admin: Login;
  let transactionId: string;
  const password = 'Integration-Password-123';
  const suffix = randomUUID();
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const range = { startDate: today, endDate: today };
  const email = (name: string) => `${name}-${suffix}@example.test`;
  const logs = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation(() => undefined);
  const warnings = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);

  beforeAll(async () => {
    const uri = process.env.MONGODB_TEST_URI;
    if (!uri)
      throw new Error(
        'MONGODB_TEST_URI is required. Use a dedicated local or CI MongoDB instance.',
      );
    const url = new URL(uri);
    url.pathname = `/kambista_test_${suffix.replaceAll('-', '')}`;
    process.env.MONGODB_URI = url.toString();
    process.env.JWT_ACCESS_SECRET = randomUUID() + randomUUID();
    const { AppModule } = await import('../src/app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SunatProvider)
      .useValue({
        fetchQuote: async () => ({
          compra: new Decimal('3.733'),
          venta: new Decimal('3.739'),
          origen: 'SUNAT',
          moneda: 'USD',
          fecha: today,
        }),
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('v1');
    app.use(logHttpRequest);
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    db = app.get<Connection>(getConnectionToken());
    await Promise.all(Object.values(db.models).map((model) => model.init()));
  });

  afterAll(async () => {
    if (db?.name.startsWith('kambista_test_')) await db.dropDatabase();
    if (app) await app.close();
    logs.mockRestore();
    warnings.mockRestore();
  });

  const api = () => request(app.getHttpServer());
  const bearer = (user: Login) => `Bearer ${user.access_token}`;
  async function login(name: string): Promise<Login> {
    const result = await api()
      .post('/v1/auth/login')
      .send({ email: email(name), password })
      .expect(200);
    return result.body as Login;
  }

  it('registers, logs in, converts both directions and reads persisted history and detail', async () => {
    for (const name of ['owner', 'other', 'admin']) {
      const registered = await api()
        .post('/v1/auth/register')
        .send({ nombre: name, email: email(name), password })
        .expect(201);
      expect(registered.body.rol).toBe('user');
      expect(registered.body).not.toHaveProperty('passwordHash');
    }
    await db
      .collection('users')
      .updateOne({ email: email('admin') }, { $set: { rol: 'admin' } });
    owner = await login('owner');
    other = await login('other');
    admin = await login('admin');
    expect(admin.usuario.rol).toBe('admin');
    const converted = await api()
      .post('/v1/transactions')
      .set('Authorization', bearer(owner))
      .send({ monedaOrigen: 'USD', monedaDestino: 'PEN', monto: 100 })
      .expect(201);
    transactionId = converted.body.id as string;
    expect(converted.body.montoCambiado).toBe(373.9);
    expect(converted.body.tipoCambio).toBe(3.739);
    const reverse = await api()
      .post('/v1/transactions')
      .set('Authorization', bearer(owner))
      .send({ monedaOrigen: 'PEN', monedaDestino: 'USD', monto: 100 })
      .expect(201);
    expect(reverse.body.montoCambiado).toBe(26.79);
    expect(reverse.body.tipoCambio).toBe(3.733);
    const history = await api()
      .get('/v1/transactions/history')
      .set('Authorization', bearer(owner))
      .query(range)
      .expect(200);
    expect(history.body).toHaveLength(2);
    expect(history.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: transactionId, montoCambiado: 373.9 }),
      ]),
    );
    const detail = await api()
      .get(`/v1/transactions/${transactionId}`)
      .set('Authorization', bearer(owner))
      .expect(200);
    expect(detail.body).toMatchObject({
      compra: 3.733,
      venta: 3.739,
      origenTipoCambio: 'SUNAT',
    });
    const saved = await db
      .collection('transactions')
      .findOne({ userId: new Types.ObjectId(owner.usuario.id) });
    expect(saved?.monto._bsontype).toBe('Decimal128');
  });

  it('enforces ownership and admin permissions on history, detail and activity', async () => {
    await api().get('/v1/transactions/history').query(range).expect(401);
    await api()
      .get('/v1/transactions/history')
      .set('Authorization', bearer(other))
      .query({ ...range, userId: owner.usuario.id })
      .expect(200, []);
    await api()
      .get(`/v1/transactions/${transactionId}`)
      .set('Authorization', bearer(other))
      .expect(404);
    for (const path of [
      '/admin/users?search=owner',
      '/admin/transactions',
      '/admin/transactions/events',
    ]) {
      await api()
        .get('/v1' + path)
        .set('Authorization', bearer(owner))
        .expect(403);
    }
    const history = await api()
      .get('/v1/transactions/history')
      .set('Authorization', bearer(admin))
      .query({ ...range, userId: owner.usuario.id })
      .expect(200);
    expect(history.body).toHaveLength(2);
    await api()
      .get('/v1/transactions/history')
      .set('Authorization', bearer(admin))
      .query(range)
      .expect(200, []);
    await api()
      .get(`/v1/transactions/${transactionId}`)
      .set('Authorization', bearer(admin))
      .expect(200);
    const activity = await api()
      .get('/v1/admin/transactions')
      .set('Authorization', bearer(admin))
      .expect(200);
    expect(activity.body[0].usuario).toMatchObject({
      nombre: 'owner',
      email: email('owner'),
    });
    expect(JSON.stringify(activity.body)).not.toContain('passwordHash');
  });

  it('paginates without duplicates and validates limits', async () => {
    const first = await api()
      .get('/v1/transactions/history')
      .set('Authorization', bearer(owner))
      .query({ ...range, page: 1, limit: 1 })
      .expect(200);
    const second = await api()
      .get('/v1/transactions/history')
      .set('Authorization', bearer(owner))
      .query({ ...range, page: 2, limit: 1 })
      .expect(200);
    expect(first.body).toMatchObject({ page: 1, limit: 1, total: 2, pages: 2 });
    expect(first.body.items).toHaveLength(1);
    expect(first.body.items[0].id).not.toBe(second.body.items[0].id);
    await api()
      .get('/v1/transactions/history')
      .set('Authorization', bearer(owner))
      .query({ ...range, page: 3, limit: 1 })
      .expect(200, { items: [], page: 3, limit: 1, total: 2, pages: 2 });
    for (const query of [
      { limit: 101 },
      { limit: 0 },
      { page: 'abc' },
      { page: -1 },
    ]) {
      await api()
        .get('/v1/transactions/history')
        .set('Authorization', bearer(owner))
        .query({ ...range, ...query })
        .expect(400);
    }
  });

  it('rejects invalid amounts, currencies, extra fields and impossible dates', async () => {
    for (const body of [
      { monto: 0 },
      { monto: 1.001 },
      { monto: 10000000 },
      { monto: 'abc' },
      { monedaDestino: 'USD' },
      { monedaDestino: 'EUR' },
      { extra: true },
    ]) {
      await api()
        .post('/v1/transactions')
        .set('Authorization', bearer(owner))
        .send({
          monedaOrigen: 'USD',
          monedaDestino: 'PEN',
          monto: 100,
          ...body,
        })
        .expect(400);
    }
    await api()
      .get('/v1/transactions/history')
      .set('Authorization', bearer(owner))
      .query({ startDate: '2026-02-30', endDate: today })
      .expect(400);
  });

  it('rotates atomically, tolerates a simultaneous renewal and revokes reused tokens', async () => {
    const session = await login('owner');
    const invalidSignature =
      session.refresh_token.slice(0, -1) +
      (session.refresh_token.endsWith('a') ? 'b' : 'a');
    await api()
      .post('/v1/auth/refresh')
      .send({ refresh_token: invalidSignature })
      .expect(401);
    await api()
      .get('/v1/auth/session')
      .set('Authorization', bearer(session))
      .expect(200);
    const responses = await Promise.all(
      [1, 2].map(() =>
        api()
          .post('/v1/auth/refresh')
          .send({ refresh_token: session.refresh_token })
          .expect(200),
      ),
    );
    const renewed = responses[0].body as Login;
    expect(renewed.refresh_token).not.toBe(session.refresh_token);
    expect(renewed.refresh_token).toBe(responses[1].body.refresh_token);
    await api()
      .get('/v1/auth/session')
      .set('Authorization', bearer(renewed))
      .expect(200);
    const id = session.refresh_token.split('.')[0];
    await db.collection('sessions').updateOne({ _id: id } as never, {
      $set: { rotatedAt: new Date(Date.now() - 6000) },
    });
    await api()
      .post('/v1/auth/refresh')
      .send({ refresh_token: session.refresh_token })
      .expect(401);
    await api()
      .get('/v1/auth/session')
      .set('Authorization', bearer(renewed))
      .expect(401);
    await api()
      .post('/v1/auth/refresh')
      .send({ refresh_token: renewed.refresh_token })
      .expect(401);
  });

  it('revokes access immediately on logout, checks expiry and never stores bearer tokens', async () => {
    const session = await login('owner');
    await api()
      .post('/v1/auth/logout')
      .send({ refresh_token: session.refresh_token })
      .expect(204);
    await api()
      .get('/v1/auth/session')
      .set('Authorization', bearer(session))
      .expect(401);
    await api()
      .post('/v1/auth/refresh')
      .send({ refresh_token: session.refresh_token })
      .expect(401);
    await db
      .collection('sessions')
      .updateOne({ _id: other.refresh_token.split('.')[0] } as never, {
        $set: { expiresAt: new Date(Date.now() - 1000) },
      });
    await api()
      .post('/v1/auth/refresh')
      .send({ refresh_token: other.refresh_token })
      .expect(401);
    const sessions = JSON.stringify(
      await db.collection('sessions').find().toArray(),
    );
    expect(sessions).not.toContain(session.refresh_token);
    expect(sessions).not.toContain(session.access_token);
  });

  it('logs request context without passwords, email, tokens or query values', async () => {
    const response = await api()
      .get('/v1/transactions/history')
      .set('Authorization', bearer(owner))
      .query({ ...range, page: 1 })
      .expect(200);
    expect(response.headers['x-request-id']).toBeTruthy();
    const entries = logs.mock.calls.map((call) => call[0]);
    expect(entries).toContainEqual(
      expect.objectContaining({
        event: 'http_request',
        userId: owner.usuario.id,
        endpoint: '/v1/transactions/history',
        statusCode: 200,
        durationMs: expect.any(Number),
      }),
    );
    const output = JSON.stringify([...logs.mock.calls, ...warnings.mock.calls]);
    expect(output).not.toContain(password);
    expect(output).not.toContain(owner.access_token);
    expect(output).not.toContain(email('owner'));
  });

  it('limits repeated login attempts', async () => {
    let status = 0;
    for (let attempt = 0; attempt < 6; attempt++) {
      const response = await api()
        .post('/v1/auth/login')
        .send({ email: email('owner'), password: 'incorrect-password' });
      expect([401, 429]).toContain(response.status);
      status = response.status;
    }
    expect(status).toBe(429);
  });
});
