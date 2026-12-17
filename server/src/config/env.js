import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';

if (nodeEnv === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}

const env = {
  nodeEnv,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/expenseflow',
  useMemoryDb: process.env.USE_MEMORY_DB === 'true',
  jwtSecret:
    process.env.JWT_SECRET ||
    (nodeEnv === 'test'
      ? 'expenseflow-test-jwt-secret-key-32-chars-min'
      : 'expenseflow-dev-jwt-secret-change-in-prod'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://127.0.0.1:5173,http://localhost:5173',
};

export default env;
