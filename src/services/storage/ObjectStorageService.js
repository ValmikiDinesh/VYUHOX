import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-msvideo',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/webm',
  'application/pdf',
  'text/plain',
  'application/json',
]);

const DEFAULT_MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB

/**
 * ObjectStorageService
 * Host-agnostic Cloudflare R2 object storage with automatic local disk fallback.
 *
 * Enforces:
 * - Strict tenant-scoped object keys: `workspaces/${workspaceId}/${category}/${uuid}-${safeFilename}`
 * - Path traversal prevention (`../`, `..\\`, NUL byte rejection)
 * - Strict MIME allowlist and payload size validation
 */
export class ObjectStorageService {
  static _cachedClient = null;
  static _cachedClientSignature = null;

  static getR2Config(env = process.env) {
    const accountId = (env.R2_ACCOUNT_ID || '').trim();
    const accessKeyId = (env.R2_ACCESS_KEY_ID || '').trim();
    const secretAccessKey = (env.R2_SECRET_ACCESS_KEY || '').trim();
    const bucketName = (env.R2_BUCKET_NAME || env.R2_PRIVATE_BUCKET || '').trim();
    const publicUrl = (env.R2_PUBLIC_URL || env.R2_PUBLIC_DOMAIN || '').trim().replace(/\/+$/, '');

    return { accountId, accessKeyId, secretAccessKey, bucketName, publicUrl };
  }

  static isR2Configured(env = process.env) {
    const cfg = this.getR2Config(env);
    return Boolean(cfg.accountId && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucketName && cfg.publicUrl);
  }

  static getStorageProvider(env = process.env) {
    return this.isR2Configured(env) ? 'r2' : 'local';
  }

  static getLocalRoot(env = process.env) {
    return env.STORAGE_ROOT
      ? path.resolve(env.STORAGE_ROOT)
      : path.resolve(process.cwd(), 'storage');
  }

  static getS3Client(env = process.env) {
    const cfg = this.getR2Config(env);
    if (!cfg.accountId || !cfg.accessKeyId || !cfg.secretAccessKey) {
      throw new Error('Cloudflare R2 credentials are incomplete.');
    }

    const sig = `${cfg.accountId}:${cfg.accessKeyId}:${cfg.bucketName}`;
    if (this._cachedClient && this._cachedClientSignature === sig) {
      return this._cachedClient;
    }

    this._cachedClient = new S3Client({
      region: 'auto',
      endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
    this._cachedClientSignature = sig;
    return this._cachedClient;
  }

  static sanitizeWorkspaceId(workspaceId) {
    const raw = workspaceId ? String(workspaceId).trim() : '';
    if (!raw || raw.includes('..') || raw.includes('/') || raw.includes('\\') || raw.includes('\0')) {
      throw new Error('INVALID_WORKSPACE_ID: Unsafe or missing workspace identifier.');
    }
    if (!/^[a-zA-Z0-9_-]{2,64}$/.test(raw)) {
      throw new Error('INVALID_WORKSPACE_ID: Workspace identifier contains disallowed characters.');
    }
    return raw;
  }

  static sanitizeCategory(category = 'general') {
    const raw = String(category || 'general').trim().toLowerCase();
    if (!raw || raw.includes('..') || raw.includes('/') || raw.includes('\\') || raw.includes('\0')) {
      throw new Error('INVALID_CATEGORY: Unsafe object category.');
    }
    const clean = raw.replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    return clean || 'general';
  }

  static sanitizeFilename(filename) {
    if (!filename || typeof filename !== 'string') {
      throw new Error('INVALID_FILENAME: Filename is required.');
    }
    if (filename.includes('\0') || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      throw new Error('INVALID_FILENAME: Path traversal sequences are forbidden.');
    }
    const clean = filename.trim().replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
    if (!clean || clean === '.' || clean === '..' || clean.startsWith('.')) {
      throw new Error('INVALID_FILENAME: Filename invalid after sanitization.');
    }
    return clean.slice(0, 120);
  }

  static validateMimeAndSize(mimeType, sizeBytes, maxSizeBytes = DEFAULT_MAX_FILE_BYTES) {
    const normMime = (mimeType || '').split(';')[0].trim().toLowerCase();
    if (!normMime || !ALLOWED_MIME_TYPES.has(normMime)) {
      throw new Error(`DISALLOWED_MIME_TYPE: MIME type "${mimeType || 'unknown'}" is not permitted.`);
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      throw new Error('INVALID_FILE_SIZE: File payload cannot be empty.');
    }
    if (sizeBytes > maxSizeBytes) {
      throw new Error(`FILE_TOO_LARGE: Exceeds maximum allowed size of ${maxSizeBytes} bytes.`);
    }
    return normMime;
  }

  static buildObjectKey(workspaceId, category, filename) {
    const wsId = this.sanitizeWorkspaceId(workspaceId);
    const cat = this.sanitizeCategory(category);
    const safeFile = this.sanitizeFilename(filename);
    const uid = crypto.randomUUID();
    return `workspaces/${wsId}/${cat}/${uid}-${safeFile}`;
  }

  static validateObjectKey(key, expectedWorkspaceId = null) {
    if (!key || typeof key !== 'string' || key.includes('\0') || key.includes('..') || key.includes('\\')) {
      throw new Error('INVALID_OBJECT_KEY: Path traversal or illegal key syntax.');
    }
    const normalized = key.replace(/^\/+/, '');
    if (!/^workspaces\/[a-zA-Z0-9_-]{2,64}\/[a-z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(normalized)) {
      throw new Error('INVALID_OBJECT_KEY: Object key does not match strict tenant-scoped format.');
    }
    if (expectedWorkspaceId) {
      const wsId = this.sanitizeWorkspaceId(expectedWorkspaceId);
      if (!normalized.startsWith(`workspaces/${wsId}/`)) {
        throw new Error('FORBIDDEN_OBJECT_KEY: Object key belongs to another workspace.');
      }
    }
    return normalized;
  }

  /**
   * Persist object buffer/file to Cloudflare R2 (when configured) or local fallback storage.
   * Returns { url, key, provider: 'r2' | 'local', size, mimeType }.
   */
  static async saveObject({
    workspaceId,
    category = 'general',
    filename,
    buffer = null,
    filePath = null,
    mimeType,
    maxSizeBytes = DEFAULT_MAX_FILE_BYTES,
    s3Client = null,
    env = process.env,
    localAssetUrl = null,
  }) {
    let payloadBuffer = buffer;
    if (!payloadBuffer && filePath) {
      payloadBuffer = await fs.promises.readFile(filePath);
    }
    if (!Buffer.isBuffer(payloadBuffer)) {
      payloadBuffer = Buffer.from(payloadBuffer || '');
    }

    const size = payloadBuffer.length;
    const normMime = this.validateMimeAndSize(mimeType, size, maxSizeBytes);
    const key = this.buildObjectKey(workspaceId, category, filename);

    if (s3Client || this.isR2Configured(env)) {
      const cfg = this.getR2Config(env);
      const client = s3Client || this.getS3Client(env);
      const bucket = cfg.bucketName || 'vyuhox-media';
      const basePublicUrl = (cfg.publicUrl || `https://${bucket}.${cfg.accountId || 'r2'}.r2.dev`).replace(/\/+$/, '');

      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: payloadBuffer,
          ContentType: normMime,
          CacheControl: 'public, max-age=31536000, immutable',
        })
      );

      return {
        url: `${basePublicUrl}/${key}`,
        key,
        provider: 'r2',
        size,
        mimeType: normMime,
      };
    }

    // Automatic local disk fallback when R2 env vars are absent
    const localRoot = path.resolve(this.getLocalRoot(env), 'objects');
    const targetPath = path.resolve(localRoot, key);
    if (!targetPath.startsWith(localRoot + path.sep)) {
      throw new Error('INVALID_LOCAL_PATH: Path traversal prevented.');
    }

    await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.promises.writeFile(targetPath, payloadBuffer);

    return {
      url: localAssetUrl || `/api/assets/object/${encodeURIComponent(key)}`,
      key,
      provider: 'local',
      size,
      mimeType: normMime,
    };
  }

  /**
   * Read object stream cleanly from R2 or local disk fallback.
   */
  static async getObjectStream({ key, workspaceId = null, s3Client = null, env = process.env }) {
    const cleanKey = this.validateObjectKey(key, workspaceId);

    if (s3Client || this.isR2Configured(env)) {
      const cfg = this.getR2Config(env);
      const client = s3Client || this.getS3Client(env);
      const bucket = cfg.bucketName;
      const response = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: cleanKey,
        })
      );
      return {
        stream: response.Body,
        mimeType: response.ContentType || 'application/octet-stream',
        size: response.ContentLength,
        provider: 'r2',
      };
    }

    const localRoot = path.resolve(this.getLocalRoot(env), 'objects');
    const targetPath = path.resolve(localRoot, cleanKey);
    if (!targetPath.startsWith(localRoot + path.sep) || !fs.existsSync(targetPath)) {
      return null;
    }

    const stat = await fs.promises.stat(targetPath);
    return {
      stream: fs.createReadStream(targetPath),
      size: stat.size,
      filePath: targetPath,
      provider: 'local',
    };
  }

  /**
   * Delete object cleanly from R2 or local disk fallback.
   * Enforces tenant prefix verification when workspaceId is supplied.
   */
  static async deleteObject({ key, workspaceId = null, s3Client = null, env = process.env }) {
    const cleanKey = this.validateObjectKey(key, workspaceId);

    if (s3Client || this.isR2Configured(env)) {
      const cfg = this.getR2Config(env);
      const client = s3Client || this.getS3Client(env);
      const bucket = cfg.bucketName || 'vyuhox-media';
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: cleanKey,
        })
      );
      return { deleted: true, provider: 'r2', key: cleanKey };
    }

    const localRoot = path.resolve(this.getLocalRoot(env), 'objects');
    const targetPath = path.resolve(localRoot, cleanKey);
    if (!targetPath.startsWith(localRoot + path.sep)) {
      throw new Error('INVALID_LOCAL_PATH: Traversal blocked.');
    }

    if (fs.existsSync(targetPath)) {
      await fs.promises.unlink(targetPath);
      return { deleted: true, provider: 'local', key: cleanKey };
    }

    return { deleted: false, provider: 'local', key: cleanKey };
  }
}

export default ObjectStorageService;
