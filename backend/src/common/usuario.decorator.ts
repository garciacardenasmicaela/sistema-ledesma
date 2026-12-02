import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UsuarioToken } from './tipos';

/** Devuelve el usuario logueado (o null). */
export const Usuario = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): UsuarioToken | null => ctx.switchToHttp().getRequest().user ?? null,
);
