import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApiSpec } from './docs/openapi.js';
import { createErrorHandler, notFound } from './middleware/error-handler.js';
import { requireApiKey } from './middleware/require-api-key.js';
import { createChatRouter } from './routes/chat.routes.js';

export function createApp({ chatService, apiKey, docs = false, logger = console }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind one proxy on Render and similar hosts

  if (docs) {
    // Mounted before helmet: its strict CSP (upgrade-insecure-requests) breaks Swagger UI over plain http on localhost.
    const spec = buildOpenApiSpec({ serverUrl: '/' }); // relative, so "Try it out" hits whatever port this server runs on
    app.get('/docs/openapi.json', (req, res) => res.json(spec));
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'Maid in Egypt AI API' }));
  }

  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  // app.use('/api', requireApiKey(apiKey));
  app.use('/api/chat', createChatRouter({ chatService }));

  app.use(notFound);
  app.use(createErrorHandler(logger, { exposeDetails: docs }));
  return app;
}
