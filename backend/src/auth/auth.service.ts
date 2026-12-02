import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import { EntityManager, Repository } from 'typeorm';
import { CacheTTL, LimiteIntentos } from '../common/seguridad';
import { Rol, UsuarioToken } from '../common/tipos';
import { Cuenta } from '../entidades';

export interface NuevaCuenta {
  usuario: string;
  clave?: string;
  claveHash?: string;
  rol: Rol;
  nombreVisible: string;
  personaId?: number | null;
  profesorId?: number | null;
  debeCambiarClave?: boolean;
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly log = new Logger('Auth');
  /** 8 intentos fallidos por IP+usuario cada 15 minutos. */
  private readonly intentos = new LimiteIntentos(8, 15 * 60 * 1000);
  /** Estado de las cuentas (activa / dada de baja) por 60 s, para no consultar la base en cada pedido. */
  private readonly activas = new CacheTTL<boolean>(60 * 1000);

  constructor(
    @InjectRepository(Cuenta) private readonly cuentas: Repository<Cuenta>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** La primera vez que arranca, crea la cuenta de administración del .env */
  async onModuleInit() {
    if (await this.cuentas.count({ where: { rol: 'admin' } })) return;
    const usuario = this.config.get<string>('ADMIN_USUARIO', 'admin');
    const clave = this.config.get<string>('ADMIN_CLAVE');
    if (!clave) {
      this.log.warn('No hay cuenta de administración y falta ADMIN_CLAVE en el .env');
      return;
    }
    await this.crearCuenta({ usuario, clave, rol: 'admin', nombreVisible: 'Administración', debeCambiarClave: false });
    this.log.log(`Se creó la cuenta de administración "${usuario}"`);
  }

  async login(usuario: string, clave: string, ip = '') {
    const limpio = usuario.trim().replace(/\./g, '').toLowerCase();
    const llave = `${ip}|${limpio}`;
    this.intentos.verificar(llave);
    // la columna usa una intercalación sin distinción de mayúsculas: la búsqueda usa el índice único
    const cuenta = await this.cuentas
      .createQueryBuilder('c')
      .addSelect('c.claveHash')
      .where('c.usuario = :u', { u: limpio })
      .getOne();
    if (!cuenta || !cuenta.activa || !(await bcrypt.compare(clave, cuenta.claveHash))) {
      this.intentos.fallo(llave);
      throw new UnauthorizedException('DNI/usuario o clave incorrectos');
    }
    this.intentos.exito(llave);
    const usuarioToken: UsuarioToken = {
      sub: cuenta.id,
      rol: cuenta.rol,
      nombre: cuenta.nombreVisible,
      personaId: cuenta.personaId,
      profesorId: cuenta.profesorId,
    };
    return { token: await this.jwt.signAsync(usuarioToken), usuario: usuarioToken, debeCambiarClave: cuenta.debeCambiarClave };
  }

  /** Datos de la sesión actual (para que la app sepa al abrir si sigue logueada). */
  async sesion(u: UsuarioToken) {
    const c = await this.cuentas.findOne({ where: { id: u.sub }, select: { id: true, debeCambiarClave: true } });
    if (!c) throw new UnauthorizedException('Tu sesión ya no es válida. Volvé a ingresar.');
    return { usuario: u, debeCambiarClave: c.debeCambiarClave };
  }

  /** true si la cuenta sigue habilitada (se usa al validar cada token). */
  cuentaActiva(id: number) {
    return this.activas.obtener(String(id), async () => !!(await this.cuentas.findOne({ where: { id }, select: { id: true, activa: true } }))?.activa);
  }

  hash(clave: string) {
    return bcrypt.hash(clave, 10);
  }

  async crearCuenta(datos: NuevaCuenta, manager?: EntityManager) {
    const repo = manager ? manager.getRepository(Cuenta) : this.cuentas;
    if (await repo.existsBy({ usuario: datos.usuario })) throw new ConflictException(`Ya existe la cuenta "${datos.usuario}"`);
    const { clave, claveHash, ...resto } = datos;
    const hash = claveHash ?? (await this.hash(clave ?? this.claveTemporal()));
    return repo.save(repo.create({ ...resto, claveHash: hash }));
  }

  async cambiarClave(cuentaId: number, actual: string, nueva: string) {
    const cuenta = await this.cuentas.createQueryBuilder('c').addSelect('c.claveHash').where('c.id = :id', { id: cuentaId }).getOne();
    if (!cuenta || !(await bcrypt.compare(actual, cuenta.claveHash))) throw new UnauthorizedException('La clave actual no es correcta');
    if (actual === nueva) throw new ConflictException('La clave nueva tiene que ser distinta a la actual');
    await this.cuentas.update(cuentaId, { claveHash: await this.hash(nueva), debeCambiarClave: false });
    return { ok: true };
  }

  /** Genera una clave temporal nueva (cuando la persona o el profe se la olvida). */
  async resetear(donde: { personaId?: number; profesorId?: number }) {
    const cuenta = await this.cuentas.findOneBy(donde);
    if (!cuenta) throw new UnauthorizedException('No tiene cuenta para ingresar');
    const clave = this.claveTemporal();
    await this.cuentas.update(cuenta.id, { claveHash: await this.hash(clave), debeCambiarClave: true, activa: true });
    this.activas.borrar(String(cuenta.id));
    return { usuario: cuenta.usuario, claveTemporal: clave };
  }

  // ---------------------------------------------------------------- equipo (admins y portería)
  /** Máximo de cuentas de administración activas (pedido del complejo: hasta 4 personas). */
  static readonly MAX_ADMINS = 6;

  equipo() {
    return this.cuentas.find({ where: [{ rol: 'admin' }, { rol: 'control' }], order: { rol: 'ASC', activa: 'DESC', nombreVisible: 'ASC' } });
  }

  async crearMiembro(datos: { usuario: string; nombreVisible: string; rol: 'admin' | 'control' }) {
    const usuario = datos.usuario.trim().toLowerCase().replace(/\s+/g, '');
    if (!/^[a-z0-9._-]{3,50}$/.test(usuario)) throw new BadRequestException('El usuario tiene que tener entre 3 y 50 letras o números, sin espacios');
    if (/^\d{7,8}$/.test(usuario)) throw new BadRequestException('Para el equipo usá un nombre de usuario, no un DNI');
    if (datos.rol === 'admin' && (await this.cuentas.countBy({ rol: 'admin', activa: true })) >= AuthService.MAX_ADMINS) {
      throw new BadRequestException(`Ya hay ${AuthService.MAX_ADMINS} administradores activos. Dá de baja a alguno antes de crear otro.`);
    }
    const clave = this.claveTemporal();
    const c = await this.crearCuenta({ usuario, clave, rol: datos.rol, nombreVisible: datos.nombreVisible.trim(), debeCambiarClave: true });
    return { id: c.id, usuario: c.usuario, claveTemporal: clave };
  }

  /** Activar o dar de baja. Nunca deja al sistema sin administradores, y nadie se da de baja a sí mismo. */
  async cambiarEstadoMiembro(id: number, activa: boolean, quien: number) {
    const c = await this.cuentas.findOneBy({ id });
    if (!c || (c.rol !== 'admin' && c.rol !== 'control')) throw new NotFoundException('No existe esa cuenta del equipo');
    if (!activa && id === quien) throw new BadRequestException('No podés darte de baja a vos mismo/a');
    if (!activa && c.rol === 'admin' && (await this.cuentas.countBy({ rol: 'admin', activa: true })) <= 1) {
      throw new BadRequestException('Tiene que quedar al menos un administrador activo');
    }
    await this.cuentas.update(id, { activa });
    this.activas.borrar(String(id)); // la baja corta la sesión al instante
    return { ok: true };
  }

  /** Blanquear clave de alguien del equipo: recibe una temporal y la cambia al entrar. */
  async blanquearMiembro(id: number) {
    const c = await this.cuentas.findOneBy({ id });
    if (!c || (c.rol !== 'admin' && c.rol !== 'control')) throw new NotFoundException('No existe esa cuenta del equipo');
    const clave = this.claveTemporal();
    await this.cuentas.update(id, { claveHash: await this.hash(clave), debeCambiarClave: true, activa: true });
    this.activas.borrar(String(id));
    return { usuario: c.usuario, claveTemporal: clave };
  }

  claveTemporal() {
    // 6 dígitos: 900.000 combinaciones (y el login limita los intentos)
    return `Ledesma-${randomInt(100000, 1000000)}`;
  }
}
