export interface SessionRecord {
  id: string;
  userId: string;
  generation: number;
  rotatedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
}

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');

export interface SessionRepositoryPort {
  create(session: SessionRecord): Promise<void>;
  find(id: string): Promise<SessionRecord | null>;
  rotate(
    id: string,
    generation: number,
    now: Date,
  ): Promise<SessionRecord | null>;
  revoke(id: string, now: Date): Promise<void>;
}
