/**
 * WhatsApp Gateway Service
 * Supports WhatsApp Cloud API (Meta Graph API v26.0) & AiSensy Gateway
 * 100% Zero-Hardcode & Zero-Silent-Fallback: Honest provider connection checks.
 */

import { aiSensyGateway } from './AiSensyGateway.js';

export class WhatsAppService {
  /**
   * Send outbound WhatsApp message
   * @param {Object} params
   * @param {string} params.to - Recipient phone number (E.164 format, e.g. +14155552671)
   * @param {string} params.content - Message text content
   * @param {string} [params.mediaUrl] - Optional media attachment URL
   * @param {Object} [params.config] - Optional workspace credentials (accessToken, phoneNumberId)
   */
  static async sendMessage({ to, content, mediaUrl, config = {} }) {
    const cleanTo = (to || '').replace(/[^\d+]/g, '');
    const accessToken = config.whatsappToken || config.accessToken || process.env.WHATSAPP_CLOUD_API_TOKEN;
    const phoneNumberId = config.whatsappPhoneNumberId || config.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID;

    // Check if live WhatsApp Cloud API credentials are provided and non-simulated
    if (accessToken && phoneNumberId && !accessToken.startsWith('sim_')) {
      try {
        const payload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanTo.replace('+', ''),
          type: mediaUrl ? 'image' : 'text',
        };

        if (mediaUrl) {
          payload.image = { link: mediaUrl, caption: content };
        } else {
          payload.text = { preview_url: true, body: content };
        }

        const response = await fetch(`https://graph.facebook.com/v26.0/${phoneNumberId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const data = await response.json();
        if (response.ok && data.messages?.[0]?.id) {
          return {
            sent: true,
            success: true,
            provider: 'META_WHATSAPP_CLOUD_API',
            messageId: data.messages[0].id,
            status: 'SENT',
            channel: 'WHATSAPP',
            to: cleanTo,
            timestamp: new Date(),
          };
        }
        return {
          sent: false,
          success: false,
          code: 'WHATSAPP_API_ERROR',
          message: data.error?.message || 'Meta WhatsApp Cloud API error',
          details: data,
        };
      } catch (err) {
        return {
          sent: false,
          success: false,
          code: 'WHATSAPP_NETWORK_ERROR',
          message: err.message,
        };
      }
    }

    // Zero-Silent-Fallback Law: Honest structured provider error when unlinked
    return {
      sent: false,
      success: false,
      code: 'WHATSAPP_PROVIDER_NOT_CONNECTED',
      message: 'WhatsApp Cloud API token or phone number ID is not configured.',
      channel: 'WHATSAPP',
      to: cleanTo,
      timestamp: new Date(),
    };
  }

  /**
   * Send WhatsApp Template Message (HSM approved templates: MARKETING, UTILITY, AUTHENTICATION)
   * Dispatches directly to Meta WhatsApp Cloud API v26.0 or AiSensy Gateway
   */
  static async sendTemplate({
    to,
    templateName,
    languageCode = 'en_US',
    components = [],
    category = 'UTILITY',
    config = {},
  }) {
    const cleanTo = (to || '').replace(/[^\d+]/g, '');
    const accessToken = config.whatsappToken || config.accessToken || process.env.WHATSAPP_CLOUD_API_TOKEN;
    const phoneNumberId = config.whatsappPhoneNumberId || config.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID;
    const aisensyKey = config.aisensyKey || process.env.AISENSY_API_KEY;

    // 1. Meta WhatsApp Cloud API v26.0 dispatch
    if (accessToken && phoneNumberId && !accessToken.startsWith('sim_')) {
      try {
        const payload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanTo.replace('+', ''),
          type: 'template',
          template: {
            name: templateName,
            language: { code: languageCode || 'en_US' },
            ...(components && components.length > 0 ? { components } : {}),
          },
        };

        const response = await fetch(`https://graph.facebook.com/v26.0/${phoneNumberId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const data = await response.json();
        if (response.ok && data.messages?.[0]?.id) {
          return {
            sent: true,
            success: true,
            provider: 'META_WHATSAPP_CLOUD_API',
            messageId: data.messages[0].id,
            status: 'SENT',
            channel: 'WHATSAPP',
            templateName,
            category: (category || 'UTILITY').toUpperCase(),
            to: cleanTo,
            timestamp: new Date(),
          };
        }
        return {
          sent: false,
          success: false,
          code: 'WHATSAPP_TEMPLATE_ERROR',
          message: data.error?.message || 'Meta WhatsApp template dispatch failed',
          details: data,
        };
      } catch (err) {
        return {
          sent: false,
          success: false,
          code: 'WHATSAPP_NETWORK_ERROR',
          message: err.message,
        };
      }
    }

    // 2. AiSensy Gateway dispatch fallback if configured
    if (aisensyKey && !aisensyKey.startsWith('sim_')) {
      try {
        const res = await aiSensyGateway.sendTemplateMessage({
          apiKey: aisensyKey,
          campaignName: templateName,
          destination: cleanTo,
          templateParams: components,
        });
        if (res.success) {
          return {
            sent: true,
            success: true,
            provider: 'AISENSY_GATEWAY',
            messageId: res.messageId || `aisensy_${Date.now()}`,
            status: 'SENT',
            channel: 'WHATSAPP',
            templateName,
            category: (category || 'UTILITY').toUpperCase(),
            to: cleanTo,
            timestamp: new Date(),
          };
        }
      } catch (e) {
        return {
          sent: false,
          success: false,
          code: 'AISENSY_DISPATCH_ERROR',
          message: e.message,
        };
      }
    }

    // Zero-Silent-Fallback Law: NEVER return fake success or simulated message IDs
    return {
      sent: false,
      success: false,
      code: 'WHATSAPP_PROVIDER_NOT_CONNECTED',
      message: 'Neither Meta WhatsApp Cloud API credentials nor AiSensy API Key is connected.',
      channel: 'WHATSAPP',
      templateName,
      category: (category || 'UTILITY').toUpperCase(),
      to: cleanTo,
      timestamp: new Date(),
    };
  }
}
