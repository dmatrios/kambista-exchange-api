import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from '../../shared/user-role';
import type { AuthenticatedUser } from '../../shared/authenticated-user';
import { SessionsService } from './sessions.service';
import { UsersService } from '../users/users.service';
import { isMongoId } from 'class-validator';

interface JwtPayload {
  sub: string;
  rol: UserRole;
  iat: number;
  exp: number;
  sid: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly sessions: SessionsService,
    private readonly users: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      issuer: 'kambista-exchange-api',
      audience: 'kambista-exchange-web',
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (
      typeof payload.sub !== 'string' ||
      !isMongoId(payload.sub) ||
      typeof payload.sid !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(payload.sid) ||
      !Object.values(UserRole).includes(payload.rol) ||
      !Number.isFinite(payload.exp)
    ) {
      throw new UnauthorizedException('Token inválido.');
    }
    await this.sessions.assertActive(payload.sid, payload.sub);
    const user = await this.users.findById(payload.sub);
    if (!user)
      throw new UnauthorizedException('La cuenta ya no está disponible.');
    return { userId: payload.sub, role: user.rol, expiresAt: payload.exp };
  }
}
