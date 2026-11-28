const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const createApp = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { getAIConfigStatus } = require('./config/ai');

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = createApp();

  // Attempt MongoDB connection on startup without crashing hard if local daemon isn't running yet
  try {
    await connectDB();
  } catch (err) {
    console.warn(
      '[Startup] Running without active MongoDB connection. History features will return 503 until MongoDB is reachable.'
    );
  }

  const aiStatus = getAIConfigStatus();
  if (!aiStatus.configured) {
    console.warn(
      `[Startup] AI provider "${aiStatus.provider}" API key (${aiStatus.requiredEnvVar || 'API_KEY'}) is not configured. Copy .env.example to .env and add your API key.`
    );
  } else {
    console.log(`[AI] Configured provider: ${aiStatus.provider} (${aiStatus.model})`);
  }

  const server = app.listen(PORT, () => {
    console.log(`[TextGenius] Server running at http://localhost:${PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[TextGenius] Port ${PORT} is already in use. Set a different PORT in .env (e.g., PORT=3001) and try again.`
      );
      process.exit(1);
    }
    throw err;
  });

  // Graceful shutdown
  const shutdown = async (signal) => {
    console.log(`\n[TextGenius] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
