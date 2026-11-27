import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Token de renovación recibido al iniciar sesión o renovar.',
  })
  @IsString()
  @MinLength(80)
  @MaxLength(128)
  refresh_token!: string;
}
