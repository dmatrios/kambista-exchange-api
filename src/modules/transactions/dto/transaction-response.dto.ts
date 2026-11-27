import { ApiProperty } from '@nestjs/swagger';

export class TransactionResponseDto {
  @ApiProperty({ example: '65a000000000000000000099' })
  id!: string;

  @ApiProperty({ enum: ['USD', 'PEN'], example: 'USD' })
  monedaOrigen!: 'USD' | 'PEN';

  @ApiProperty({ enum: ['USD', 'PEN'], example: 'PEN' })
  monedaDestino!: 'USD' | 'PEN';

  @ApiProperty({ example: 100 })
  monto!: number;

  @ApiProperty({ example: 373.9 })
  montoCambiado!: number;

  @ApiProperty({ example: 3.739 })
  tipoCambio!: number;

  @ApiProperty({ format: 'date-time', example: '2026-11-27T15:00:00.000Z' })
  fecha!: string;
}

export class TransactionDetailResponseDto extends TransactionResponseDto {
  @ApiProperty({ example: 3.733 })
  compra!: number;

  @ApiProperty({ example: 3.739 })
  venta!: number;

  @ApiProperty({ example: 'SUNAT' })
  origenTipoCambio!: string;

  @ApiProperty({ format: 'date', example: '2026-11-27' })
  fechaTipoCambio!: string;
}
