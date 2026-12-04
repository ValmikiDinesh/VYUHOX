/**
 * tests/wp09-production-readiness.test.js
 *
 * WP-09 Verification Suite:
 *  1. ObjectStorageService (local fallback + mocked Cloudflare R2 + path traversal/MIME/tenant guards)
 *  2. Authenticated Asset Upload, Object Streaming, Cross-Tenant IDOR Defense & Delete Cleanup
 *  3. Production Fail-Closed envValidator (zero secret leakage), CORS Allowlist, Security Headers, /api/health & /api/ready
 *  4. Split-Domain Frontend runtimeConfig (VITE_API_URL) & Zero localhost:5000 Guardrail
 *  5. Deployment Packaging Validation (Dockerfile, .dockerignore, client/vercel.json, .env.example)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import { ObjectStorageService } from '../src/services/storage/ObjectStorageService.js';
import {
  validateEnvironment,
  parseCorsOrigins,
  buildCorsOptions,
} from '../src/config/envValidator.js';
import { securityHeadersMiddleware, globalErrorHandler } from '../src/middleware/security.js';
import { signToken } from '../src/config/jwt.js';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { WorkspaceAsset } from '../src/models/WorkspaceAsset.js';
import assetRoutes from '../src/routes/assetRoutes.js';
import {
  buildRuntimeConfig,
  resolveApiUrl,
  getSocketEndpoint,
  getSocketOptions,
} from '../client/src/services/runtimeConfig.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_test_jwt_secret_minimum_32_characters_for_wp09_suite!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

describe('WP-09 Production Go-Live Readiness Suite', () => {
  let server;
  let baseUrl;
  let wsA;
  let wsB;
  let userA;
  let userB;
  let tokenA;
  let tokenB;
  const createdStorageKeys = [];

  before(async () => {
    await mongoose.connect(TEST_MONGODB_URI);

    const ts = Date.now();
    const passHash = await bcrypt.hash('TestPass123!', 10);

    wsA = await Workspace.create({
      name: 'WP09 Tenant A',
      slug: `wp09-a-${ts}`,
      ownerName: 'Founder A',
      ownerEmail: `wp09a_${ts}@example.com`,
      countryCode: 'IN',
      currency: 'INR',
      billingRegion: 'IN',
      onboardingCompleted: true,
    });

    wsB = await Workspace.create({
      name: 'WP09 Tenant B',
      slug: `wp09-b-${ts}`,
      ownerName: 'Founder B',
      ownerEmail: `wp09b_${ts}@example.com`,
      countryCode: 'US',
      currency: 'USD',
      billingRegion: 'GLOBAL',
      onboardingCompleted: true,
    });

    userA = await User.create({
      email: `wp09a_${ts}@example.com`,
      name: 'Founder A',
      role: 'workspace_owner',
      passwordHash: passHash,
      workspaceId: wsA._id,
      isActive: true,
    });

    userB = await User.create({
      email: `wp09b_${ts}@example.com`,
      name: 'Founder B',
      role: 'workspace_owner',
      passwordHash: passHash,
      workspaceId: wsB._id,
      isActive: true,
    });

    tokenA = signToken({ userId: userA._id.toString(), role: 'workspace_owner', workspaceId: wsA._id.toString() });
    tokenB = signToken({ userId: userB._id.toString(), role: 'workspace_owner', workspaceId: wsB._id.toString() });

    const app = express();
    app.set('trust proxy', 1);
    app.use(securityHeadersMiddleware);
    app.use(express.json());
    app.use('/api/assets', assetRoutes);

    const dbLabels = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
    app.get('/api/health', (req, res) => {
      const readyState = mongoose.connection?.readyState ?? 0;
      res.json({
        status: 'healthy',
        uptime: process.uptime(),
        storageProvider: ObjectStorageService.getStorageProvider(),
        dbState: dbLabels[readyState] || 'unknown',
      });
    });

    app.get('/api/ready', (req, res) => {
      const mockState = req.headers['x-test-db-state'];
      const readyState = mockState !== undefined ? Number(mockState) : (mongoose.connection?.readyState ?? 0);
      const isReady = readyState === 1;
      res.status(isReady ? 200 : 503).json({
        status: isReady ? 'ready' : 'not_ready',
        ready: isReady,
        dbState: dbLabels[readyState] || 'disconnected',
      });
    });

    // CORS verification mount simulating strict production CORS policy
    const strictCorsEnv = {
      NODE_ENV: 'production',
      CORS_ORIGINS: 'https://vyuhox.com,https://www.vyuhox.com',
    };
    app.get('/api/cors-check', cors(buildCorsOptions(strictCorsEnv)), (req, res) => {
      res.json({ ok: true });
    });

    app.use(globalErrorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    for (const key of createdStorageKeys) {
      try {
        await ObjectStorageService.deleteObject({ key });
      } catch (_) {}
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (wsA || wsB) {
      const wsIds = [wsA?._id, wsB?._id].filter(Boolean);
      await WorkspaceAsset.deleteMany({ workspaceId: { $in: wsIds } });
      await User.deleteMany({ _id: { $in: [userA?._id, userB?._id].filter(Boolean) } });
      await Workspace.deleteMany({ _id: { $in: wsIds } });
    }
    await mongoose.disconnect();
  });

  it('1. ObjectStorageService local fallback saves, streams, and deletes tenant-scoped objects', async () => {
    const emptyEnv = { STORAGE_ROOT: process.env.STORAGE_ROOT || '' };
    assert.equal(ObjectStorageService.isR2Configured(emptyEnv), false);
    assert.equal(ObjectStorageService.getStorageProvider(emptyEnv), 'local');

    const payload = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
    const saved = await ObjectStorageService.saveObject({
      workspaceId: wsA._id.toString(),
      category: 'logos',
      filename: 'weird logo!@#.png',
      buffer: payload,
      mimeType: 'image/png',
      env: emptyEnv,
    });
    createdStorageKeys.push(saved.key);

    assert.equal(saved.provider, 'local');
    assert.ok(saved.key.startsWith(`workspaces/${wsA._id.toString()}/logos/`));
    assert.ok(!saved.key.includes('..'));
    assert.ok(saved.url.startsWith('/api/assets/object/'));
    assert.equal(saved.size, payload.length);

    const fetched = await ObjectStorageService.getObjectStream({
      key: saved.key,
      workspaceId: wsA._id.toString(),
      env: emptyEnv,
    });
    assert.ok(fetched && fetched.stream);
    const chunks = [];
    for await (const c of fetched.stream) chunks.push(c);
    assert.equal(Buffer.concat(chunks).equals(payload), true);

    await assert.rejects(
      () => ObjectStorageService.getObjectStream({
        key: saved.key,
        workspaceId: wsB._id.toString(),
        env: emptyEnv,
      }),
      /FORBIDDEN_OBJECT_KEY/
    );

    const del = await ObjectStorageService.deleteObject({
      key: saved.key,
      workspaceId: wsA._id.toString(),
      env: emptyEnv,
    });
    assert.equal(del.deleted, true);
  });

  it('2. ObjectStorageService Cloudflare R2 mode invokes S3 Put/Get/Delete with HTTPS public URL', async () => {
    const r2Env = {
      R2_ACCOUNT_ID: 'acc_test_123',
      R2_ACCESS_KEY_ID: 'key_test_123',
      R2_SECRET_ACCESS_KEY: 'secret_test_123',
      R2_BUCKET_NAME: 'vyuhox-media-test',
      R2_PUBLIC_URL: 'https://cdn.vyuhox.com/',
    };
    assert.equal(ObjectStorageService.isR2Configured(r2Env), true);
    assert.equal(ObjectStorageService.getStorageProvider(r2Env), 'r2');

    const sentCommands = [];
    const samplePdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
    const mockS3 = {
      async send(cmd) {
        sentCommands.push(cmd);
        const name = cmd.constructor?.name;
        if (name === 'GetObjectCommand') {
          return {
            Body: samplePdf,
            ContentType: 'application/pdf',
            ContentLength: samplePdf.length,
          };
        }
        return { ETag: '"mock-etag"' };
      },
    };

    const stored = await ObjectStorageService.saveObject({
      workspaceId: wsA._id.toString(),
      category: 'brochures',
      filename: 'Company Brochure.pdf',
      buffer: samplePdf,
      mimeType: 'application/pdf',
      s3Client: mockS3,
      env: r2Env,
    });

    assert.equal(stored.provider, 'r2');
    assert.ok(stored.url.startsWith(`https://cdn.vyuhox.com/workspaces/${wsA._id.toString()}/brochures/`));
    assert.equal(sentCommands[0].input.Bucket, 'vyuhox-media-test');

    const retrieved = await ObjectStorageService.getObjectStream({
      key: stored.key,
      workspaceId: wsA._id.toString(),
      s3Client: mockS3,
      env: r2Env,
    });
    assert.equal(retrieved.provider, 'r2');
    assert.equal(retrieved.mimeType, 'application/pdf');

    const deleted = await ObjectStorageService.deleteObject({
      key: stored.key,
      workspaceId: wsA._id.toString(),
      s3Client: mockS3,
      env: r2Env,
    });
    assert.equal(deleted.deleted, true);
    assert.equal(sentCommands.length, 3);
  });

  it('3. ObjectStorageService rejects path traversal, invalid MIME types, and oversized payloads', async () => {
    await assert.rejects(
      () => ObjectStorageService.saveObject({
        workspaceId: wsA._id.toString(),
        category: 'logos',
        filename: '../../escape.png',
        buffer: Buffer.from('png'),
        mimeType: 'image/png',
      }),
      /Path traversal sequences are forbidden/
    );

    await assert.rejects(
      () => ObjectStorageService.saveObject({
        workspaceId: wsA._id.toString(),
        category: 'general',
        filename: 'payload.exe',
        buffer: Buffer.from('MZ'),
        mimeType: 'application/x-msdownload',
      }),
      /DISALLOWED_MIME_TYPE/
    );

    await assert.rejects(
      () => ObjectStorageService.saveObject({
        workspaceId: wsA._id.toString(),
        category: 'logos',
        filename: 'big.png',
        buffer: Buffer.alloc(1024),
        mimeType: 'image/png',
        maxSizeBytes: 128,
      }),
      /FILE_TOO_LARGE/
    );
  });

  it('4. Express /api/assets upload, tenant streaming, cross-tenant IDOR protection & delete cleanup', async () => {
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const form = new FormData();
    form.append('category', 'logos');
    form.append('file', new Blob([pngBytes], { type: 'image/png' }), 'brand-logo.png');

    const upRes = await fetch(`${baseUrl}/api/assets/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'x-workspace-id': wsA._id.toString(),
      },
      body: form,
    });
    assert.equal(upRes.status, 201);
    const upJson = await upRes.json();
    assert.equal(upJson.success, true);
    assert.ok(upJson.assetId);
    assert.ok(upJson.key.startsWith(`workspaces/${wsA._id.toString()}/logos/`));
    createdStorageKeys.push(upJson.key);

    // Verify Workspace.logo updated cleanly
    const refreshedWs = await Workspace.findById(wsA._id).lean();
    assert.equal(refreshedWs.logo, `/api/assets/${upJson.assetId}`);

    // Tenant A can stream by ID and by object key
    const getByIdA = await fetch(`${baseUrl}/api/assets/${upJson.assetId}`, {
      headers: { Authorization: `Bearer ${tokenA}`, 'x-workspace-id': wsA._id.toString() },
    });
    assert.equal(getByIdA.status, 200);
    assert.equal(Buffer.from(await getByIdA.arrayBuffer()).equals(pngBytes), true);

    const getByKeyA = await fetch(`${baseUrl}/api/assets/object/${upJson.key}`, {
      headers: { Authorization: `Bearer ${tokenA}`, 'x-workspace-id': wsA._id.toString() },
    });
    assert.equal(getByKeyA.status, 200);

    // Tenant B gets uniform 404 across ID, object key, and DELETE
    const getIdB = await fetch(`${baseUrl}/api/assets/${upJson.assetId}`, {
      headers: { Authorization: `Bearer ${tokenB}`, 'x-workspace-id': wsB._id.toString() },
    });
    assert.equal(getIdB.status, 404);

    const getObjB = await fetch(`${baseUrl}/api/assets/object/${upJson.key}`, {
      headers: { Authorization: `Bearer ${tokenB}`, 'x-workspace-id': wsB._id.toString() },
    });
    assert.equal(getObjB.status, 404);

    const delB = await fetch(`${baseUrl}/api/assets/${upJson.assetId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}`, 'x-workspace-id': wsB._id.toString() },
    });
    assert.equal(delB.status, 404);

    // Tenant A deletes asset permanently -> DB & storage cleaned
    const delA = await fetch(`${baseUrl}/api/assets/${upJson.assetId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}`, 'x-workspace-id': wsA._id.toString() },
    });
    assert.equal(delA.status, 200);
    const delJson = await delA.json();
    assert.equal(delJson.deleted, true);
    assert.equal(delJson.storageDeleted, true);

    const afterDelGet = await fetch(`${baseUrl}/api/assets/${upJson.assetId}`, {
      headers: { Authorization: `Bearer ${tokenA}`, 'x-workspace-id': wsA._id.toString() },
    });
    assert.equal(afterDelGet.status, 404);
  });

  it('5. Production envValidator fails closed without exposing raw secret values', () => {
    const sentinelJwt = 'super_weak_secret_value_should_never_leak_999';
    assert.throws(
      () => validateEnvironment({
        NODE_ENV: 'production',
        MONGO_URI: 'mongodb+srv://u:p@cluster.mongodb.net/vyuhox',
        JWT_SECRET: 'short',
        LLM_CONFIG_ENCRYPTION_KEY: 'vyuhox_llm_master_encryption_key_2026_aes256gcm!',
        CORS_ORIGINS: '*',
      }),
      (err) => {
        assert.match(err.message, /JWT_SECRET/);
        assert.match(err.message, /LLM_CONFIG_ENCRYPTION_KEY/);
        assert.match(err.message, /CORS_ORIGINS/);
        assert.ok(!err.message.includes('mongodb+srv://u:p@'));
        assert.ok(!err.message.includes('vyuhox_llm_master_encryption_key_2026_aes256gcm!'));
        return true;
      }
    );

    const prodValid = validateEnvironment({
      NODE_ENV: 'production',
      MONGO_URI: 'mongodb+srv://appuser:strongpass@cluster0.mongodb.net/vyuhox',
      JWT_SECRET: sentinelJwt + '_extra_length_for_high_entropy_check_123456',
      LLM_CONFIG_ENCRYPTION_KEY: '9f8e7d6c5b4a39281706f5e4d3c2b1a09f8e7d6c5b4a3928',
      CORS_ORIGINS: 'https://vyuhox.com, https://www.vyuhox.com/',
      R2_ACCOUNT_ID: 'r2acc',
      R2_ACCESS_KEY_ID: 'r2key',
      R2_SECRET_ACCESS_KEY: 'r2sec',
      R2_BUCKET_NAME: 'vyuhox-media',
      R2_PUBLIC_URL: 'https://cdn.vyuhox.com',
    });
    assert.equal(prodValid.valid, true);
    assert.equal(prodValid.storageProvider, 'r2');
    assert.deepEqual(prodValid.corsOrigins, ['https://vyuhox.com', 'https://www.vyuhox.com']);
  });

  it('6. Security headers, strict CORS allowlist, /api/health & /api/ready probes', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(healthRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(healthRes.headers.get('permissions-policy'));
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'healthy');
    assert.equal(healthJson.dbState, 'connected');
    assert.ok(['local', 'r2'].includes(healthJson.storageProvider));

    const readyUp = await fetch(`${baseUrl}/api/ready`);
    assert.equal(readyUp.status, 200);
    const readyUpJson = await readyUp.json();
    assert.equal(readyUpJson.ready, true);

    const readyDown = await fetch(`${baseUrl}/api/ready`, { headers: { 'x-test-db-state': '0' } });
    assert.equal(readyDown.status, 503);

    // Allowed origin in prod
    const corsOk = await fetch(`${baseUrl}/api/cors-check`, {
      headers: { Origin: 'https://vyuhox.com' },
    });
    assert.equal(corsOk.status, 200);
    assert.equal(corsOk.headers.get('access-control-allow-origin'), 'https://vyuhox.com');

    // Disallowed origin in prod
    const corsDenied = await fetch(`${baseUrl}/api/cors-check`, {
      headers: { Origin: 'https://malicious.attacker.test' },
    });
    assert.equal(corsDenied.status, 403);
    assert.equal(corsDenied.headers.get('access-control-allow-origin'), null);

    // Server-to-server call with no Origin allowed cleanly
    const noOriginOk = await fetch(`${baseUrl}/api/cors-check`);
    assert.equal(noOriginOk.status, 200);
  });

  it('7. Split-domain runtimeConfig (VITE_API_URL) & zero localhost:5000 in client/src/', () => {
    const prodCfg = buildRuntimeConfig('https://api.vyuhox.com///');
    assert.equal(prodCfg.API_BASE_URL, 'https://api.vyuhox.com');
    assert.equal(prodCfg.SOCKET_BASE_URL, 'https://api.vyuhox.com');
    assert.equal(prodCfg.API_PREFIX, 'https://api.vyuhox.com/api');
    assert.equal(resolveApiUrl('/api/auth/me', prodCfg.API_BASE_URL), 'https://api.vyuhox.com/api/auth/me');
    assert.equal(resolveApiUrl('https://cdn.vyuhox.com/a.png', prodCfg.API_BASE_URL), 'https://cdn.vyuhox.com/a.png');
    assert.equal(getSocketEndpoint(prodCfg.SOCKET_BASE_URL), 'https://api.vyuhox.com');

    const devCfg = buildRuntimeConfig('');
    assert.equal(devCfg.API_BASE_URL, '');
    assert.equal(devCfg.API_PREFIX, '/api');
    assert.equal(resolveApiUrl('/api/auth/me', devCfg.API_BASE_URL), '/api/auth/me');
    assert.equal(getSocketEndpoint(devCfg.SOCKET_BASE_URL), '/');
    const sockOpts = getSocketOptions('tok123');
    assert.deepEqual(sockOpts.transports, ['websocket', 'polling']);
    assert.equal(sockOpts.withCredentials, true);

    const srcRoot = path.resolve(process.cwd(), 'client', 'src');
    const scanDir = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) scanDir(full);
        else if (/\.(js|jsx)$/.test(entry.name)) {
          const content = fs.readFileSync(full, 'utf8');
          assert.equal(/localhost:5000|127\.0\.0\.1:5000/.test(content), false, `Found hardcoded backend URL in ${full}`);
        }
      }
    };
    scanDir(srcRoot);
  });

  it('8. Deployment packaging (Dockerfile, .dockerignore, client/vercel.json, .env.example) is valid', () => {
    const dockerfile = fs.readFileSync(path.resolve(process.cwd(), 'Dockerfile'), 'utf8');
    assert.match(dockerfile, /USER node/);
    assert.match(dockerfile, /npm ci --omit=dev/);
    assert.match(dockerfile, /EXPOSE 5000/);
    assert.match(dockerfile, /HEALTHCHECK[\s\S]*\/api\/health/);

    const dockerignore = fs.readFileSync(path.resolve(process.cwd(), '.dockerignore'), 'utf8');
    assert.match(dockerignore, /^\.env$/m);
    assert.match(dockerignore, /^node_modules$/m);
    assert.match(dockerignore, /^\.git$/m);

    const vercelRaw = fs.readFileSync(path.resolve(process.cwd(), 'client', 'vercel.json'), 'utf8');
    const vercelCfg = JSON.parse(vercelRaw);
    assert.ok(Array.isArray(vercelCfg.rewrites) && vercelCfg.rewrites.length >= 1);
    assert.ok(
      vercelCfg.headers?.some((h) => h.source === '/assets/(.*)' && JSON.stringify(h.headers).includes('immutable'))
    );

    const envExample = fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf8');
    for (const key of ['MONGO_URI', 'JWT_SECRET', 'LLM_CONFIG_ENCRYPTION_KEY', 'CORS_ORIGINS', 'R2_ACCOUNT_ID', 'VITE_API_URL']) {
      assert.ok(envExample.includes(`${key}=`), `Missing ${key} in .env.example`);
    }
    assert.equal(envExample.includes('vyuhox_llm_master_encryption_key_2026_aes256gcm!'), false);
    assert.equal(/AIzaSy|sk-live|rk_live|mongodb\+srv:\/\/[^<]+:[^<]+@/.test(envExample), false);
  });
});
