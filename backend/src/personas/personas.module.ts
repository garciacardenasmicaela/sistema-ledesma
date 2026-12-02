import { Module } from '@nestjs/common';
import { CarnetsController, ComprobantesArchivoController, MiController, PagosController, PersonasController } from './personas.controller';
import { PagosService } from './pagos.service';
import { PersonasService } from './personas.service';

@Module({
  providers: [PersonasService, PagosService],
  controllers: [PersonasController, PagosController, ComprobantesArchivoController, MiController, CarnetsController],
  exports: [PersonasService, PagosService],
})
export class PersonasModule {}
