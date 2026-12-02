import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ENTIDADES } from './index';
import { IndicesService } from './indices';

/** Todas las entidades disponibles en cualquier módulo. */
@Global()
@Module({ imports: [TypeOrmModule.forFeature(ENTIDADES)], providers: [IndicesService], exports: [TypeOrmModule] })
export class DbModule {}
