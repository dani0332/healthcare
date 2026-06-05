import { NestFactory } from '@nestjs/core';
   import { AppModule } from '../src/app.module'; // Double-check this matches your actual AppModule path
   import { ExpressAdapter } from '@nestjs/platform-express';
   import express from 'express';

   const server = express();

   export default async function handler(req: any, res: any) {
     const app = await NestFactory.create(AppModule, new ExpressAdapter(server));
     // Enable CORS if your frontend needs to talk to this backend across different domains
     app.enableCors(); 
     await app.init();
     server(req, res);
   }