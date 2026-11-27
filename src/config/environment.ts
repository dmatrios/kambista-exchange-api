export function validateEnvironment(
  env: Record<string, unknown>,
): Record<string, unknown> {
  const mongoUri = requiredString(env, 'MONGODB_URI');
  try {
    new URL(mongoUri);
  } catch {
    throw new Error('MONGODB_URI must be a valid connection URL.');
  }

  const jwtSecret = requiredString(env, 'JWT_ACCESS_SECRET');
  if (jwtSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must contain at least 32 characters.');
  }

  positiveInteger(env.PORT, 3001, 'PORT', 65_535);
  positiveInteger(env.JWT_ACCESS_TTL_SECONDS, 900, 'JWT_ACCESS_TTL_SECONDS');
  positiveInteger(
    env.JWT_REFRESH_TTL_SECONDS,
    604800,
    'JWT_REFRESH_TTL_SECONDS',
  );
  positiveInteger(
    env.EXCHANGE_RATE_MAX_AGE_MS,
    90_000,
    'EXCHANGE_RATE_MAX_AGE_MS',
  );

  const sunatUrl = env.SUNAT_URL;
  if (sunatUrl !== undefined) {
    try {
      const url = new URL(String(sunatUrl));
      if (url.protocol !== 'https:') throw new Error();
    } catch {
      throw new Error('SUNAT_URL must be an HTTPS URL.');
    }
  }
  return env;
}

function requiredString(env: Record<string, unknown>, key: string): string {
  const value = env[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${key} is required.`);
  }
  return value;
}

function positiveInteger(
  value: unknown,
  fallback: number,
  key: string,
  maximum = Number.MAX_SAFE_INTEGER,
): number {
  const parsed = value === undefined ? fallback : Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new Error(
      `${key} must be a positive integer no greater than ${maximum}.`,
    );
  }
  return parsed;
}
