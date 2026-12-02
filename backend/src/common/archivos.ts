import { BadRequestException, CallHandler, ExecutionContext, Injectable, NestInterceptor, NotFoundException } from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomBytes } from 'crypto';
import type { Response } from 'express';
import { existsSync, mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { unlink } from 'fs/promises';
import { join, resolve } from 'path';

/** Tipos aceptados → extensión con la que se guardan. */
const EXTENSIONES: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic', 'image/heif': '.heif', 'application/pdf': '.pdf',
};

export const RAIZ_ARCHIVOS = resolve(process.cwd(), 'uploads');

/** Guarda fotos o PDF (máx. 8 MB) en uploads/<carpeta>, con nombre al azar. Fuera del sitio público. */
export function subida(carpeta: string, soloImagenes = false): MulterOptions {
  const destino = join(RAIZ_ARCHIVOS, carpeta);
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        if (!existsSync(destino)) mkdirSync(destino, { recursive: true });
        cb(null, destino);
      },
      // una subcarpeta por mes (2026-11/…): con cientos de miles de archivos, una sola carpeta se vuelve lenta.
      // La extensión sale del tipo de archivo y no del nombre que manda el usuario (evita subir .html o .js).
      filename: (_req, file, cb) => {
        const mes = new Date().toISOString().slice(0, 7);
        try { mkdirSync(join(destino, mes), { recursive: true }); } catch { /* ya existe */ }
        cb(null, `${mes}/${Date.now()}-${randomBytes(8).toString('hex')}${EXTENSIONES[file.mimetype] ?? '.bin'}`);
      },
    }),
    limits: { fileSize: 8 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ext = EXTENSIONES[file.mimetype];
      const ok = !!ext && (!soloImagenes || ext !== '.pdf');
      cb(ok ? null : new BadRequestException(soloImagenes ? 'Subí una imagen' : 'Subí una foto o un PDF'), ok);
    },
  };
}

/** Manda un archivo guardado, sin dejar salir de la carpeta. */
export function enviarArchivo(res: Response, carpeta: string, nombre: string | null | undefined) {
  // nombres válidos: 'archivo.pdf' (antiguos) o '2026-11/archivo.pdf' (por mes); nada que salga de la carpeta
  if (!nombre || !/^(\d{4}-\d{2}\/)?[\w.-]+$/.test(nombre) || nombre.includes('..')) throw new NotFoundException('No hay archivo');
  const ruta = join(RAIZ_ARCHIVOS, carpeta, nombre);
  if (!existsSync(ruta)) throw new NotFoundException('El archivo no se encuentra en el servidor');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!res.getHeader('Content-Disposition')) res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.sendFile(ruta);
}

/** Borra un archivo subido que no llegó a usarse (por ejemplo, si falló la validación). */
export function borrarSubido(archivo?: { path?: string } | null) {
  if (!archivo?.path) return;
  unlink(archivo.path).catch(() => { /* si no existe, no pasa nada */ });
}

/**
 * Si un pedido con archivos termina en error (validación, permiso, choque de horario…),
 * borra lo que se subió para no dejar archivos huérfanos en el disco.
 */
@Injectable()
export class LimpiarSubidasInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest<{ file?: { path?: string }; files?: Record<string, { path?: string }[]> | { path?: string }[] }>();
    return next.handle().pipe(
      catchError((e) => {
        borrarSubido(req.file);
        const fs = req.files ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat()) : [];
        fs.forEach((f) => borrarSubido(f));
        return throwError(() => e);
      }),
    );
  }
}
