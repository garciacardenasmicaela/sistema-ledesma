import { SetMetadata } from '@nestjs/common';
import { Rol } from './tipos';

export const ROLES_KEY = 'roles';
/** Limita un endpoint a ciertos roles. Ej: @Roles('admin') */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);
