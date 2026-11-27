import { UserRole } from './user-role';

export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
  expiresAt?: number;
}
