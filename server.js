import express from 'express';
import path from 'path';
import http from 'http';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { validateJwtConfiguration } from './src/config/jwt.js';
import { buildCorsOptions, validateEnvironment } from './src/config/envValidator.js';
import {
  configureSocketServer,
  globalErrorHandler,
  noSqlInjectionGuard,
  sanitizeErrorMessage,
  securityHeadersMiddleware,
} from './src/middleware/security.js';
import { ObjectStorageService } from './src/services/storage/ObjectStorageService.js';
import { connectDB } from './src/config/db.js';
import { seedDatabase } from './src/seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import authRoutes from './src/routes/authRoutes.js';
import workspaceTeamRoutes from './src/routes/workspaceTeamRoutes.js';
import workspaceRoutes from './src/routes/workspaceRoutes.js';
import businessProfileRoutes from './src/routes/businessProfileRoutes.js';
import leadRoutes from './src/routes/leadRoutes.js';
import walletRoutes from './src/routes/walletRoutes.js';
import strategyRoutes from './src/routes/strategyRoutes.js';
import scraperRoutes from './src/routes/scraperRoutes.js';
import { messagingRoutes } from './src/routes/messagingRoutes.js';
import { webhookRoutes } from './src/routes/webhookRoutes.js';
import { voiceRoutes } from './src/routes/voiceRoutes.js';
import { socialRoutes } from './src/routes/socialRoutes.js';
import { adsRoutes } from './src/routes/adsRoutes.js';
import calendarRoutes from './src/routes/calendarRoutes.js';
import complianceRoutes from './src/routes/complianceRoutes.js';
import aiCompanyRoutes from './src/routes/aiCompanyRoutes.js';
import billingRoutes from './src/routes/billingRoutes.js';
import visualRoutes from './src/routes/visualRoutes.js';
import integrationRoutes from './src/routes/integrationRoutes.js';
import briefingRoutes from './src/routes/briefingRoutes.js';
import publicRoutes from './src/routes/publicRoutes.js';
import microSiteRoutes from './src/routes/microSiteRoutes.js';
import seoToolsRoutes from './src/routes/seoToolsRoutes.js';
import sanjayaRoutes from './src/routes/sanjayaRoutes.js';
import supportRoutes from './src/routes/supportRoutes.js';
import evolutionRoutes from './src/routes/evolutionRoutes.js';
import adminMediaRoutes from './src/routes/adminMediaRoutes.js';
import superAdminRoutes from './src/routes/superAdminRoutes.js';
import monetizationRoutes from './src/routes/monetizationRoutes.js';
import paidAdsRoutes from './src/routes/paidAdsRoutes.js';
import crmRoutes from './src/routes/crmRoutes.js';
import salesPipelineRoutes from './src/routes/salesPipelineRoutes.js';
import voiceOpsRoutes from './src/routes/voiceOpsRoutes.js';
import analyticsRoutes from './src/routes/analyticsRoutes.js';
import lifecycleRoutes from './src/routes/lifecycleRoutes.js';
import assetRoutes from './src/routes/assetRoutes.js';
import playbookRoutes from './src/routes/playbookRoutes.js';
import { AssetDeliveryService } from './src/services/media/AssetDeliveryService.js';
import { VoiceWebhookOutboxService } from './src/services/voice/VoiceWebhookOutboxService.js';
import { EvolutionOrchestrator } from './src/services/evolution/EvolutionOrchestrator.js';
import { agentEventBus } from './src/services/agents/AgentEventBus.js';
import { initSocialPublisher, stopSocialPublisher } from './src/cron/socialPublisher.js';
import { initAdOptimizerCron, stopAdOptimizerCron } from './src/cron/adOptimizer.js';
import { initCalendarReminderCron, stopCalendarReminderCron } from './src/cron/calendarReminderCron.js';
import { initPlaybookSchedulerCron, stopPlaybookSchedulerCron } from './src/cron/playbookSchedulerCron.js';
import { initDripSequenceCron, stopDripSequenceCron } from './src/cron/dripSequenceCron.js';

dotenv.config();

// Global crash guards (prevents network ECONNRESET, HTTP2 stream drops, or socket hiccups from crashing server)
process.on('uncaughtException', (err) => {
  console.error('[CRASH GUARD] Intercepted uncaughtException:', sanitizeErrorMessage(err?.message || err));
});

process.on('unhandledRejection', (reason) => {
  console.error('[CRASH GUARD] Intercepted unhandledRejection:', sanitizeErrorMessage(reason?.message || reason));
});

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

// Socket.io configuration with unified strict CORS allowlist
const io = new SocketIOServer(server, {
  cors: buildCorsOptions(),
  transports: ['websocket', 'polling'],
});

app.set('io', io);
agentEventBus.setSocketIO(io);
EvolutionOrchestrator.setSocketIO(io);

// Socket.io connection-level JWT authentication and MongoDB-verified tenant room isolation
configureSocketServer(io);

// Hardened Security Headers & Middlewares
app.use(securityHeadersMiddleware);
app.use(cors(buildCorsOptions()));
app.use(
  express.json({
    limit: '50mb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(noSqlInjectionGuard);

// Serve static client public files (uploads, media, audio)
// Initialize multi-tenant storage directories and local published delivery ONLY when local storage is active
if (process.env.STORAGE_PROVIDER !== 'r2' && !ObjectStorageService.isR2Configured()) {
  AssetDeliveryService.initStorageDirs();
  // Serve publicly published social/ad media (intentionally approved for external publishing)
  app.use('/published', express.static(AssetDeliveryService.PUBLISHED_STORAGE_ROOT));
}

// Guard /uploads: Block direct static access to private workspace folders
app.use('/uploads', (req, res, next) => {
  const cleanPath = req.path.replace(/^\/+/, '');
  const segments = cleanPath.split('/').filter(Boolean);
  if (segments.length >= 2) {
    return res.status(403).json({
      success: false,
      message: 'Direct static access to workspace uploads is prohibited. Use authenticated /api/assets/:id.',
    });
  }
  next();
});

// Serve static client public files (uploads, media, audio)
app.use(express.static(path.resolve(process.cwd(), 'client', 'public')));

// Request logger for development
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.originalUrl.startsWith('/api')) {
      let sanitizedUrl = req.originalUrl;
      // Redact path-based signed media tokens (including trailing query strings and URL encoding)
      sanitizedUrl = sanitizedUrl.replace(/(\/api\/assets\/view\/)[^?#\s]+/i, '$1[REDACTED]');
      // Redact sensitive query parameters
      sanitizedUrl = sanitizedUrl.replace(/([?&](token|secret|key|sig|signature|auth|password)=)[^&]*/gi, '$1[REDACTED]');
      console.log(`[HTTP] ${req.method} ${sanitizedUrl} ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

const DB_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

// Health check endpoint (liveness probe — reports storage provider & Mongo state)
app.get('/api/health', (req, res) => {
  const readyState = mongoose.connection?.readyState ?? 0;
  res.json({
    status: 'healthy',
    platform: 'VYUHOX Autonomous GTM SaaS',
    version: '1.0.0',
    phase: 1,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    storageProvider: ObjectStorageService.getStorageProvider(),
    dbState: DB_STATE_LABELS[readyState] || 'unknown',
  });
});

// Readiness probe endpoint (200 iff MongoDB is connected, else 503)
app.get('/api/ready', (req, res) => {
  const readyState = mongoose.connection?.readyState ?? 0;
  const isReady = readyState === 1;
  const payload = {
    status: isReady ? 'ready' : 'not_ready',
    ready: isReady,
    dbState: DB_STATE_LABELS[readyState] || 'disconnected',
    storageProvider: ObjectStorageService.getStorageProvider(),
    timestamp: new Date().toISOString(),
  };
  return res.status(isReady ? 200 : 503).json(payload);
});

// Test Database Isolation Guard: Verify tests cannot execute against non-test databases
// Expose test isolation check strictly in test environment (hidden in production)
if (process.env.NODE_ENV === 'test') {
  app.use((req, res, next) => {
    const isConnected = mongoose.connection?.readyState === 1;
    const currentDb = mongoose.connection?.name;

    if (!isConnected || currentDb !== 'vyuhox_test') {
      console.error(`[CRITICAL TEST ISOLATION BREACH] Test request blocked: connected to '${currentDb}' (ready: ${isConnected}) instead of 'vyuhox_test'`);
      return res.status(503).json({
        success: false,
        error: 'TEST_ISOLATION_FAILURE',
        message: `CRITICAL: Test server unavailable: disconnected or connected to non-test database '${currentDb}'.`,
      });
    }
    next();
  });

  // Isolation check endpoint for test runners (only accessible when NODE_ENV === 'test')
  app.get('/api/test/isolation-check', (req, res) => {
    const isConnected = mongoose.connection?.readyState === 1;
    const dbName = mongoose.connection?.name;
    res.json({
      testEnv: true,
      dbName,
      isolated: isConnected && dbName === 'vyuhox_test',
      ready: isConnected,
    });
  });
}

// Mount Core API Gateway Routes
app.use('/api/auth', authRoutes);
app.use('/api/workspaces', workspaceTeamRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/business-profile', businessProfileRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/strategy', strategyRoutes);
app.use('/api/scraper', scraperRoutes);
app.use('/api/messaging', messagingRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/ads', adsRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/compliance', complianceRoutes);
app.use('/api/ai-company', aiCompanyRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/visual', visualRoutes);
app.use('/api/integrations', integrationRoutes);
app.use('/api/briefings', briefingRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/microsite', microSiteRoutes);
app.use('/api/seo', seoToolsRoutes);
app.use('/api/seo-tools', seoToolsRoutes);
app.use('/api/sanjaya', sanjayaRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/evolution', evolutionRoutes);
app.use('/api/admin', adminMediaRoutes);
app.use('/api/admin', superAdminRoutes);
app.use('/api/monetization', monetizationRoutes);
app.use('/api/paid-ads', paidAdsRoutes);
app.use('/api/crm', crmRoutes);
app.use('/api/pipeline', salesPipelineRoutes);
app.use('/api/voice-ops', voiceOpsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/lifecycle', lifecycleRoutes);
app.use('/api/playbooks', playbookRoutes);

// Serve static client production build & SPA fallback (Render / Production)
const distPath = path.resolve(__dirname, 'client', 'dist');
console.log(`[Static] Checking for client build at: ${distPath} (exists: ${fs.existsSync(distPath)})`);

if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/socket.io') || req.originalUrl.startsWith('/published') || req.originalUrl.startsWith('/uploads')) {
      return next();
    }
    const indexPath = path.join(distPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
    next();
  });
} else {
  console.warn('[Static] Warning: client/dist not found. Ensure "npm run build" is run during deployment.');
}

// 404 handler for unmatched media routes (prevent HTML SPA fallback on media files)
app.use(['/published', '/uploads'], (req, res) => {
  res.status(404).json({ success: false, message: 'Media asset not found' });
});

// Global Error Handler (sanitized)
app.use(globalErrorHandler);

const PORT = process.env.PORT || 5000;

// Start Server & Connect Database
const startServer = async () => {
  try {
    // Validate required environment variables (fail-closed in production) and JWT configuration
    validateEnvironment();
    validateJwtConfiguration();

    await connectDB();
    // Auto-seed initial demo data ONLY if explicitly enabled via AUTO_SEED flag
    // Never run automatic seeding against production/customer databases
    if (process.env.AUTO_SEED === 'true') {
      await seedDatabase();
    }

    // Validate media delivery & signing configuration before opening ports
    AssetDeliveryService.validateConfiguration();

    // Reconcile interrupted or orphaned media revocation transactions on startup
    try {
      const reconSummary = await AssetDeliveryService.reconcileQuarantinedAssets();
      if (reconSummary.reconciledCount > 0 || reconSummary.ambiguousPreservedCount > 0) {
        console.log(`[STARTUP] Reconciled media revocation state:`, reconSummary);
      }
    } catch (reconErr) {
      console.error('[STARTUP WARNING] Asset delivery reconciliation failed:', reconErr.message);
    }

    // Reconcile pending or interrupted voice webhook outbox side effects
    try {
      const pendingOutboxCount = await VoiceWebhookOutboxService.reconcilePendingOutbox(io);
      if (pendingOutboxCount > 0) {
        console.log(`[STARTUP] Reconciled ${pendingOutboxCount} pending voice webhook outbox items.`);
      }
    } catch (outboxErr) {
      console.error('[STARTUP WARNING] Voice webhook outbox reconciliation failed:', outboxErr.message);
    }

    server.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(`🚀 VYUHOX CORE API GATEWAY ONLINE`);
      console.log(`📍 Port: http://localhost:${PORT}`);
      console.log(`🌐 Health: http://localhost:${PORT}/api/health`);
      console.log(`====================================================`);
      initSocialPublisher(app);
      initAdOptimizerCron(io);
      initCalendarReminderCron(io);
      initPlaybookSchedulerCron();
      initDripSequenceCron(io);
    });
  } catch (err) {
    console.error('Failed to start server:', sanitizeErrorMessage(err?.message || err));
    process.exit(1);
  }
};

let isShuttingDown = false;
const gracefulShutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`[SHUTDOWN] Received ${signal}. Closing crons, sockets, HTTP server, and database...`);

  const forceTimer = setTimeout(() => {
    console.error('[SHUTDOWN] Graceful shutdown timed out after 10s. Forcing exit.');
    process.exit(1);
  }, 10000);
  if (typeof forceTimer.unref === 'function') forceTimer.unref();

  try {
    stopSocialPublisher();
    stopAdOptimizerCron();
    stopCalendarReminderCron();
    stopPlaybookSchedulerCron();
    stopDripSequenceCron();

    await new Promise((resolve) => {
      io.close(() => {
        if (typeof server.closeAllConnections === 'function') {
          server.closeAllConnections();
        }
        if (server.listening) {
          server.close(() => resolve());
        } else {
          resolve();
        }
      });
    });

    if (mongoose.connection?.readyState !== 0) {
      await mongoose.disconnect();
    }

    clearTimeout(forceTimer);
    console.log('[SHUTDOWN] Clean shutdown completed.');
    process.exit(0);
  } catch (err) {
    clearTimeout(forceTimer);
    console.error('[SHUTDOWN] Error during shutdown:', sanitizeErrorMessage(err?.message || err));
    process.exit(1);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

startServer();
