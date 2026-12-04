/**
 * CanvaConnectService.js
 * Official Canva Connect REST API v1 Client & Brand Template Autofill Orchestrator (WP-05.5A)
 * 
 * Features:
 * 1. Checks configured credentials via MediaConfigService (client ID, client secret, access token).
 * 2. Unconfigured states honestly return { configured: false, status: 'AWAITING_CANVA_OAUTH' }.
 * 3. Lists Brand Templates, inspects dataset fields, autofills copy + images, and exports PNG/PDF.
 * 4. Downloads exported designs and persists immediately into durable WorkspaceAsset storage.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { MediaConfigService } from '../ai/MediaConfigService.js';
import { WorkspaceAsset } from '../../models/WorkspaceAsset.js';
import { ObjectStorageService } from '../storage/ObjectStorageService.js';

export class CanvaConnectService {
  static testDriver = null;

  static setTestDriver(driver) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Test driver is strictly prohibited in production.');
    }
    this.testDriver = driver;
  }

  static clearTestDriver() {
    this.testDriver = null;
  }

  /**
   * Resolve active Canva credentials
   */
  static async getCredentials() {
    if (this.testDriver?.credentials) {
      return this.testDriver.credentials;
    }
    const active = await MediaConfigService.getActiveConfig();
    return active.providers?.canva || { isConfigured: false };
  }

  /**
   * Lists brand templates available in the connected Canva team
   */
  static async listBrandTemplates(workspaceId) {
    if (this.testDriver?.listBrandTemplates) {
      const items = await this.testDriver.listBrandTemplates(workspaceId);
      return Array.isArray(items) ? { templates: items, configured: true, status: 'CONNECTED' } : items;
    }

    const creds = await this.getCredentials();
    if (!creds.isConfigured || !creds.enabled) {
      return {
        configured: false,
        status: 'AWAITING_CANVA_OAUTH',
        templates: [],
        message: 'Canva Connect API credentials not configured in Super Admin Media AI Vault.',
      };
    }

    try {
      const token = creds.accessToken;
      if (!token) {
        return {
          configured: false,
          status: 'AWAITING_CANVA_OAUTH',
          templates: [],
          message: 'Canva access token missing. Please complete OAuth authorization.',
        };
      }

      const res = await fetch('https://api.canva.com/rest/v1/brand-templates', {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return {
          configured: true,
          status: 'CANVA_API_ERROR',
          templates: creds.brandTemplates || [],
          error: err.message || `HTTP ${res.status}`,
        };
      }

      const data = await res.json();
      return {
        configured: true,
        status: 'CONNECTED',
        templates: data.items || creds.brandTemplates || [],
      };
    } catch (err) {
      return {
        configured: true,
        status: 'CANVA_NETWORK_ERROR',
        templates: creds.brandTemplates || [],
        error: err.message,
      };
    }
  }

  /**
   * Autofills a Brand Template with LLM-generated copy + WorkspaceAsset images and persists the export
   */
  static async autofillBrandTemplate({
    workspaceId,
    templateId,
    title = 'VYUHOX Dynamic Creative',
    data = {},
    exportFormat = 'png',
  }) {
    if (!workspaceId) throw new Error('workspaceId is required for Canva autofill.');
    if (!templateId) throw new Error('templateId is required for Canva autofill.');

    const driverMethod = this.testDriver?.autofillBrandTemplate || this.testDriver?.autofillAndExport;
    if (driverMethod) {
      const res = await driverMethod.call(this.testDriver, {
        workspaceId,
        templateId,
        title,
        data,
        exportFormat,
        fieldValues: data,
      });
      if (res && res._id) {
        return { success: true, liveMedia: true, asset: res };
      }
      return res;
    }

    const creds = await this.getCredentials();
    if (!creds.isConfigured || !creds.enabled) {
      return {
        success: false,
        code: 'AWAITING_CANVA_OAUTH',
        message: 'Canva Connect API credentials not configured.',
      };
    }

    const token = creds.accessToken;
    if (!token) {
      return {
        success: false,
        code: 'AWAITING_CANVA_OAUTH',
        message: 'Canva access token missing.',
      };
    }

    try {
      // 1. Submit autofill job
      const autofillRes = await fetch('https://api.canva.com/rest/v1/autofills', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          brand_template_id: templateId,
          title,
          data,
        }),
      });

      if (!autofillRes.ok) {
        const err = await autofillRes.json().catch(() => ({}));
        throw new Error(err.message || `Canva Autofill failed with HTTP ${autofillRes.status}`);
      }

      const autofillData = await autofillRes.json();
      const jobId = autofillData.job?.id;
      let designId = autofillData.job?.result?.design?.id;

      // Poll autofill job if still in_progress
      if (!designId && jobId) {
        let attempts = 0;
        while (!designId && attempts < 15) {
          await new Promise((r) => setTimeout(r, 1500));
          attempts++;
          const pollRes = await fetch(`https://api.canva.com/rest/v1/autofills/${jobId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (pollRes.ok) {
            const pollData = await pollRes.json();
            if (pollData.job?.status === 'success') {
              designId = pollData.job?.result?.design?.id;
              break;
            } else if (pollData.job?.status === 'failed') {
              throw new Error(pollData.job?.error?.message || 'Canva autofill job failed.');
            }
          }
        }
      }

      if (!designId) {
        throw new Error('Canva autofill completed without returning a design ID.');
      }

      // 2. Export design to PNG
      const exportRes = await fetch(`https://api.canva.com/rest/v1/exports`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          design_id: designId,
          format: { type: exportFormat },
        }),
      });

      if (!exportRes.ok) {
        const err = await exportRes.json().catch(() => ({}));
        throw new Error(err.message || `Canva export failed with HTTP ${exportRes.status}`);
      }

      const exportData = await exportRes.json();
      const exportJobId = exportData.job?.id;
      let downloadUrls = exportData.job?.result?.urls;

      if (!downloadUrls && exportJobId) {
        let attempts = 0;
        while (!downloadUrls && attempts < 15) {
          await new Promise((r) => setTimeout(r, 1500));
          attempts++;
          const pollExp = await fetch(`https://api.canva.com/rest/v1/exports/${exportJobId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (pollExp.ok) {
            const expJson = await pollExp.json();
            if (expJson.job?.status === 'success') {
              downloadUrls = expJson.job?.result?.urls;
              break;
            } else if (expJson.job?.status === 'failed') {
              throw new Error(expJson.job?.error?.message || 'Canva export job failed.');
            }
          }
        }
      }

      const finalUrl = downloadUrls?.[0];
      if (!finalUrl) {
        throw new Error('No downloadable URL returned by Canva export.');
      }

      // 3. Download bytes and persist into durable WorkspaceAsset
      const fileRes = await fetch(finalUrl);
      if (!fileRes.ok) throw new Error('Failed to download exported asset bytes from Canva.');
      const buffer = Buffer.from(await fileRes.arrayBuffer());

      const ext = exportFormat === 'pdf' ? 'pdf' : 'png';
      const mime = exportFormat === 'pdf' ? 'application/pdf' : 'image/png';
      const filename = `canva_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const stored = await ObjectStorageService.saveObject({
        workspaceId,
        category: ext === 'pdf' ? 'brochures' : 'images',
        filename,
        buffer,
        mimeType: mime,
      });

      const asset = await WorkspaceAsset.create({
        workspaceId,
        url: stored.provider === 'r2' ? stored.url : `/api/assets/pending_${Date.now()}`,
        filename: path.basename(stored.key),
        originalName: `${title}.${ext}`,
        mimeType: stored.mimeType,
        size: stored.size,
        assetType: 'AD_CREATIVE',
        status: 'PRIVATE',
        storagePath: stored.key,
        storageKey: stored.key,
        storageProvider: stored.provider,
        providerUsed: 'canva',
        modelUsed: 'canva-connect-v1',
        mediaTaskType: 'imageAdPoster',
        generationPrompt: JSON.stringify(data),
        durabilityStatus: 'PERSISTED',
        userAuthorized: true,
      });
      if (stored.provider !== 'r2') {
        asset.url = `/api/assets/${asset._id}`;
        await asset.save();
      }

      return {
        success: true,
        liveMedia: true,
        provider: 'canva',
        model: 'canva-connect-v1',
        designId,
        asset,
        url: asset.url,
      };
    } catch (err) {
      console.error('[CanvaConnectService] Autofill error:', err.message);
      return {
        success: false,
        code: 'CANVA_EXECUTION_FAILED',
        error: err.message,
      };
    }
  }
}

export default CanvaConnectService;
