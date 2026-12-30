import 'dotenv/config';
import '@nestjs/platform-express';
import 'class-transformer';
import { NestFactory } from '@nestjs/core';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule, ObserveInstrument } from './app.module.js';

type ExpressHandler = (req: Request, res: Response) => unknown;

let cachedServerPromise: Promise<ExpressHandler> | undefined;

function parseCorsOrigins(): boolean | string[] {
  const raw = process.env.CORS_ORIGIN?.trim();
  if (!raw || raw === '*') {
    return true;
  }

  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

async function createConfiguredApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  // Security headers menggunakan Helmet dengan izin cross-origin untuk frontend
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Aktifkan CORS agar frontend lokal maupun production dapat mengakses backend
  app.enableCors({
    origin: parseCorsOrigins(),
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  // Aktifkan ValidationPipe secara global
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  return app;
}

async function getServerlessHandler(): Promise<ExpressHandler> {
  if (!cachedServerPromise) {
    cachedServerPromise = createConfiguredApp()
      .then(async (app) => {
        await app.init();
        return app.getHttpAdapter().getInstance() as ExpressHandler;
      })
      .catch((error: unknown) => {
        cachedServerPromise = undefined;
        throw error;
      });
  }

  return cachedServerPromise;
}

export default async function handler(
  req: Request,
  res: Response,
): Promise<void> {
  const server = await getServerlessHandler();
  server(req, res);
}

// Jalankan HTTP listener saat berjalan di lokal (non-Vercel)
if (!process.env.VERCEL) {
  const app = await createConfiguredApp();
  await app.listen(process.env.PORT ?? 3000);
}
