import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { config, isProduction, secureCookies } from './config';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { optionalAuth } from './middleware/auth';
import { readOutbox } from './lib/mailer';
import { authRouter } from './modules/auth/auth.routes';
import { meRouter } from './modules/users/me.routes';
import { usersRouter } from './modules/users/users.routes';
import { categoriesRouter } from './modules/categories/categories.routes';
import { questionsRouter } from './modules/questions/questions.routes';
import { answersRouter } from './modules/questions/answers.routes';

export function createApp() {
  const app = express();
  app.set('trust proxy', config.TRUST_PROXY);
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: secureCookies ? [] : null } },
      strictTransportSecurity: secureCookies,
    }),
  );
  app.use(cors({ origin: config.CORS_ORIGINS, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      // Query strings can hold email tokens and headers hold the session cookie.
      serializers: {
        req: (req: { id: unknown; method: string; url: string }) => ({
          id: req.id,
          method: req.method,
          url: req.url.split('?')[0],
        }),
      },
    }),
  );

  const api = express.Router();
  api.get('/health', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  });
  api.use(
    '/auth',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: config.NODE_ENV === 'production' ? 50 : 10_000,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
    }),
    authRouter,
  );
  api.use(optionalAuth);
  api.use('/me', meRouter);
  api.use('/users', usersRouter);
  api.use('/categories', categoriesRouter);
  api.use('/questions', questionsRouter);
  api.use('/answers', answersRouter);
  if (config.MAIL_TRANSPORT === 'memory' && !isProduction) {
    // Never in production: the outbox contains password-reset links.
    // Development/demo inbox so email flows can be tried without an SMTP server.
    api.get('/dev/outbox', (req, res) => {
      res.json({ items: readOutbox(typeof req.query.to === 'string' ? req.query.to : undefined) });
    });
  }
  api.use(notFoundHandler);
  app.use('/api', api);

  if (config.WEB_DIST_DIR && fs.existsSync(config.WEB_DIST_DIR)) {
    const dist = path.resolve(config.WEB_DIST_DIR);
    app.use(express.static(dist, { maxAge: '1h', index: false }));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
