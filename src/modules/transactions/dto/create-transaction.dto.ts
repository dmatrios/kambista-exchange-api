import { IsIn, IsNumber, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTransactionDto {
  @IsIn(['USD', 'PEN'])
  @ApiProperty({ enum: ['USD', 'PEN'], example: 'USD' })
  monedaOrigen!: 'USD' | 'PEN';

  @IsIn(['USD', 'PEN'])
  @ApiProperty({ enum: ['USD', 'PEN'], example: 'PEN' })
  monedaDestino!: 'USD' | 'PEN';

  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @ApiProperty({
    example: 100,
    minimum: 0.01,
    maximum: 9999999.99,
    multipleOf: 0.01,
  })
  @Min(0.01)
  @Max(9_999_999.99)
  monto!: number;
}
