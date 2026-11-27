import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @IsString()
  @ApiProperty({ example: 'Juan Pérez', minLength: 2, maxLength: 100 })
  @MinLength(2)
  @MaxLength(100)
  @Matches(/\S/u)
  nombre!: string;

  @IsEmail()
  @ApiProperty({ example: 'juan@example.com', format: 'email' })
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(8)
  @ApiProperty({
    example: 'contraseña123',
    minLength: 8,
    maxLength: 72,
    writeOnly: true,
  })
  @MaxLength(72)
  password!: string;
}
