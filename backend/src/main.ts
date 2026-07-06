import 'dotenv/config';
import 'reflect-metadata';
import { Logger, RequestMethod, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Request, Response } from 'express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { getEnvironment } from './config/environment';

function normalizeOrigins(frontendUrl: string) {
  return frontendUrl
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function describePublicBaseUrl() {
  const configured = process.env.PUBLIC_BASE_URL?.trim() || process.env.API_PUBLIC_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  const vercelProductionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProductionUrl) {
    return `https://${vercelProductionUrl}`;
  }

  const vercelPreviewUrl = process.env.VERCEL_URL?.trim();
  if (vercelPreviewUrl) {
    return `https://${vercelPreviewUrl}`;
  }

  return '';
}

function describeDatabaseTarget(dataSource: DataSource) {
  const options = dataSource.options;

  if ('url' in options && typeof options.url === 'string' && options.url) {
    try {
      const parsed = new URL(options.url);
      const databaseName = parsed.pathname.replace(/^\//, '') || 'unknown';
      return `${parsed.hostname}:${parsed.port || '5432'}/${databaseName}`;
    } catch {
      return 'configured via DATABASE_URL';
    }
  }

  if ('host' in options && 'database' in options) {
    const host = typeof options.host === 'string' ? options.host : 'unknown-host';
    const port = typeof options.port === 'number' ? options.port : 5432;
    const databaseName = typeof options.database === 'string' ? options.database : 'unknown';
    return `${host}:${port}/${databaseName}`;
  }

  return 'unknown';
}

function firstFrontendOrigin(frontendUrl: string) {
  return normalizeOrigins(frontendUrl)[0] ?? '';
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const environment = getEnvironment();
  const app = await NestFactory.create(AppModule, { cors: false, rawBody: true });
  const publicBaseUrl = describePublicBaseUrl();

  app.setGlobalPrefix('api/v1', {
    exclude: [{ path: 'subscriptions/webhook', method: RequestMethod.POST }],
  });
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.getHttpAdapter().getInstance().get('/api/emergency/:token', (request: Request, response: Response) => {
    const token = String(request.params.token ?? '').trim();
    const targetPath = `/emergency/${encodeURIComponent(token)}`;
    const frontendOrigin = firstFrontendOrigin(environment.frontendUrl);
    response.redirect(307, frontendOrigin ? `${frontendOrigin}${targetPath}` : targetPath);
  });
  app.use(helmet());
  app.use((_request: Request, response: Response, next: () => void) => {
    response.setHeader(
      'Permissions-Policy',
      [
        'accelerometer=()',
        'autoplay=()',
        'bluetooth=()',
        'camera=()',
        'display-capture=()',
        'encrypted-media=()',
        'fullscreen=(self)',
        'geolocation=()',
        'gyroscope=()',
        'hid=()',
        'local-fonts=()',
        'magnetometer=()',
        'microphone=()',
        'midi=()',
        'payment=()',
        'serial=()',
        'usb=()',
      ].join(', '),
    );
    next();
  });
  app.use(compression());
  app.use(cookieParser());
  app.enableCors({
    origin: normalizeOrigins(environment.frontendUrl),
    credentials: true,
  });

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

  app.getHttpAdapter().getInstance().get('/health', (_request: Request, response: Response) => {
    response.status(200).json({ status: 'ok' });
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Welluna API')
    .setDescription('Welluna backend API for secure healthcare coordination.')
    .setVersion('v1')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'access-token',
    )
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, swaggerDocument, {
    swaggerOptions: {
      url: publicBaseUrl ? `${publicBaseUrl}/api/v1/docs-json` : '/api/v1/docs-json',
    },
  });

  try {
    await app.listen(environment.port);
  } catch (error) {
    if (error instanceof Error && 'code' in error && (error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      logger.error(
        `Port ${environment.port} is already in use. A previous Welluna backend instance is still running. Stop the old process or rerun the dev command after cleanup.`,
      );
      process.exit(1);
    }

    throw error;
  }

  const dataSource = app.get(DataSource);
  try {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (!dataSource.isInitialized) {
      throw new Error('TypeORM data source is not initialized.');
    }
    logger.log(`Database connection: connected (${dataSource.options.type})`);
    logger.log(`Database target: ${describeDatabaseTarget(dataSource)}`);
  } catch (error) {
    logger.error(`Database connection check failed: ${(error as Error).message}`);
  }

  logger.log(`API base URL: ${publicBaseUrl}/api/v1`);
  logger.log(`Swagger docs: ${publicBaseUrl}/docs`);
}

void bootstrap();
