import { Inject, Injectable } from '@nestjs/common';
import { UserRole } from '../../shared/user-role';
import {
  NewUserRecord,
  USER_REPOSITORY,
  UserRecord,
} from './application/user-repository.port';
import type { UserRepositoryPort } from './application/user-repository.port';

@Injectable()
export class UsersService {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly users: UserRepositoryPort,
  ) {}

  findByEmail(
    email: string,
    includePasswordHash = false,
  ): Promise<UserRecord | null> {
    return this.users.findByEmail(
      email.trim().toLowerCase(),
      includePasswordHash,
    );
  }

  create(input: Omit<NewUserRecord, 'rol'>): Promise<UserRecord> {
    return this.users.create({ ...input, rol: UserRole.User });
  }

  search(query: string) {
    if (query.trim().length < 2) return Promise.resolve([]);
    return this.users.search(query);
  }

  findById(id: string): Promise<UserRecord | null> {
    return this.users.findById(id);
  }
}
