import 'dotenv/config';
import 'reflect-metadata';
import './common/extensions/query-builder.extension';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Request, Response } from 'express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { resolveClientIp } from './common/request-ip';
import { AppModule } from './app.module';
import { getEnvironment } from './config/environment';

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

type RateLimitRule = {
  name: string;
  max: number;
  windowMs: number;
};

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

const rateLimitBuckets = new Map<string, RateLimitBucket>();
let lastRateLimitCleanupAt = 0;

function parseRateLimitNumber(name: string, fallback: number, minimum: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= minimum ? value : fallback;
}

/**
 * The rate limiter's bucket key.
 *
 * This used to read the leftmost `X-Forwarded-For` entry directly, which is forgeable:
 * Cloudflare *appends* the connecting address to that header rather than replacing it, so a
 * client sending `X-Forwarded-For: 1.2.3.4` arrives here as `1.2.3.4, <their real address>`
 * and the leftmost entry is whatever they chose. Rotating that prefix gave a fresh bucket on
 * every request, which is the entire limit defeated.
 *
 * `resolveClientIp` prefers `CF-Connecting-IP`, which Cloudflare overwrites and a client
 * therefore cannot set. Falling back to the socket keeps a direct request limited rather
 * than unlimited.
 */
function getClientIp(request: Request) {
  return resolveClientIp(request) || request.socket.remoteAddress || 'unknown';
}

function cleanupRateLimitBuckets(now: number, cleanupIntervalMs: number) {
  if (now - lastRateLimitCleanupAt < cleanupIntervalMs) {
    return;
  }

  lastRateLimitCleanupAt = now;

  for (const [key, bucket] of rateLimitBuckets.entries()) {
    if (bucket.resetAt <= now) {
      rateLimitBuckets.delete(key);
    }
  }
}

function createRateLimitMiddleware() {
  const globalRule: RateLimitRule = {
    name: 'global',
    max: parseRateLimitNumber('RATE_LIMIT_MAX', 600, 1),
    windowMs: parseRateLimitNumber('RATE_LIMIT_WINDOW_MS', 60_000, 1_000),
  };
  const sensitiveRule: RateLimitRule = {
    name: 'sensitive',
    max: parseRateLimitNumber('AUTH_RATE_LIMIT_MAX', 30, 1),
    windowMs: parseRateLimitNumber('AUTH_RATE_LIMIT_WINDOW_MS', 60_000, 1_000),
  };
  const cleanupIntervalMs = parseRateLimitNumber('RATE_LIMIT_CLEANUP_INTERVAL_MS', 60_000, 1_000);

  return (request: Request, response: Response, next: () => void) => {
    const path = request.path || request.url || '';

    if (request.method === 'OPTIONS' || path === '/health' || path.startsWith('/api/v1/docs')) {
      next();
      return;
    }

    // `support` is here because the public contact form sends mail without a session:
    // Turnstile proves a person is behind it, and this bounds how often that person may send.
    const isSensitivePath = /\/(auth|login|signup|verify|password|mfa|waitlist|support)\b/i.test(path);
    const rule = isSensitivePath ? sensitiveRule : globalRule;
    const now = Date.now();
    cleanupRateLimitBuckets(now, cleanupIntervalMs);

    const key = `${rule.name}:${getClientIp(request)}`;
    const existingBucket = rateLimitBuckets.get(key);
    const bucket =
      existingBucket && existingBucket.resetAt > now
        ? existingBucket
        : {
            count: 0,
            resetAt: now + rule.windowMs,
          };

    const remaining = Math.max(rule.max - bucket.count, 0);
    response.setHeader('RateLimit-Limit', String(rule.max));
    response.setHeader('RateLimit-Remaining', String(Math.max(remaining - 1, 0)));
    response.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count >= rule.max) {
      const retryAfterSeconds = Math.max(Math.ceil((bucket.resetAt - now) / 1000), 1);
      response.setHeader('Retry-After', String(retryAfterSeconds));
      response.status(429).json({
        message: 'Too many requests. Please wait a moment and try again.',
        error: 'Too Many Requests',
        statusCode: 429,
      });
      return;
    }

    bucket.count += 1;
    rateLimitBuckets.set(key, bucket);
    next();
  };
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const environment = getEnvironment();
  const app = await NestFactory.create(AppModule, { cors: false, rawBody: true });
  const publicBaseUrl = describePublicBaseUrl();

  // The Stripe webhook is deliberately NOT excluded from this prefix.
  //
  // It used to be, which made it unreachable: the backend sits behind the Next.js app, whose
  // proxy forwards `/api/v1/*` and nothing else, so a route outside that prefix has no public
  // path to it at all. Stripe posted every event to /api/v1/subscriptions/webhook, Nest had
  // it mapped at /subscriptions/webhook, and all of them 404'd — payments succeeded in Stripe
  // while no subscription was ever activated here, with nothing in the logs to say so.
  app.setGlobalPrefix('api/v1');
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.getHttpAdapter().getInstance().get('/api/emergency/:token', (request: Request, response: Response) => {
    const token = String(request.params.token ?? '').trim();
    const targetPath = `/emergency/${encodeURIComponent(token)}`;
    // The canonical URL, already normalised and known to be a single origin.
    const frontendOrigin = environment.frontendUrl;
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

  /**
   * Nothing this API returns may be held in a shared cache.
   *
   * Every response here is either specific to one signed-in account or part of a care
   * record. Until now none of them said so: the responses carried no cache header at all,
   * and were spared only because Cloudflare does not cache an unrecognised path by default.
   * That is a property of the edge configuration, not an instruction from us — a single
   * "Cache Everything" rule would turn one caregiver's medication list into the response
   * another account receives.
   *
   * Said explicitly, it holds whatever anyone configures at the edge later.
   */
  app.use((_request: Request, response: Response, next: () => void) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(compression());
  app.use(cookieParser());
  app.enableCors({
    // Resolved once in the environment, where the canonical URL and the list of
    // acceptable origins are worked out together.
    origin: environment.allowedOrigins,
    credentials: true,
  });
  app.use(createRateLimitMiddleware());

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
