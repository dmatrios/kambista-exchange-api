import { Test } from '@nestjs/testing';
import { ConsoleLogger, ValidationPipe } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import Decimal from 'decimal.js';
import { SunatProvider } from '../../src/modules/exchange-rates/sunat.provider';
import { logHttpRequest } from '../../src/shared/http-logging';

async function bootstrap() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const uri = process.env.MONGODB_TEST_URI ?? process.env.MONGODB_URI;
  if (!uri)
    throw new Error(
      'Set MONGODB_TEST_URI before starting the integration server.',
    );
  const url = new URL(uri);
  url.pathname = `/kambista_test_browser_${randomUUID().replaceAll('-', '')}`;
  process.env.MONGODB_URI = url.toString();
  process.env.JWT_ACCESS_SECRET = randomUUID() + randomUUID();
  const load = createRequire(__filename);
  const { AppModule } = load(
    '../../src/app.module',
  ) as typeof import('../../src/app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(SunatProvider)
    .useValue({
      fetchQuote: async () => ({
        compra: new Decimal('3.733'),
        venta: new Decimal('3.739'),
        origen: 'SUNAT',
        moneda: 'USD',
        fecha: new Date().toISOString().slice(0, 10),
      }),
    })
    .compile();
  const app = module.createNestApplication({
    logger: new ConsoleLogger({ json: true }),
  });
  app.setGlobalPrefix('v1');
  app.use(logHttpRequest);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  let closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    const db = app.get<Connection>(getConnectionToken());
    if (db.name.startsWith('kambista_test_browser_')) await db.dropDatabase();
    await app.close();
    process.exit(0);
  };
  process.once('SIGTERM', () => void close());
  process.once('SIGINT', () => void close());
  await app.listen(3188, '127.0.0.1');
}

void bootstrap();
