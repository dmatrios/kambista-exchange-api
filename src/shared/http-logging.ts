import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import type { AuthenticatedUser } from './authenticated-user';

const logger = new Logger('HTTP');

export function logHttpRequest(
  req: Request & { user?: AuthenticatedUser },
  res: Response,
  next: NextFunction,
): void {
  const start = process.hrtime.bigint();
  const requestId = randomUUID();
  res.setHeader('X-Request-Id', requestId);
  let logged = false;
  const log = () => {
    if (logged) return;
    logged = true;
    const context = {
      event: 'http_request',
      requestId,
      method: req.method,
      endpoint:
        typeof req.route?.path === 'string' ? req.route.path : 'unmatched',
      userId: req.user?.userId ?? null,
      statusCode: res.statusCode,
      durationMs: Math.round(Number(process.hrtime.bigint() - start) / 1e6),
      aborted: !res.writableFinished,
    };
    if (res.statusCode >= 500) logger.error(context);
    else if (res.statusCode >= 400) logger.warn(context);
    else logger.log(context);
  };
  res.once('finish', log);
  res.once('close', log);
  next();
}
