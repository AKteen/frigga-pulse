const { getEnv } = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');

async function start() {
  const { port, mongodbUri, jwtSecret } = getEnv();

  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required');
  }

  await connectDB(mongodbUri);
  console.log('Connected to MongoDB');

  app.listen(port, () => {
    console.log(`Pulse server listening on port ${port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
