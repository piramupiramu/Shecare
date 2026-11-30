import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  jwtSecret: process.env.JWT_SECRET || 'shecare-ultra-secure-jwt-secret-key-2026',
  jwtExpiresIn: '7d',
  databaseUrl: process.env.DATABASE_URL || '',
  uploadDir: path.join(__dirname, '../../uploads'),
  nodeEnv: process.env.NODE_ENV || 'development'
};
