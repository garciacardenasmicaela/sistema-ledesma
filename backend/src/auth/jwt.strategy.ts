import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { COOKIE_SESION, leerCookie } from '../common/cookies';
import { UsuarioToken } from '../common/tipos';
import { AuthService } from './auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService, private readonly auth: AuthService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([(req: Request) => leerCookie(req, COOKIE_SESION), ExtractJwt.fromAuthHeaderAsBearerToken()]),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  /** Además de la firma, controla que la cuenta no se haya dado de baja después de emitir el token. */
  async validate(payload: UsuarioToken): Promise<UsuarioToken> {
    if (!payload?.sub || !(await this.auth.cuentaActiva(payload.sub))) throw new UnauthorizedException('Tu sesión ya no es válida. Volvé a ingresar.');
    return payload;
  }
}
