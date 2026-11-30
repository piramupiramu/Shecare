import express from 'express';
import cors from 'cors';
import path from 'path';
import { config } from './config';
import { initDb, query } from './db/db';
import { seedDatabase } from './db/seed';

import authRoutes from './routes/auth.routes';
import facilityRoutes from './routes/facility.routes';
import ownerRoutes from './routes/owner.routes';
import adminRoutes from './routes/admin.routes';

const app = express();

// Enable CORS with full method, header, and preflight support
app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    credentials: true
  })
);
app.options('*', cors());

// Request parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static uploads serving
app.use('/uploads', express.static(config.uploadDir));

// Health check endpoint with database connectivity verification (supports /api/health and /health)
const healthHandler = async (_req: express.Request, res: express.Response) => {
  try {
    await query('SELECT 1');
    res.json({
      status: 'ok',
      database: 'connected',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
  } catch (err: any) {
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      error: err.message || 'Database query failed',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
  }
};

app.get('/api/health', healthHandler);
app.get('/health', healthHandler);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/facilities', facilityRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/admin', adminRoutes);

// Global Error Handler (without leaking sensitive traces)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Server Error:', err.message || err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  });
});

// Bootstrap server
async function startServer() {
  try {
    await initDb();
    await seedDatabase();

    const server = app.listen(config.port, '0.0.0.0', () => {
      console.log(`=========================================`);
      console.log(`🌸 SheCare Backend Server Running!`);
      console.log(`🚀 Port: ${config.port}`);
      console.log(`🌐 Base URL: http://0.0.0.0:${config.port}`);
      console.log(`📡 Health Check: http://localhost:${config.port}/api/health`);
      console.log(`=========================================`);
    });

    server.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`❌ Port ${config.port} is already in use. Please terminate existing processes.`);
      } else {
        console.error('Server error:', err);
      }
      process.exit(1);
    });
  } catch (err) {
    console.error('Fatal error starting server:', err);
    process.exit(1);
  }
}

startServer();
