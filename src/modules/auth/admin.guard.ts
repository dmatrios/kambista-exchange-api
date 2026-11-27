import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../shared/authenticated-user';
import { UserRole } from '../../shared/user-role';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    if (user?.role !== UserRole.Admin)
      throw new ForbiddenException(
        'Esta consulta requiere una cuenta administradora.',
      );
    return true;
  }
}
