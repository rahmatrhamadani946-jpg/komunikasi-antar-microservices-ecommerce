import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Konfigurasi Validation Pipe Global
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
    }),
  );

  // Log setiap request masuk; SIMULATE_DELAY_MS dipakai untuk menguji timeout
  const logger = new Logger('HTTP');
  const delayMs = Number(process.env.SIMULATE_DELAY_MS ?? 0);
  app.use((req: any, res: any, next: () => void) => {
    res.on('finish', () => logger.log(`${req.method} ${req.originalUrl} -> ${res.statusCode}`));
    setTimeout(next, delayMs);
  });

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(`User Service running on http://localhost:${port}`);
}
bootstrap();
