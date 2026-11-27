import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from '../../shared/user-role';
import type { AuthenticatedUser } from '../../shared/authenticated-user';

interface JwtPayload {
  sub: string;
  rol: UserRole;
  iat: number;
  exp: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      issuer: 'kambista-exchange-api',
      audience: 'kambista-exchange-web',
      algorithms: ['HS256'],
    });
  }

  validate(payload: JwtPayload): AuthenticatedUser {
    if (
      typeof payload.sub !== 'string' ||
      !Object.values(UserRole).includes(payload.rol) ||
      !Number.isFinite(payload.exp)
    ) {
      throw new UnauthorizedException('Token inválido.');
    }
    return { userId: payload.sub, role: payload.rol, expiresAt: payload.exp };
  }
}
