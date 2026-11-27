import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Param,
  UseGuards,
} from '@nestjs/common';
import { IsMongoId } from 'class-validator';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiProperty,
} from '@nestjs/swagger';
import {
  TransactionResponseDto,
  TransactionDetailResponseDto,
} from './dto/transaction-response.dto';
import type { AuthenticatedUser } from '../../shared/authenticated-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { HistoryQueryDto } from './dto/history-query.dto';
import { TransactionsService } from './transactions.service';

class TransactionIdParams {
  @IsMongoId()
  @ApiProperty({
    example: '65a000000000000000000099',
    description: 'Número de operación',
  })
  id!: string;
}

@ApiTags('transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactions: TransactionsService) {}

  @Post()
  @ApiOperation({ summary: 'Solicitar una conversión USD/PEN' })
  @ApiCreatedResponse({ type: TransactionResponseDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateTransactionDto,
  ) {
    return this.transactions.create(user, body);
  }

  @Get('history')
  @ApiOkResponse({ type: [TransactionResponseDto] })
  @ApiOperation({
    summary: 'Consultar el historial propio o, para admin, el de otro usuario',
  })
  history(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: HistoryQueryDto,
  ) {
    return this.transactions.history(user, query);
  }

  @Get(':id')
  @ApiOkResponse({ type: TransactionDetailResponseDto })
  @ApiOperation({
    summary: 'Consultar una operación propia o, para admin, de otra cuenta',
  })
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param() params: TransactionIdParams,
  ) {
    return this.transactions.detail(user, params.id);
  }
}
