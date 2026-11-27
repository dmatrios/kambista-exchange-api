import { Controller, Get, Sse, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import {
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { interval, map, merge, of, takeUntil, timer } from 'rxjs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../shared/authenticated-user';
import { UsersService } from '../users/users.service';
import { TransactionsService } from './transactions.service';
import { TransactionEvents } from './transaction-events.service';

class UserSearchQuery {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @ApiProperty({
    minLength: 2,
    maxLength: 80,
    example: 'Juan',
    description: 'Parte del nombre o correo de la persona',
  })
  search!: string;
}
class ActivityQuery {
  @IsOptional()
  @IsMongoId()
  @ApiPropertyOptional({
    example: '65a000000000000000000001',
    description: 'Limitar la actividad a una cuenta',
  })
  userId?: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('admin')
export class AdminActivityController {
  constructor(
    private readonly transactions: TransactionsService,
    private readonly users: UsersService,
    private readonly events: TransactionEvents,
  ) {}

  @Get('users')
  @ApiOperation({ summary: 'Buscar usuarios por nombre o correo' })
  usersSearch(@Query() query: UserSearchQuery) {
    return this.users.search(query.search.trim());
  }

  @Get('transactions')
  @ApiOperation({
    summary: 'Consultar las últimas 50 operaciones con su usuario',
  })
  activity(@Query() query: ActivityQuery) {
    return this.transactions.activity(query.userId);
  }

  @Sse('transactions/events')
  @ApiOperation({ summary: 'Recibir avisos de operaciones confirmadas' })
  stream(@CurrentUser() user: AuthenticatedUser) {
    const remaining = Math.max(0, (user.expiresAt ?? 0) * 1000 - Date.now());
    return merge(
      of({ type: 'ready', data: 'connected' }),
      this.events.created.pipe(
        map((event) => ({ type: 'transaction', data: event })),
      ),
      interval(15_000).pipe(map(() => ({ type: 'heartbeat', data: 'alive' }))),
    ).pipe(takeUntil(timer(remaining)));
  }
}
