import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { firstValueFrom, take, toArray } from 'rxjs';
import { AdminGuard } from '../auth/admin.guard';
import { UserRole } from '../../shared/user-role';
import { AdminActivityController } from './admin-activity.controller';
import { TransactionEvents } from './transaction-events.service';
import type { TransactionsService } from './transactions.service';
import type { UsersService } from '../users/users.service';

describe('admin activity access and events', () => {
  const events = new TransactionEvents();
  const controller = new AdminActivityController(
    {} as TransactionsService,
    {} as UsersService,
    events,
  );
  const context = (role: UserRole) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    }) as unknown as ExecutionContext;

  it('requires the admin role', () => {
    const guard = new AdminGuard();
    expect(() => guard.canActivate(context(UserRole.User))).toThrow(
      ForbiddenException,
    );
    expect(guard.canActivate(context(UserRole.Admin))).toBe(true);
  });

  it('announces connection and subsequent confirmed operations', async () => {
    const result = firstValueFrom(
      controller
        .stream({
          userId: 'admin',
          role: UserRole.Admin,
          expiresAt: Date.now() / 1000 + 60,
        })
        .pipe(take(2), toArray()),
    );
    events.publish('operation-1');
    expect(await result).toEqual([
      { type: 'ready', data: 'connected' },
      { type: 'transaction', data: { id: 'operation-1' } },
    ]);
  });

  it('closes the stream when the JWT expires', () => {
    jest.useFakeTimers();
    try {
      const complete = jest.fn();
      controller
        .stream({
          userId: 'admin',
          role: UserRole.Admin,
          expiresAt: Date.now() / 1000 + 1,
        })
        .subscribe({ complete });
      jest.advanceTimersByTime(1001);
      expect(complete).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
