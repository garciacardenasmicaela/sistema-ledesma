import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Exige estar logueado. */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}

/** Deja pasar a todos, pero si hay sesión carga el usuario (sirve para el QR). */
@Injectable()
export class JwtOpcionalGuard extends AuthGuard('jwt') {
  handleRequest<TUser = any>(_err: any, user: any): TUser {
    return (user || null) as TUser;
  }
}
