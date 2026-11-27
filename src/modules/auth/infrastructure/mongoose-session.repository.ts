import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type {
  SessionRecord,
  SessionRepositoryPort,
} from '../application/session-repository.port';
import { Session } from './session.schema';

@Injectable()
export class MongooseSessionRepository implements SessionRepositoryPort {
  constructor(
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
  ) {}

  async create(session: SessionRecord): Promise<void> {
    const { id, ...values } = session;
    await this.sessions.create({ _id: id, ...values });
  }

  async find(id: string): Promise<SessionRecord | null> {
    const session = await this.sessions.findById(id).lean().exec();
    return session ? { ...session, id: session._id } : null;
  }

  async rotate(
    id: string,
    generation: number,
    now: Date,
  ): Promise<SessionRecord | null> {
    const session = await this.sessions
      .findOneAndUpdate(
        { _id: id, generation, revokedAt: null, expiresAt: { $gt: now } },
        { $inc: { generation: 1 }, $set: { rotatedAt: now } },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    return session ? { ...session, id: session._id } : null;
  }

  async revoke(id: string, now: Date): Promise<void> {
    await this.sessions
      .updateOne({ _id: id, revokedAt: null }, { $set: { revokedAt: now } })
      .exec();
  }
}
