import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { LimpiarSubidasInterceptor } from './common/archivos';
import { ErroresFilter } from './common/errores.filter';
import { cabecerasSeguras, comprimirJson, limitePedidos } from './common/seguridad';
import { exigirCabeceraApp } from './common/cookies';
import { json, urlencoded } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.setGlobalPrefix('api');
  // detrás de un proxy (Nginx en Docker) la IP real viene en X-Forwarded-For: sin esto, todos tendrían la misma IP
  if (process.env.CONFIAR_PROXY === '1') app.getHttpAdapter().getInstance().set('trust proxy', 1);
  // límites de tamaño para que nadie mande cuerpos gigantes (los archivos van por multer, con su propio límite)
  app.use(json({ limit: '1mb' }), urlencoded({ extended: true, limit: '1mb' }));
  app.use(cabecerasSeguras);
  app.use(comprimirJson);
  // límites por IP: general, verificación de QR y el formulario público de colegios (sube archivos)
  app.use(limitePedidos(600, 60_000));
  app.use(limitePedidos(120, 60_000, (r) => r.path.startsWith('/api/carnets/verificar')));
  app.use(limitePedidos(15, 60 * 60_000, (r) => r.method === 'POST' && r.path.startsWith('/api/publico')));
  app.useGlobalFilters(new ErroresFilter());
  app.useGlobalInterceptors(new LimpiarSubidasInterceptor());
  app.enableShutdownHooks(); // cierra las conexiones a MySQL al apagar
  // solo la app propia puede llamar a la API con la cookie de sesión
  app.enableCors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:4200', credentials: true, allowedHeaders: ['Content-Type', 'X-Requested-With'] });
  app.use(exigirCabeceraApp);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      // un solo mensaje claro, en castellano
      exceptionFactory: (errores) => {
        const primero = errores.flatMap((e) => [e, ...(e.children ?? [])]).find((e) => e.constraints);
        return new BadRequestException(primero ? Object.values(primero.constraints!)[0] : 'Revisá los datos');
      },
    }),
  );
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API del Complejo Ledesma en http://localhost:${port}/api`);
}
bootstrap();
