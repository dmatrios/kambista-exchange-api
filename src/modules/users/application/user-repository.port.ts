import { UserRole } from '../../../shared/user-role';

export interface UserRecord {
  id: string;
  nombre: string;
  email: string;
  passwordHash?: string;
  rol: UserRole;
}

export interface NewUserRecord {
  nombre: string;
  email: string;
  passwordHash: string;
  rol: UserRole;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface UserRepositoryPort {
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(
    email: string,
    includePasswordHash?: boolean,
  ): Promise<UserRecord | null>;
  create(input: NewUserRecord): Promise<UserRecord>;
  search(query: string): Promise<Pick<UserRecord, 'id' | 'nombre' | 'email'>[]>;
}
