import { anotarError } from './errores-recientes';
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { MulterError } from 'multer';
import { QueryFailedError } from 'typeorm';

/**
 * Respuesta de error uniforme para toda la API.
 * - Los errores de Nest pasan tal cual.
 * - Los de MySQL se traducen (duplicado → 409, referencia inexistente → 400…).
 * - Cualquier otro se registra en el log y el cliente recibe un mensaje genérico (sin detalles internos).
 */
@Catch()
export class ErroresFilter implements ExceptionFilter {
  private readonly log = new Logger('API');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const req = host.switchToHttp().getRequest<{ method: string; url: string }>();
    if (res.headersSent) return;

    if (error instanceof HttpException) {
      const cuerpo = error.getResponse();
      return res.status(error.getStatus()).json(typeof cuerpo === 'string' ? { statusCode: error.getStatus(), message: cuerpo } : cuerpo);
    }

    if (error instanceof MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE' ? 'El archivo supera los 8 MB' : 'No se pudo recibir el archivo';
      return res.status(HttpStatus.BAD_REQUEST).json({ statusCode: 400, message });
    }

    if (error instanceof QueryFailedError) {
      const codigo = (error as QueryFailedError & { code?: string }).code;
      const mapa: Record<string, [number, string]> = {
        ER_DUP_ENTRY: [409, 'Ese dato ya está registrado'],
        ER_NO_REFERENCED_ROW_2: [400, 'Uno de los datos elegidos ya no existe'],
        ER_ROW_IS_REFERENCED_2: [409, 'No se puede borrar porque tiene datos asociados'],
        ER_DATA_TOO_LONG: [400, 'Uno de los textos es demasiado largo'],
        ER_TRUNCATED_WRONG_VALUE: [400, 'Uno de los datos tiene un formato inválido'],
        ER_LOCK_WAIT_TIMEOUT: [503, 'El sistema está ocupado. Probá de nuevo en unos segundos'],
        ER_LOCK_DEADLOCK: [503, 'El sistema está ocupado. Probá de nuevo en unos segundos'],
      };
      const m = codigo ? mapa[codigo] : undefined;
      if (m) return res.status(m[0]).json({ statusCode: m[0], message: m[1] });
    }

    this.log.error(`${req.method} ${req.url}`, error instanceof Error ? error.stack : String(error));
    anotarError(`${req.method} ${req.url}`, error instanceof Error ? error.message : String(error));
    return res.status(500).json({ statusCode: 500, message: 'Ocurrió un error en el servidor. Probá de nuevo.' });
  }
}
