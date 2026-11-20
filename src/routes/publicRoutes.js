/**
 * publicRoutes.js
 * Endpoints for public visitors, including <5ms dynamic Geo-IP and visitor intent personalization
 */

import express from 'express';
import { resolveGeoIntent } from '../middleware/geoPersonalization.js';
import { PlatformConfig } from '../models/PlatformConfig.js';
import { PricingPlan } from '../models/PricingPlan.js';

const router = express.Router();

/**
 * GET /api/public/personalization
 * Returns sub-5ms localized content matrix (Currency, City, Testimonials, Headline Hooks)
 * strictly preserving base pricing and plans
 */
router.get('/personalization', resolveGeoIntent, async (req, res) => {
  try {
    const { geo, intent, resolverLatencyMs } = req.geoIntent;

    // Fetch live plans ensuring base prices never deviate
    const plans = await PricingPlan.find({ isActive: true }).sort({ sortOrder: 1 }).lean();

    return res.json({
      success: true,
      resolverLatencyMs,
      geo,
      intent,
      plans,
      guardrails: {
        basePricesImmutable: true,
        businessModelLocked: true,
        serverDrivenCurrency: geo.currency,
      },
    });
  } catch (error) {
    console.error('[PublicRoutes] Personalization error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/public/pricing
 * Returns independent Dual Regional Price Book based on country / geo:
 * - IN -> India (INR ₹) price book with GST details
 * - GLOBAL -> Rest-of-World (USD $) price book
 */
router.get('/pricing', async (req, res) => {
  try {
    const country = (req.query.country || req.headers['cf-ipcountry'] || 'IN').toUpperCase();
    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
    if (!config) {
      config = await PlatformConfig.create({ configKey: 'GLOBAL_CONFIG' });
      config = config.toObject ? config.toObject() : config;
    }

    const isIndia = country === 'IN';
    const regionKey = isIndia ? 'IN' : 'GLOBAL';
    const regionalBook = config.regionalPricing?.[regionKey] || (isIndia
      ? {
          currency: 'INR',
          symbol: '₹',
          paymentGateway: 'razorpay',
          gstRatePercent: 18,
          gstExclusive: true,
          plans: [
            { id: 'STARTER', name: 'AI Starter', priceMonthly: 3999, priceAnnualMonthly: 3199, badge: 'Solo Founder', description: 'Autonomous SDR & Lead Discovery for Indian growth businesses.', features: ['500 Verified Leads / mo', 'Sanjaya AI Co-Founder', 'Social Studio Canvas & Reels', 'WhatsApp & Email Outreach'] },
            { id: 'GROWTH', name: 'Autonomous Growth', priceMonthly: 9999, priceAnnualMonthly: 7999, badge: 'Most Popular', description: 'Full 6-Agent AI Company C-Suite with Voice Closer.', features: ['2,500 Verified Leads / mo', 'Maya Vance AI Voice Closer', 'Meta & Google Ads Optimizer', 'AEO & SEO Studio Integration', 'Brand Voice & Proof Library'] },
            { id: 'SCALE', name: 'Enterprise Sovereign', priceMonthly: 24999, priceAnnualMonthly: 19999, badge: 'Full Autonomy', description: 'Infinite scale, dedicated caller IDs, and Level 4 autonomy governance.', features: ['10,000 Verified Leads / mo', 'Dedicated Telecom Trunk', 'Unlimited AI Voice Minutes', 'Custom Multi-Scene Video Production', 'Super Admin SLA & 24/7 War Room'] }
          ],
          topUpPacks: [1000, 5000, 15000, 50000],
          carrierRates: { verifiedLead: 15, voiceMinute: 12, whatsappMsg: 1.5, aiImage: 8, aiVideo: 45, aiVoiceover: 5 }
        }
      : {
          currency: 'USD',
          symbol: '$',
          paymentGateway: 'stripe',
          taxLabel: 'Tax',
          taxRatePercent: 0,
          plans: [
            { id: 'STARTER', name: 'AI Starter', priceMonthly: 49, priceAnnualMonthly: 39, badge: 'Solo Operator', description: 'Autonomous SDR & Lead Discovery for global founders.', features: ['500 Verified Leads / mo', 'Sanjaya AI Co-Founder', 'Social Studio Canvas & Reels', 'Email & SMS Outreach'] },
            { id: 'GROWTH', name: 'Autonomous Growth', priceMonthly: 149, priceAnnualMonthly: 119, badge: 'Most Popular', description: 'Full 6-Agent AI Company C-Suite with Voice Closer.', features: ['2,500 Verified Leads / mo', 'Maya Vance AI Voice Closer', 'Meta & Google Ads Optimizer', 'AEO & SEO Studio Integration', 'Brand Voice & Proof Library'] },
            { id: 'SCALE', name: 'Enterprise Sovereign', priceMonthly: 399, priceAnnualMonthly: 319, badge: 'Full Autonomy', description: 'Infinite scale, dedicated caller IDs, and Level 4 autonomy governance.', features: ['10,000 Verified Leads / mo', 'Dedicated US/UK Telecom Trunk', 'Unlimited AI Voice Minutes', 'Custom Multi-Scene Video Production', 'Super Admin SLA & 24/7 War Room'] }
          ],
          topUpPacks: [25, 100, 300, 1000],
          carrierRates: { verifiedLead: 0.20, voiceMinute: 0.15, whatsappMsg: 0.02, aiImage: 0.10, aiVideo: 0.60, aiVoiceover: 0.08 }
        });

    return res.json({
      success: true,
      country,
      region: regionKey,
      billingRegion: regionKey,
      currency: regionalBook.currency,
      symbol: regionalBook.symbol,
      paymentGateway: regionalBook.paymentGateway,
      gstExclusive: regionalBook.gstExclusive ?? true,
      gstRatePercent: regionalBook.gstRatePercent ?? (isIndia ? 18 : 0),
      plans: regionalBook.plans || [],
      topUpPacks: regionalBook.topUpPacks || [],
      carrierRates: regionalBook.carrierRates || {},
      priceBook: regionalBook,
    });
  } catch (error) {
    console.error('[PublicRoutes] Pricing error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export const publicRoutes = router;
export default publicRoutes;
