// GoBus REST API entry point. Run: npm run dev  (or npm start)
import http from 'node:http';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import { env, warnMissingConfig } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import publicRoutes from './routes/public.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import { notFound, errorHandler } from './middleware/error.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.set('etag', 'strong');
  app.set('query parser', 'simple');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      // Server-to-server calls (no Origin header) are always allowed; browsers only from CORS_ORIGINS.
      origin(origin, cb) {
        if (!origin || env.CORS_ORIGINS.includes(origin)) return cb(null, true);
        cb(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  if (env.isDev) app.use(morgan('dev'));

  const api = express.Router();
  api.use('/auth', authRoutes);
  api.use('/admin', adminRoutes);
  api.use('/', publicRoutes);
  app.use(env.API_PREFIX, api);

  app.get('/', (_req, res) => res.json({ data: { name: 'gobus-api', api: env.API_PREFIX } }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

async function start() {
  warnMissingConfig();
  await connectDb();

  const app = createApp();
  const server = http.createServer(app);
  server.listen(env.PORT, () => {
    console.log(`[server] GoBus API listening on http://localhost:${env.PORT}${env.API_PREFIX} (${env.NODE_ENV})`);
  });

  let closing = false;
  const shutdown = async (signal) => {
    if (closing) return;
    closing = true;
    console.log(`[server] ${signal} received, shutting down...`);
    const force = setTimeout(() => process.exit(1), 10000).unref();
    server.close(async () => {
      await disconnectDb().catch(() => {});
      clearTimeout(force);
      process.exit(0);
    });
    server.closeIdleConnections?.();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (err) => console.error('[server] unhandled rejection:', err));
}

start();
