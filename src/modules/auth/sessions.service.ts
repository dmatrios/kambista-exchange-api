import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { SESSION_REPOSITORY } from './application/session-repository.port';
import type {
  SessionRecord,
  SessionRepositoryPort,
} from './application/session-repository.port';

@Injectable()
export class SessionsService {
  private readonly secret: string;
  private readonly ttl: number;

  constructor(
    @Inject(SESSION_REPOSITORY)
    private readonly sessions: SessionRepositoryPort,
    config: ConfigService,
  ) {
    this.secret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
    this.ttl = Number(config.get('JWT_REFRESH_TTL_SECONDS', 604800));
  }

  async create(userId: string): Promise<SessionRecord> {
    const now = new Date();
    const session: SessionRecord = {
      id: randomUUID(),
      userId,
      generation: 0,
      rotatedAt: now,
      expiresAt: new Date(now.getTime() + this.ttl * 1000),
      revokedAt: null,
    };
    await this.sessions.create(session);
    return session;
  }

  token(session: SessionRecord): string {
    const value = `${session.id}.${session.generation}`;
    return `${value}.${this.signature(value)}`;
  }

  async rotate(token: string): Promise<SessionRecord> {
    const parsed = this.parse(token);
    const now = new Date();
    const session = await this.sessions.find(parsed.id);
    if (!this.active(session, now)) throw this.invalid();
    if (parsed.generation > session.generation) throw this.invalid();

    if (parsed.generation === session.generation) {
      const rotated = await this.sessions.rotate(
        session.id,
        parsed.generation,
        now,
      );
      if (rotated) return rotated;
    }

    // Concurrent requests may carry the cookie from just before the rotation.
    // Return the same successor instead of rotating twice or rejecting another tab.
    const current = await this.sessions.find(parsed.id);
    if (!this.active(current, now)) throw this.invalid();
    if (
      parsed.generation === current.generation - 1 &&
      now.getTime() - current.rotatedAt.getTime() <= 5000
    ) {
      return current;
    }
    await this.sessions.revoke(parsed.id, now);
    throw this.invalid();
  }

  async revoke(token: string): Promise<void> {
    const { id } = this.parse(token);
    await this.sessions.revoke(id, new Date());
  }

  async assertActive(id: string, userId: string): Promise<void> {
    const session = await this.sessions.find(id);
    if (!this.active(session, new Date()) || session.userId !== userId)
      throw this.invalid();
  }

  private active(
    session: SessionRecord | null,
    now: Date,
  ): session is SessionRecord {
    return !!session && !session.revokedAt && session.expiresAt > now;
  }

  private signature(value: string): string {
    return createHmac('sha256', this.secret)
      .update(`refresh:${value}`)
      .digest('base64url');
  }

  private parse(token: string): { id: string; generation: number } {
    const match = /^([a-f0-9-]{36})\.(0|[1-9]\d{0,9})\.([\w-]{43})$/.exec(
      token,
    );
    if (!match) throw this.invalid();
    const expected = Buffer.from(this.signature(`${match[1]}.${match[2]}`));
    if (!timingSafeEqual(expected, Buffer.from(match[3]))) throw this.invalid();
    return { id: match[1], generation: Number(match[2]) };
  }

  private invalid(): UnauthorizedException {
    return new UnauthorizedException(
      'La sesión ha vencido. Vuelve a iniciar sesión.',
    );
  }
}
