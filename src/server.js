import { loadEnv } from './config/env.js';
import { buildContainer } from './container.js';

const env = loadEnv();
const { app, prisma } = buildContainer(env);

const server = app.listen(env.PORT, () => {
  console.log(`Maid in Egypt AI listening on http://localhost:${env.PORT}`);
  if (env.NODE_ENV !== 'production') console.log(`API docs: http://localhost:${env.PORT}/docs`);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
