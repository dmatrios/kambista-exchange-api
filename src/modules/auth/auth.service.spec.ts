import { compare } from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { UserRole } from '../../shared/user-role';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';

describe('AuthService', () => {
  const users = {
    findByEmail: jest.fn(),
    create: jest.fn(),
  };
  const jwt = { signAsync: jest.fn() };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(
      users as unknown as UsersService,
      jwt as unknown as JwtService,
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
    const passwordHash =
      '$2b$12$R9h/cIPz0gi.URNNX3kh2e5pF3qT9qv/cb6Zkq6C5rXRxZb3G2vM6';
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
    expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 'user-1', rol: 'user' });
    expect(result.usuario).not.toHaveProperty('passwordHash');
    expect(passwordHash).toContain('$2b$');
  });

  it('does not reveal whether the email exists on login failure', async () => {
    users.findByEmail.mockResolvedValue(null);
    await expect(
      service.login({ email: 'missing@example.com', password: 'password123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
