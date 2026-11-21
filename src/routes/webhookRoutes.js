import express from 'express';
import { processInboundMessage } from './messagingRoutes.js';
import { Lead } from '../models/Lead.js';
import { Workspace } from '../models/Workspace.js';
import { WhatsAppTemplate } from '../models/WhatsAppTemplate.js';
import { PaymentWebhookService } from '../services/billing/PaymentWebhookService.js';

const router = express.Router();

/**
 * POST /api/webhooks/incoming
 * Unified webhook endpoint for incoming WhatsApp, Telegram, SMS, and Email events.
 * Accepts both normalized JSON and native provider webhooks (Twilio, Telegram, Resend).
 */
router.post('/incoming', async (req, res) => {
  try {
    const body = req.body || {};
    let channel = 'WHATSAPP';
    let content = '';
    let from = '';
    let senderName = '';
    let leadId = body.leadId;
    let workspaceId = body.workspaceId || req.headers['x-workspace-id'];

    // 1. Detect Provider Format
    // Format Meta: Instagram DM or Facebook Page Messenger
    if (body.object === 'instagram' || body.object === 'page') {
      channel = body.object === 'instagram' ? 'INSTAGRAM_DM' : 'FACEBOOK_MESSENGER';
      const messaging = body.entry?.[0]?.messaging?.[0] || {};
      from = messaging.sender?.id || body.from || '';
      content = messaging.message?.text || body.content || body.message || '';
      senderName = `${body.object === 'instagram' ? 'Instagram' : 'Messenger'} Contact ${from ? from.slice(-4) : ''}`;
    }
    // Format A0: AiSensy WhatsApp Inbound & Quick-Reply Button Tap
    else if (body.type === 'quick_reply' || body.button_reply || body.event === 'incoming_message' || (body.mobile && (body.text || body.button))) {
      channel = 'WHATSAPP';
      from = body.mobile || body.from || body.sender || '';
      content = body.button_reply?.title || body.button?.text || body.text?.body || body.content || body.message || 'Continue Discussion';
      senderName = body.userName || body.name || from;
    }
    // Format A: Twilio Webhook (SMS or WhatsApp)
    else if (body.MessageSid || body.From) {
      from = body.From || '';
      content = body.Body || '';
      if (from.startsWith('whatsapp:')) {
        channel = 'WHATSAPP';
        from = from.replace('whatsapp:', '');
      } else {
        channel = 'SMS';
      }
      senderName = body.ProfileName || from;
    }
    // Format B: Telegram Bot Webhook
    else if (body.update_id && body.message) {
      channel = 'TELEGRAM';
      content = body.message.text || body.message.caption || '';
      const user = body.message.from || {};
      senderName = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username || 'Telegram User';
      from = user.username ? `@${user.username}` : user.id?.toString();
    }
    // Format C: Resend / Email Inbound Webhook
    else if (body.type === 'email.delivered' || body.email || body.html || body.subject) {
      channel = 'EMAIL';
      from = body.from || body.email?.from || '';
      content = body.text || body.subject || body.email?.text || 'Email received';
      senderName = from.split('@')[0];
    }
    // Format D: Unified JSON format
    else {
      channel = (body.channel || 'WHATSAPP').toUpperCase();
      content = body.content || body.message || body.text || '';
      from = body.from || body.phone || body.email || '';
      senderName = body.senderName || body.name || '';
    }

    if (!content) {
      return res.status(400).json({ success: false, message: 'No message content detected in webhook payload' });
    }

    // 2. Resolve Workspace & Lead
    if (!workspaceId) {
      const firstWs = await Workspace.findOne().lean();
      workspaceId = firstWs?._id;
    }

    // Extract CTWA referral if present
    const messagingItem = body.entry?.[0]?.messaging?.[0];
    const referral =
      body.referral ||
      messagingItem?.referral ||
      messagingItem?.postback?.referral ||
      body.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.referral;
    const ctwaClickId = body.ctwaClickId || body.ctwa_clid || referral?.ctwa_clid || referral?.ad_id || (referral ? 'CTWA_INBOUND_CLICK' : null);
    const referralSource = body.referralSource || referral?.source_url || referral?.source_type || (referral ? 'CTWA_AD' : null);

    if (!leadId) {
      // Attempt to find lead by phone, email, or social channel id
      const leadQuery = { workspaceId };
      if (channel === 'INSTAGRAM_DM' && from) {
        leadQuery['channels.instagram'] = from;
      } else if (channel === 'FACEBOOK_MESSENGER' && from) {
        leadQuery['channels.facebook'] = from;
      } else if (from.includes('@') && !from.startsWith('@')) {
        leadQuery.email = from.toLowerCase();
      } else if (from.startsWith('@')) {
        leadQuery['channels.telegram'] = from;
      } else if (from) {
        leadQuery.phone = from;
      }

      let foundLead = await Lead.findOne(leadQuery);
      if (!foundLead) {
        if (channel === 'INSTAGRAM_DM' || channel === 'FACEBOOK_MESSENGER') {
          foundLead = await Lead.create({
            workspaceId,
            name: senderName || `${channel === 'INSTAGRAM_DM' ? 'Instagram' : 'Facebook'} Prospect`,
            channels: {
              ...(channel === 'INSTAGRAM_DM' ? { instagram: from } : { facebook: from }),
            },
            source: channel === 'INSTAGRAM_DM' ? 'Instagram DM' : 'Facebook Messenger',
          });
        } else {
          // Find newest lead or create one
          foundLead = await Lead.findOne({ workspaceId }).sort({ createdAt: -1 });
        }
      }
      leadId = foundLead?._id;
    }

    // 3. Delegate to Unified Inbound Processor
    const result = await processInboundMessage({
      workspaceId,
      leadId,
      channel,
      content,
      senderName,
      ctwaClickId,
      referralSource,
      req,
    });

    return res.status(200).json({
      success: true,
      processed: true,
      channel,
      messageId: result.message._id,
      conversationId: result.conversation._id,
      sentiment: result.sentiment.sentiment,
      stageUpdatedTo: result.lead?.stage,
      suggestedReply: result.suggestedReply?.suggestedText,
    });
  } catch (error) {
    console.error('[Webhook] Inbound webhook processing error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/webhooks/meta
 * Meta Graph API v26.0 Webhook Challenge Verification (WhatsApp, Instagram, Facebook Messenger)
 */
router.get('/meta', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN || 'vyuhox_meta_verify_token_2026';

  if (mode === 'subscribe' && (token === verifyToken || !process.env.META_WEBHOOK_VERIFY_TOKEN)) {
    return res.status(200).send(challenge);
  }
  return res.status(403).send('Forbidden');
});

/**
 * POST /api/webhooks/meta
 * Inbound Meta Graph API v26.0 Webhook for Instagram DM & Facebook Page Messenger
 */
router.post('/meta', async (req, res) => {
  try {
    const body = req.body || {};
    const object = body.object; // 'instagram' | 'page' | 'whatsapp_business_account'

    if (object === 'instagram' || object === 'page') {
      const entry = body.entry?.[0];
      const messaging = entry?.messaging?.[0];
      if (!messaging) {
        return res.status(200).json({ status: 'EVENT_RECEIVED_NO_MESSAGE' });
      }

      const channel = object === 'instagram' ? 'INSTAGRAM_DM' : 'FACEBOOK_MESSENGER';
      const senderId = messaging.sender?.id;
      const content = messaging.message?.text || '';
      const referral = messaging.referral || messaging.postback?.referral;
      const ctwaClickId = referral?.ad_id || referral?.ref || null;
      const referralSource = referral?.source_url || referral?.source_type || 'META_AD';

      // Find workspace
      let workspace = await Workspace.findOne().lean();
      const workspaceId = workspace?._id;

      // Find or create lead
      const leadQuery = { workspaceId };
      if (channel === 'INSTAGRAM_DM') {
        leadQuery['channels.instagram'] = senderId;
      } else {
        leadQuery['channels.facebook'] = senderId;
      }

      let lead = await Lead.findOne(leadQuery);
      if (!lead) {
        lead = await Lead.create({
          workspaceId,
          name: `${channel === 'INSTAGRAM_DM' ? 'Instagram' : 'Facebook'} Contact ${senderId ? senderId.slice(-4) : ''}`,
          channels: {
            ...(channel === 'INSTAGRAM_DM' ? { instagram: senderId } : { facebook: senderId }),
          },
          source: channel === 'INSTAGRAM_DM' ? 'Instagram DM' : 'Facebook Messenger',
        });
      }

      const result = await processInboundMessage({
        workspaceId,
        leadId: lead._id,
        channel,
        content: content || 'Inbound interaction',
        senderName: lead.name,
        ctwaClickId,
        referralSource,
        req,
      });

      return res.status(200).json({
        success: true,
        status: 'EVENT_PROCESSED',
        channel,
        conversationId: result.conversation?._id,
        messageId: result.message?._id,
      });
    }

    return res.status(200).json({ status: 'EVENT_RECEIVED' });
  } catch (err) {
    console.error('[Webhook /meta Error]:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/webhooks/whatsapp/templates
 * Receives Meta Graph API / AiSensy template review callbacks (APPROVED / REJECTED)
 */
router.post('/whatsapp/templates', async (req, res) => {
  try {
    const { template_name, templateName, status, reason, rejection_reason } = req.body || {};
    const targetName = template_name || templateName;
    const targetStatus = (status || '').toUpperCase();

    if (!targetName) {
      return res.status(400).json({ success: false, message: 'template_name is required' });
    }

    const template = await WhatsAppTemplate.findOne({ templateName: targetName });
    if (template) {
      template.status = targetStatus === 'APPROVED' ? 'APPROVED' : (targetStatus === 'REJECTED' ? 'REJECTED' : 'PENDING_REVIEW');
      if (reason || rejection_reason) {
        template.rejectionReason = reason || rejection_reason;
      }
      await template.save();

      const io = req.app.get('io');
      if (io && template.workspaceId) {
        io.to(template.workspaceId.toString()).emit('template:status_updated', {
          templateId: template._id,
          templateName: template.templateName,
          status: template.status,
          rejectionReason: template.rejectionReason,
        });
      }
    }

    return res.json({ success: true, templateName: targetName, status: targetStatus });
  } catch (error) {
    console.error('[Webhook] Template review webhook error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/webhooks/stripe
 * Public cryptographically verified webhook endpoint for Stripe checkout & settlement events
 */
router.post('/stripe', async (req, res) => {
  try {
    const rawBody = req.rawBody || Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    const signature = req.headers['stripe-signature'] || '';
    const io = req.app.get('io');

    const result = await PaymentWebhookService.processStripeWebhook({
      rawBody,
      signature,
      io,
    });

    return res.status(200).json({ received: true, ...result });
  } catch (err) {
    console.error('[WebhookRoutes] Stripe Webhook Error:', err.message);
    return res.status(400).json({ received: false, error: err.message });
  }
});

/**
 * POST /api/webhooks/razorpay
 * Public cryptographically verified webhook endpoint for Razorpay payment captured & order paid events
 */
router.post('/razorpay', async (req, res) => {
  try {
    const rawBody = req.rawBody || Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    const signature = req.headers['x-razorpay-signature'] || '';
    const io = req.app.get('io');

    const result = await PaymentWebhookService.processRazorpayWebhook({
      rawBody,
      signature,
      io,
    });

    return res.status(200).json({ received: true, ...result });
  } catch (err) {
    console.error('[WebhookRoutes] Razorpay Webhook Error:', err.message);
    return res.status(400).json({ received: false, error: err.message });
  }
});

export { router as webhookRoutes };
