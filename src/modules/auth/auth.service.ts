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

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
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
    usuario: { id: string; nombre: string; email: string; rol: UserRole };
  }> {
    const user = await this.users.findByEmail(input.email, true);
    const valid = user?.passwordHash
      ? await compare(input.password, user.passwordHash)
      : false;
    if (!user || !valid) {
      throw new UnauthorizedException('Correo o contraseña incorrectos.');
    }

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      rol: user.rol,
    });
    return {
      access_token: accessToken,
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
