import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';

const app = createApp();
const PORT = env.PORT || 5000;

const startServer = async () => {
  try {
    // Verify DB connection
    await prisma.$connect();
    console.log('✅ Connected to PostgreSQL Database via Prisma');

    app.listen(PORT, () => {
      console.log(`🚀 Kariyerium Backend Server is running on port http://localhost:${PORT}`);
      console.log(`🏥 Health Check available at http://localhost:${PORT}/api/health`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
