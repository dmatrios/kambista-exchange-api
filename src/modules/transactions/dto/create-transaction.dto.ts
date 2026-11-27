import { IsIn, IsNumber, Max, Min } from 'class-validator';

export class CreateTransactionDto {
  @IsIn(['USD', 'PEN'])
  monedaOrigen!: 'USD' | 'PEN';

  @IsIn(['USD', 'PEN'])
  monedaDestino!: 'USD' | 'PEN';

  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(0.01)
  @Max(9_999_999.99)
  monto!: number;
}
