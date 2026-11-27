import { IsEmail, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @IsEmail()
  @ApiProperty({ example: 'juan@example.com', format: 'email' })
  @MaxLength(254)
  email!: string;

  @IsString()
  @ApiProperty({ example: 'contraseña123', maxLength: 72, writeOnly: true })
  @MaxLength(72)
  password!: string;
}
