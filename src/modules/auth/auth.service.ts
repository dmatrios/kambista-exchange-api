import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { UserRole } from '../../shared/user-role';
import { UsersService } from '../users/users.service';
import type { UserRecord } from '../users/application/user-repository.port';
import type { SessionRecord } from './application/session-repository.port';
import { SessionsService } from './sessions.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly sessions: SessionsService,
  ) {}

  async register(input: {
    nombre: string;
    email: string;
    password: string;
  }): Promise<{ id: string; nombre: string; email: string; rol: UserRole }> {
    const email = input.email.trim().toLowerCase();
    if (Buffer.byteLength(input.password, 'utf8') > 72) {
      throw new BadRequestException(
        'La contraseña supera el límite permitido.',
      );
    }
    if (await this.users.findByEmail(email)) {
      throw new ConflictException('El correo ya está registrado.');
    }

    try {
      const user = await this.users.create({
        nombre: input.nombre.trim(),
        email,
        passwordHash: await hash(input.password, 12),
      });
      return {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol,
      };
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('El correo ya está registrado.');
      }
      throw error;
    }
  }

  async login(input: { email: string; password: string }): Promise<{
    access_token: string;
    refresh_token: string;
    refresh_expires_at: string;
    usuario: { id: string; nombre: string; email: string; rol: UserRole };
  }> {
    const user = await this.users.findByEmail(input.email, true);
    const valid = user?.passwordHash
      ? await compare(input.password, user.passwordHash)
      : false;
    if (!user || !valid) {
      throw new UnauthorizedException('Correo o contraseña incorrectos.');
    }

    return this.issue(user, await this.sessions.create(user.id));
  }

  async refresh(token: string) {
    const session = await this.sessions.rotate(token);
    const user = await this.users.findById(session.userId);
    if (!user) {
      await this.sessions.revoke(this.sessions.token(session));
      throw new UnauthorizedException('La cuenta ya no está disponible.');
    }
    return this.issue(user, session);
  }

  logout(token: string): Promise<void> {
    return this.sessions.revoke(token);
  }

  private async issue(user: UserRecord, session: SessionRecord) {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      rol: user.rol,
      sid: session.id,
    });
    return {
      access_token: accessToken,
      refresh_token: this.sessions.token(session),
      refresh_expires_at: session.expiresAt.toISOString(),
      usuario: {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol,
      },
    };
  }
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}
