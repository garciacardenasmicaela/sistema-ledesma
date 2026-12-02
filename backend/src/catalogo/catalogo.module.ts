import { Global, Module } from '@nestjs/common';
import { HistorialesModule } from '../historiales/historiales.module';
import { CatalogoController, PublicoAjustesController } from './catalogo.controller';
import { CatalogoService } from './catalogo.service';

@Global()
@Module({ imports: [HistorialesModule], providers: [CatalogoService], controllers: [CatalogoController, PublicoAjustesController], exports: [CatalogoService] })
export class CatalogoModule {}
