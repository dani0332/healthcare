import 'dotenv/config';
import 'reflect-metadata';
<<<<<<< HEAD
=======

>>>>>>> 7a56963c14dd17027b5fb2eba2da00e17b773b34
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { type Request, type Response } from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
<<<<<<< HEAD
=======

>>>>>>> 7a56963c14dd17027b5fb2eba2da00e17b773b34
import { AppModule } from '../src/app.module';
import { getEnvironment } from '../src/config/environment';

let server: express.Express | undefined;
let bootstrapPromise: Promise<void> | undefined;

function normalizeOrigins(frontendUrl: string) {
  return frontendUrl
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

async function bootstrap() {
  const expressApp = express();
  const app = await NestFactory.create(AppModule, new ExpressAdapter(expressApp), {
    logger: false,
  });

  const environment = getEnvironment();

  app.setGlobalPrefix('api/v1');
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.use(helmet());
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
<<<<<<< HEAD
// Swagger setup
  const swaggerConfig = new DocumentBuilder()
    .setTitle('KinCare API')
    .setDescription('KinCare backend API for secure healthcare coordination.')
=======

  const swaggerConfig = new DocumentBuilder()
    .setTitle('WellunaCare API')
    .setDescription('WellunaCare backend API for secure healthcare coordination.')
>>>>>>> 7a56963c14dd17027b5fb2eba2da00e17b773b34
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
<<<<<<< HEAD

  expressApp.get('/docs-json', (_request: Request, response: Response) => {
    response.status(200).json(swaggerDocument);
  });

  expressApp.get('/docs', (_request: Request, response: Response) => {
    response.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data:; font-src 'self' https://cdn.jsdelivr.net; connect-src 'self'; frame-ancestors 'self';",
    );
    response.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Swagger UI</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist/swagger-ui-bundle.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist/swagger-ui-standalone-preset.js"></script>
  <script>
    window.onload = function () {
      SwaggerUIBundle({
        url: '/docs-json',
        dom_id: '#swagger-ui',
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: 'StandaloneLayout',
        deepLinking: true,
        docExpansion: 'none',
        persistAuthorization: true,
      });
    };
  </script>
</body>
</html>`);
  });
=======
  SwaggerModule.setup('docs', app, swaggerDocument);
>>>>>>> 7a56963c14dd17027b5fb2eba2da00e17b773b34

  await app.init();
  server = expressApp;
}

export default async function handler(req: Request, res: Response) {
  if (!bootstrapPromise) {
    bootstrapPromise = bootstrap();
  }

  await bootstrapPromise;

  if (!server) {
    res.status(500).send('Server initialization failed');
    return;
  }

  server(req, res);
}
