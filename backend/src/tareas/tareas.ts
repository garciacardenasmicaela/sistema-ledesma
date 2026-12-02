import { anotarTarea } from '../common/registro-tareas';
import { Injectable, Logger, Module, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { hoyISO } from '../common/fechas';
import { Config } from '../entidades';
import { PagosService } from '../personas/pagos.service';
import { PersonasModule } from '../personas/personas.module';

export const CLAVE_TALONARIO = 'talonario_mes';

/**
 * Tareas automáticas del sistema.
 *  - El 1 de cada mes el talonario de actividades vuelve a "No pagó".
 *
 * No depende de un horario exacto: cada hora revisa si ya se hizo el reinicio del mes en curso.
 * Si el servidor estaba apagado el día 1, lo hace apenas arranca. El mes queda anotado en la
 * tabla `config`, así nunca se reinicia dos veces el mismo mes (ni con varios servidores).
 */
@Injectable()
export class TareasService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Tareas automáticas');
  private timer?: NodeJS.Timeout;

  constructor(private readonly ds: DataSource, private readonly pagos: PagosService) {}

  onApplicationBootstrap() {
    setTimeout(() => this.revisarTalonario(), 3000).unref();
    this.timer = setInterval(() => this.revisarTalonario(), 60 * 60 * 1000);
    this.timer.unref();
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  async revisarTalonario() {
    try {
      const mes = hoyISO().slice(0, 7); // 'YYYY-MM'
      const repo = this.ds.getRepository(Config);
      const anotado = await repo.findOneBy({ clave: CLAVE_TALONARIO });
      if (!anotado) {
        // primera vez (o sistema recién instalado): se toma el mes actual como ya iniciado, sin borrar nada
        await repo.insert({ clave: CLAVE_TALONARIO, valor: mes }).catch(() => { /* lo anotó otro servidor */ });
        return;
      }
      if (anotado.valor === mes) return;
      // se "reserva" el mes con una actualización condicional: si dos procesos llegan juntos, uno solo sigue
      const r = await repo.update({ clave: CLAVE_TALONARIO, valor: anotado.valor }, { valor: mes });
      if (!r.affected) return;
      const { actualizadas } = await this.pagos.nuevoMes(false);
      this.log.log(`Talonario reiniciado para ${mes}: ${actualizadas} inscripciones volvieron a "No pagó"`);
      await anotarTarea(this.ds, 'nuevo_mes', true, `${mes}: ${actualizadas} inscripciones a "No pagó"`);
    } catch (e) {
      this.log.error(`No se pudo revisar el talonario: ${(e as Error).message}`);
      await anotarTarea(this.ds, 'nuevo_mes', false, (e as Error).message);
    }
  }
}

@Module({ imports: [PersonasModule], providers: [TareasService] })
export class TareasModule {}
