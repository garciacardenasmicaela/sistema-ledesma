import { Body, Controller, Get, HttpCode, Ip, Param, ParseIntPipe, Patch, Post, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { COOKIE_SESION, opcionesCookie } from '../common/cookies';
import { JwtAuthGuard } from '../common/jwt.guards';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { UsuarioToken } from '../common/tipos';
import { Usuario } from '../common/usuario.decorator';
import { AuthService } from './auth.service';
import { CambiarClaveDto, CrearCuentaDto, EstadoCuentaDto, LoginDto } from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  private readonly duracion: number;
  private readonly segura: boolean;

  constructor(private readonly auth: AuthService, config: ConfigService) {
    this.duracion = Number(config.get('JWT_EXPIRA_SEGUNDOS', 28800));
    this.segura = config.get('COOKIE_SEGURA') === '1' || config.get('NODE_ENV') === 'production';
  }

  /** El token queda en una cookie httpOnly: la respuesta solo trae los datos para mostrar. */
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Ip() ip: string, @Res({ passthrough: true }) res: Response) {
    const r = await this.auth.login(dto.usuario, dto.clave, ip);
    res.cookie(COOKIE_SESION, r.token, opcionesCookie(this.duracion, this.segura));
    return { usuario: r.usuario, debeCambiarClave: r.debeCambiarClave, expira: new Date(Date.now() + this.duracion * 1000).toISOString() };
  }

  /** Cierra la sesión: borra la cookie (funciona aunque la sesión ya haya vencido). */
  @Post('salir')
  @HttpCode(200)
  salir(@Res({ passthrough: true }) res: Response) {
    const { maxAge: _maxAge, ...opciones } = opcionesCookie(0, this.segura);
    res.clearCookie(COOKIE_SESION, opciones);
    return { ok: true };
  }

  @UseGuards(JwtAuthGuard)
  @Get('yo')
  yo(@Usuario() u: UsuarioToken) {
    return this.auth.sesion(u);
  }

  @UseGuards(JwtAuthGuard)
  @Post('cambiar-clave')
  cambiarClave(@Usuario() u: UsuarioToken, @Body() dto: CambiarClaveDto) {
    return this.auth.cambiarClave(u.sub, dto.actual, dto.nueva);
  }

  // ---------------------------------------------------------------- equipo: administradores y portería
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Get('equipo')
  equipo() {
    return this.auth.equipo();
  }

  /** El admin crea cuentas de portería (control de acceso) u otros administradores. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post('cuentas')
  crearCuenta(@Body() dto: CrearCuentaDto) {
    return this.auth.crearMiembro(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Patch('cuentas/:id')
  estadoCuenta(@Param('id', ParseIntPipe) id: number, @Body() dto: EstadoCuentaDto, @Usuario() u: UsuarioToken) {
    return this.auth.cambiarEstadoMiembro(id, dto.activa, u.sub);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post('cuentas/:id/nueva-clave')
  blanquear(@Param('id', ParseIntPipe) id: number) {
    return this.auth.blanquearMiembro(id);
  }
}
