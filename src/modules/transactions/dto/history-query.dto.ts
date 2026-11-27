import {
  IsString,
  IsOptional,
  Matches,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class HistoryQueryDto {
  @ApiProperty({
    example: '2026-11-01',
    format: 'date',
    description: 'Primer día del rango en hora de Lima, incluido.',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate!: string;

  @ApiProperty({
    example: '2026-11-27',
    format: 'date',
    description: 'Último día del rango en hora de Lima, incluido.',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate!: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    description:
      'ID de MongoDB de otra cuenta, solo para admin. Un user ignora este filtro.',
  })
  userId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100000,
    description: 'Activa la respuesta paginada. Por defecto, página 1.',
  })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100,
    default: 20,
    description: 'Tamaño de página. También activa la paginación.',
  })
  limit?: number;
}
