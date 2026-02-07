import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../shared';

export const ROLES_KEY = 'roles';

/**
 * Restrict endpoint access to specific roles.
 * Usage: @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
