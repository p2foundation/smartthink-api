import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { Logger } from 'nestjs-pino';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const logger = app.get(Logger);

  // Global prefix
  app.setGlobalPrefix('api/v1');

  // Use pino logger
  app.useLogger(logger);

  // CORS — allow web and future Flutter app
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') ?? ['http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-region', 'x-request-id'],
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger / OpenAPI — Flutter can codegen from this
  const config = new DocumentBuilder()
    .setTitle('SmartThink API')
    .setDescription(
      'SmartThink LMS & Cybersecurity Training Platform API. ' +
        'Used by the web app (Next.js) and mobile app (Flutter).',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        in: 'header',
      },
      'access-token',
    )
    .addApiKey(
      {
        type: 'apiKey',
        name: 'x-region',
        in: 'header',
        description: 'Region code (GH, NG, US, EU)',
      },
      'region',
    )
    .addTag('auth', 'Authentication & authorization')
    .addTag('users', 'User management')
    .addTag('regions', 'Region configuration')
    .addTag('courses', 'Course management')
    .addTag('events', 'Events and live sessions')
    .addTag('enrollments', 'Course enrollments')
    .addTag('payments', 'Payment processing')
    .addTag('certificates', 'Certificate generation & verification')
    .addTag('cms', 'Content management')
    .addTag('health', 'Health checks')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  // Root landing — outside /api/v1 prefix
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/', (_req: any, res: any) => {
    res.json({
      name: 'SmartThink API',
      version: '1.0.0',
      status: 'running',
      docs: '/docs',
      health: '/api/v1/health',
      timestamp: new Date().toISOString(),
    });
  });

  const port = process.env.API_PORT ?? 4000;
  await app.listen(port);

  logger.log(`🚀 SmartThink API running on http://localhost:${port}`);
  logger.log(`📚 Swagger docs at http://localhost:${port}/docs`);
}

bootstrap();
