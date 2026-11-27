import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiOkResponse,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { UserResponseDto, LoginResponseDto } from './dto/auth-response.dto';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

import { JwtAuthGuard } from './jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../shared/authenticated-user';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { Throttle } from '@nestjs/throttler';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('session')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Consultar el rol de la sesión actual' })
  session(@CurrentUser() user: AuthenticatedUser) {
    return { role: user.role };
  }

  @UseGuards(ThrottlerGuard)
  @Post('register')
  @ApiOperation({ summary: 'Registrar una cuenta de usuario' })
  @ApiCreatedResponse({ type: UserResponseDto })
  register(@Body() body: RegisterDto) {
    return this.auth.register(body);
  }

  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesión' })
  @ApiOkResponse({ type: LoginResponseDto })
  login(@Body() body: LoginDto) {
    return this.auth.login(body);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Renovar el acceso y rotar el refresh token' })
  @ApiOkResponse({ type: LoginResponseDto })
  refresh(@Body() body: RefreshTokenDto) {
    return this.auth.refresh(body.refresh_token);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revocar la sesión y sus tokens de acceso' })
  logout(@Body() body: RefreshTokenDto) {
    return this.auth.logout(body.refresh_token);
  }
}
