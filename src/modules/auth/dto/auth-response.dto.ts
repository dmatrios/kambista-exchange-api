import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../../shared/user-role';

export class UserResponseDto {
  @ApiProperty({ example: '65a000000000000000000001' })
  id!: string;

  @ApiProperty({ example: 'Juan Pérez' })
  nombre!: string;

  @ApiProperty({ example: 'juan@example.com', format: 'email' })
  email!: string;

  @ApiProperty({ enum: UserRole, example: UserRole.User })
  rol!: UserRole;
}

export class LoginResponseDto {
  @ApiProperty({
    description: 'JWT de acceso. Enviar como Bearer en las rutas de negocio.',
  })
  access_token!: string;

  @ApiProperty({
    description: 'Token de renovación rotativo. No guardar en localStorage.',
  })
  refresh_token!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'Vencimiento absoluto de la sesión.',
  })
  refresh_expires_at!: string;

  @ApiProperty({ type: UserResponseDto })
  usuario!: UserResponseDto;
}
