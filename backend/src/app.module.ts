import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActividadesModule } from './actividades/actividades.module';
import { AlquileresModule } from './alquileres/alquileres';
import { AuthModule } from './auth/auth.module';
import { CatalogoModule } from './catalogo/catalogo.module';
import { ColegiosModule } from './colegios/colegios';
import { DemoModule } from './demo/demo';
import { DbModule } from './entidades/db.module';
import { ENTIDADES } from './entidades';
import { InicioModule } from './inicio/inicio';
import { PersonasModule } from './personas/personas.module';
import { TareasModule } from './tareas/tareas';
import { RespaldosModule } from './respaldos/respaldos';
import { HistorialesModule } from './historiales/historiales.module';
import { SistemaModule } from './sistema/sistema';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        type: 'mysql' as const,
        host: c.get<string>('DB_HOST', 'localhost'),
        port: Number(c.get('DB_PORT', 3306)),
        username: c.get<string>('DB_USER', 'root'),
        password: c.get<string>('DB_PASS', ''),
        database: c.get<string>('DB_NAME', 'ledesma'),
        charset: 'utf8mb4',
        timezone: '-03:00',
        dateStrings: true, // las fechas llegan como texto 'YYYY-MM-DD'
        entities: ENTIDADES,
        synchronize: false, // la estructura sale de database/01_schema.sql
        poolSize: Number(c.get('DB_POOL', 20)), // conexiones simultáneas a MySQL
        extra: { connectTimeout: 10000, waitForConnections: true, queueLimit: 0 },
        maxQueryExecutionTime: 1000, // avisa en el log las consultas que tardan más de 1 s
        logging: ['error', 'warn'],
      }),
    }),
    DbModule,
    AuthModule,
    CatalogoModule,
    PersonasModule,
    ActividadesModule,
    ColegiosModule,
    AlquileresModule,
    InicioModule,
    DemoModule,
    TareasModule,
    RespaldosModule,
    HistorialesModule,
    SistemaModule,
  ],
})
export class AppModule {}
