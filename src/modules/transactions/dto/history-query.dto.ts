import { IsMongoId, IsOptional, Matches } from 'class-validator';

export class HistoryQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate!: string;

  @IsOptional()
  @IsMongoId()
  userId?: string;
}
