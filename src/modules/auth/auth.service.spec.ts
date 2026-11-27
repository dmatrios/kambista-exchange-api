import { compare } from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { UserRole } from '../../shared/user-role';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { SessionsService } from './sessions.service';

describe('AuthService', () => {
  const users = {
    findByEmail: jest.fn(),
    create: jest.fn(),
  };
  const jwt = { signAsync: jest.fn() };
  const sessions = {
    create: jest.fn().mockResolvedValue({
      id: 'session-1',
      expiresAt: new Date('2030-01-01'),
    }),
    token: jest.fn().mockReturnValue('refresh-token'),
  };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(
      users as unknown as UsersService,
      jwt as unknown as JwtService,
      sessions as unknown as SessionsService,
    );
  });

  it('normalizes the email, hashes the password, and returns no hash', async () => {
    users.findByEmail.mockResolvedValue(null);
    users.create.mockImplementation(async (input) => ({
      id: 'user-1',
      ...input,
      rol: UserRole.User,
    }));

    const result = await service.register({
      nombre: 'Juan Pérez',
      email: 'juan@example.com',
      password: 'contraseña123',
    });
    const saved = users.create.mock.calls[0][0];

    expect(saved.email).toBe('juan@example.com');
    expect(saved.nombre).toBe('Juan Pérez');
    expect(await compare('contraseña123', saved.passwordHash)).toBe(true);
    expect(result).toEqual({
      id: 'user-1',
      nombre: 'Juan Pérez',
      email: 'juan@example.com',
      rol: UserRole.User,
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('rejects a duplicate email', async () => {
    users.findByEmail.mockResolvedValue({ id: 'existing' });
    await expect(
      service.register({
        nombre: 'Ana',
        email: 'ana@example.com',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(users.create).not.toHaveBeenCalled();
  });

  it('returns a token for valid credentials', async () => {
    // Hash a known password in the test so the comparison uses a valid bcrypt hash.
    const { hash } = await import('bcryptjs');
    const validHash = await hash('password123', 4);
    users.findByEmail.mockResolvedValue({
      id: 'user-1',
      nombre: 'Ana',
      email: 'ana@example.com',
      rol: UserRole.User,
      passwordHash: validHash,
    });
    jwt.signAsync.mockResolvedValue('signed-token');

    const result = await service.login({
      email: 'ana@example.com',
      password: 'password123',
    });
    expect(result.access_token).toBe('signed-token');
    expect(result.usuario).toEqual({
      id: 'user-1',
      nombre: 'Ana',
      email: 'ana@example.com',
      rol: 'user',
    });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 'user-1',
      rol: 'user',
      sid: 'session-1',
    });
    expect(result.refresh_token).toBe('refresh-token');
    expect(result.usuario).not.toHaveProperty('passwordHash');
  });

  it('does not reveal whether the email exists on login failure', async () => {
    users.findByEmail.mockResolvedValue(null);
    await expect(
      service.login({ email: 'missing@example.com', password: 'password123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
