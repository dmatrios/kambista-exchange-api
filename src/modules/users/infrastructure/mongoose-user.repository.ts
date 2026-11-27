import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  UserRecord,
  NewUserRecord,
  UserRepositoryPort,
} from '../application/user-repository.port';
import { User } from './user.schema';

@Injectable()
export class MongooseUserRepository implements UserRepositoryPort {
  constructor(@InjectModel(User.name) private readonly users: Model<User>) {}

  async findById(id: string): Promise<UserRecord | null> {
    const user = await this.users.findById(id).exec();
    return user ? this.toRecord(user) : null;
  }

  async findByEmail(
    email: string,
    includePasswordHash = false,
  ): Promise<UserRecord | null> {
    const query = this.users.findOne({ email: email.trim().toLowerCase() });
    if (includePasswordHash) query.select('+passwordHash');
    const user = await query.exec();
    return user ? this.toRecord(user) : null;
  }

  async create(input: NewUserRecord): Promise<UserRecord> {
    const user = await this.users.create(input);
    return this.toRecord(user);
  }

  async search(query: string) {
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escaped, 'i');
    const users = await this.users
      .find({ $or: [{ nombre: pattern }, { email: pattern }] })
      .select('nombre email')
      .sort({ nombre: 1, _id: 1 })
      .limit(10)
      .exec();
    return users.map((user) => ({
      id: user.id,
      nombre: user.nombre,
      email: user.email,
    }));
  }

  private toRecord(user: {
    id: string;
    nombre: string;
    email: string;
    passwordHash?: string;
    rol: UserRecord['rol'];
  }): UserRecord {
    return {
      id: user.id,
      nombre: user.nombre,
      email: user.email,
      passwordHash: user.passwordHash,
      rol: user.rol,
    };
  }
}
