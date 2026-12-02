import { Module } from '@nestjs/common';
import { ActividadesController, FotosController, ProfesoresController, SolicitudesController } from './actividades.controller';
import { ActividadesService } from './actividades.service';
import { ProfesoresService } from './profesores.service';

@Module({
  providers: [ActividadesService, ProfesoresService],
  controllers: [ActividadesController, ProfesoresController, SolicitudesController, FotosController],
  exports: [ActividadesService],
})
export class ActividadesModule {}
