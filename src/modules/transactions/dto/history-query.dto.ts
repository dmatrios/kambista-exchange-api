import { IsString, IsOptional, Matches } from 'class-validator';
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
}
